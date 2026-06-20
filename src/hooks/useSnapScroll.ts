/**
 * Box-by-box snap scroll.
 * - Vertical zones: normal wheel → up/down one item per tick (no rate limit).
 * - Horizontal zones: Shift + wheel only; otherwise delegates to nearest vertical zone.
 *
 * Horizontal zones live inside an RTL document. In RTL, `scrollLeft` is
 * negative (or zero) at rest and grows more negative as later items are
 * revealed — the opposite sign convention of an LTR container. All index /
 * scroll-position math below normalizes for that so "forward" always means
 * "later item, deeper into the list" regardless of the underlying sign.
 */
import { useCallback, useEffect, useRef, type MutableRefObject, type Ref } from 'react';

export interface SnapScrollOptions {
  direction: 'vertical' | 'horizontal';
  itemSelector: string;
  enabled?: boolean;
}

const VERTICAL_ATTR = 'data-snap-vertical';
const HORIZONTAL_ATTR = 'data-snap-horizontal';

function getItems(container: HTMLElement, selector: string) {
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

function isRtl(container: HTMLElement): boolean {
  return getComputedStyle(container).direction === 'rtl';
}

/** Scroll-axis position, normalized so it always increases from 0 going "forward". */
function getNormalizedScroll(container: HTMLElement, direction: 'vertical' | 'horizontal'): number {
  if (direction === 'vertical') return container.scrollTop;
  // Horizontal: Chrome/Firefox report scrollLeft <= 0 in RTL, Safari reports a
  // large positive value that decreases. Derive position from maxScroll instead
  // of trusting the raw sign, so all browsers agree on "0 = start, grows forward".
  const max = container.scrollWidth - container.clientWidth;
  if (!isRtl(container)) return container.scrollLeft;
  if (container.scrollLeft <= 0) return -container.scrollLeft; // Chrome/Firefox
  return max - container.scrollLeft; // Safari
}

/** Convert a normalized forward-position back into the real scrollLeft/scrollTop value. */
function denormalizeScroll(
  container: HTMLElement,
  direction: 'vertical' | 'horizontal',
  normalized: number
): number {
  if (direction === 'vertical') return normalized;
  const max = container.scrollWidth - container.clientWidth;
  if (!isRtl(container)) return normalized;
  // Match whichever sign convention this browser already uses.
  if (container.scrollLeft <= 0) return -normalized; // Chrome/Firefox
  return max - normalized; // Safari
}

function getStepSize(items: HTMLElement[], direction: 'vertical' | 'horizontal'): number {
  if (items.length === 0) return 0;
  if (items.length === 1) {
    const rect = items[0].getBoundingClientRect();
    return direction === 'vertical' ? rect.height : rect.width;
  }
  // Use the distance between the first two items' starting edges — this
  // naturally includes the gap, and avoids RTL left/right ambiguity since
  // we only ever take an absolute difference.
  const a = items[0].getBoundingClientRect();
  const b = items[1].getBoundingClientRect();
  return direction === 'vertical' ? Math.abs(b.top - a.top) : Math.abs(b.left - a.left);
}

/**
 * Real, current scroll-normalized offset of `item` within `container` —
 * i.e. how far the container would need to scroll to bring this item's
 * start edge to the container's start edge. Unlike `index * step`, this is
 * always exact: it can't drift from the browser's true max scroll, which is
 * what caused a 1-2px snap-back jitter at the first/last item (uneven
 * rounding meant `lastIndex * step` could exceed the real max scroll, so
 * the browser silently clamped it — but the out-of-range assignment itself
 * produced a visible micro-bounce).
 */
function getItemOffset(
  container: HTMLElement,
  item: HTMLElement,
  direction: 'vertical' | 'horizontal'
): number {
  const containerRect = container.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const currentScroll = getNormalizedScroll(container, direction);
  const cs = getComputedStyle(container);

  if (direction === 'vertical') {
    const paddingTop = parseFloat(cs.paddingTop) || 0;
    const contentTop = containerRect.top + paddingTop;
    return currentScroll + (itemRect.top - contentTop);
  }
  // Horizontal + RTL: the item's distance from the container's *start* edge
  // (the right edge, inset by padding-right, in RTL) is what should become
  // 0 after scrolling there.
  if (isRtl(container)) {
    const paddingRight = parseFloat(cs.paddingRight) || 0;
    const contentRight = containerRect.right - paddingRight;
    return currentScroll + (contentRight - itemRect.right);
  }
  const paddingLeft = parseFloat(cs.paddingLeft) || 0;
  const contentLeft = containerRect.left + paddingLeft;
  return currentScroll + (itemRect.left - contentLeft);
}

/** Per-container target index while an animation may still be in flight. */
const targetIndices = new WeakMap<HTMLElement, number>();

function getActiveIndex(
  container: HTMLElement,
  items: HTMLElement[],
  direction: 'vertical' | 'horizontal'
): number {
  // Prefer the in-flight/just-set target so consecutive ticks compound
  // correctly instead of reading a mid-animation scroll position.
  const tracked = targetIndices.get(container);
  if (tracked !== undefined && tracked >= 0 && tracked < items.length) {
    return tracked;
  }

  const step = getStepSize(items, direction);
  if (step <= 0) return 0;
  const pos = getNormalizedScroll(container, direction);
  const index = Math.round(pos / step);
  return Math.min(Math.max(index, 0), items.length - 1);
}

/** Per-container in-flight animation handle, so a new tick cancels the previous one cleanly. */
const animations = new WeakMap<HTMLElement, number>();

/** Quick, noticeable ease-out — fast enough to feel responsive to repeated wheel ticks. */
const SNAP_DURATION_MS = 260;

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function animateScroll(
  container: HTMLElement,
  direction: 'vertical' | 'horizontal',
  from: number,
  to: number,
  onDone?: () => void
) {
  const prev = animations.get(container);
  if (prev) cancelAnimationFrame(prev);

  if (from === to) {
    onDone?.();
    return;
  }
  const start = performance.now();

  const tick = (now: number) => {
    const elapsed = now - start;
    const t = Math.min(elapsed / SNAP_DURATION_MS, 1);
    const value = from + (to - from) * easeOutQuart(t);

    if (direction === 'vertical') container.scrollTop = value;
    else container.scrollLeft = value;

    if (t < 1) {
      animations.set(container, requestAnimationFrame(tick));
    } else {
      animations.delete(container);
      onDone?.();
    }
  };

  animations.set(container, requestAnimationFrame(tick));
}

function scrollToIndex(
  container: HTMLElement,
  items: HTMLElement[],
  index: number,
  direction: 'vertical' | 'horizontal',
  smooth: boolean
) {
  if (items.length === 0) return;
  const clamped = Math.min(Math.max(index, 0), items.length - 1);

  const targetNormalized = getItemOffset(container, items[clamped], direction);
  let targetReal = denormalizeScroll(container, direction, targetNormalized);

  // Clamp to the browser's true scroll range so we never assign an
  // out-of-bounds value — that's what produced the boundary jitter.
  // 0 is always the "start" (rest) position in both axes; maxReal is
  // whatever real scrollTop/scrollLeft value represents "fully scrolled
  // forward" — negative for RTL horizontal, positive otherwise.
  const maxReal =
    direction === 'vertical'
      ? container.scrollHeight - container.clientHeight
      : isRtl(container) && container.scrollLeft <= 0
        ? -(container.scrollWidth - container.clientWidth)
        : container.scrollWidth - container.clientWidth;
  const lo = Math.min(0, maxReal);
  const hi = Math.max(0, maxReal);
  targetReal = Math.min(Math.max(targetReal, lo), hi);

  const current = direction === 'vertical' ? container.scrollTop : container.scrollLeft;

  targetIndices.set(container, clamped);

  if (!smooth) {
    if (direction === 'vertical') container.scrollTop = targetReal;
    else container.scrollLeft = targetReal;
    targetIndices.delete(container);
    return;
  }

  animateScroll(container, direction, current, targetReal, () => {
    targetIndices.delete(container);
  });
}

/** Snap one step; returns true if scroll position changed. */
export function snapScrollByDelta(
  container: HTMLElement,
  itemSelector: string,
  direction: 'vertical' | 'horizontal',
  delta: number,
  smooth = true
): boolean {
  if (delta === 0) return false;

  const items = getItems(container, itemSelector);
  if (items.length === 0) return false;

  const current = getActiveIndex(container, items, direction);
  const forward = delta > 0;
  const next = Math.min(Math.max(current + (forward ? 1 : -1), 0), items.length - 1);

  if (next === current) {
    // Already at the start/end — re-pin to the exact boundary so any
    // sub-pixel drift from native overscroll doesn't accumulate or cause
    // a visible micro-jitter on repeated wheel ticks.
    scrollToIndex(container, items, current, direction, false);
    return false;
  }

  scrollToIndex(container, items, next, direction, smooth);
  return true;
}

function findVerticalAncestor(from: HTMLElement): HTMLElement | null {
  let el: HTMLElement | null = from;
  while (el) {
    if (el.hasAttribute(VERTICAL_ATTR)) return el;
    el = el.parentElement;
  }
  return null;
}

function getVerticalZone(main: HTMLElement | Document): HTMLElement | null {
  if (main instanceof HTMLElement) {
    return main.querySelector<HTMLElement>(`[${VERTICAL_ATTR}]`);
  }
  return document.querySelector<HTMLElement>(`[${VERTICAL_ATTR}]`);
}

export function useSnapScroll<T extends HTMLElement>({
  direction,
  itemSelector,
  enabled = true,
}: SnapScrollOptions) {
  const nodeRef = useRef<T | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const optsRef = useRef({ direction, itemSelector, enabled });
  optsRef.current = { direction, itemSelector, enabled };

  const attach = useCallback((container: T) => {
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        return;
      }

      const { direction: dir, itemSelector: selector, enabled: isEnabled } = optsRef.current;
      if (!isEnabled) return;

      if (dir === 'horizontal') {
        if (!e.shiftKey) {
          const vertical = findVerticalAncestor(container);
          if (vertical) {
            e.preventDefault();
            e.stopPropagation();
            snapScrollByDelta(vertical, '[data-snap-day]', 'vertical', e.deltaY);
          }
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
        snapScrollByDelta(container, selector, 'horizontal', delta);
        return;
      }

      // Vertical zone
      if (e.shiftKey) {
        const horiz = (e.target as Element | null)?.closest<HTMLElement>(
          `[${HORIZONTAL_ATTR}]`
        );
        if (horiz?.contains(e.target as Node)) return;
      }

      e.preventDefault();
      e.stopPropagation();
      snapScrollByDelta(container, selector, 'vertical', e.deltaY);
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, []);

  const ref = useCallback(
    (node: T | null) => {
      // Detach from the previous node, if any.
      cleanupRef.current?.();
      cleanupRef.current = null;
      nodeRef.current = node;

      if (node) {
        cleanupRef.current = attach(node);
      }
    },
    [attach]
  );

  // Re-attach if `enabled` flips true after the node was already mounted
  // without one (e.g. it started disabled). optsRef already stays current
  // for direction/itemSelector, so this only needs to run for `enabled`.
  useEffect(() => {
    if (enabled && nodeRef.current && !cleanupRef.current) {
      cleanupRef.current = attach(nodeRef.current);
    }
    if (!enabled && cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
  }, [enabled, attach]);

  return ref;
}

/** Forward wheel on empty main areas to the active vertical snap zone. */
export function useMainVerticalScrollProxy(mainRef: Ref<HTMLElement | null>) {
  useEffect(() => {
    const resolveMain = () =>
      typeof mainRef === 'function' ? null : (mainRef as MutableRefObject<HTMLElement | null>).current;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;

      const target = e.target as Element | null;
      const horiz = target?.closest<HTMLElement>(`[${HORIZONTAL_ATTR}]`);
      if (horiz && e.shiftKey) return;

      if (target?.closest(`[${VERTICAL_ATTR}]`) || target?.closest(`[${HORIZONTAL_ATTR}]`)) {
        return;
      }

      const main = resolveMain();
      const vertical = getVerticalZone(main ?? document);
      if (!vertical) return;

      e.preventDefault();
      const itemSelector =
        vertical.getAttribute('data-snap-item-selector') ?? '[data-snap-item]';
      snapScrollByDelta(vertical, itemSelector, 'vertical', e.deltaY);
    };

    const main = resolveMain();
    if (!main) return;

    main.addEventListener('wheel', onWheel, { passive: false });
    return () => main.removeEventListener('wheel', onWheel);
  }, [mainRef]);
}

function computeStep(
  el: HTMLElement,
  axis: 'height' | 'width',
  visibleCount: number,
  gapPx: number
): number {
  const cs = getComputedStyle(el);
  const size = axis === 'height' ? el.clientHeight : el.clientWidth;
  const paddingStart = parseFloat(axis === 'height' ? cs.paddingTop : cs.paddingLeft) || 0;
  const paddingEnd = parseFloat(axis === 'height' ? cs.paddingBottom : cs.paddingRight) || 0;
  const usable = size - paddingStart - paddingEnd;
  if (usable <= 0) return 0;
  return (usable - gapPx * (visibleCount - 1)) / visibleCount;
}

function useSnapItemSize(
  visibleCount: number,
  axis: 'height' | 'width',
  gapPx = 12
): (node: HTMLDivElement | null) => void {
  const observerRef = useRef<ResizeObserver | null>(null);
  const cssVar = axis === 'height' ? '--snap-step-h' : '--snap-step-w';

  const applyStep = useCallback(
    (node: HTMLDivElement) => {
      const step = computeStep(node, axis, visibleCount, gapPx);
      if (step > 0) {
        node.style.setProperty(cssVar, `${Math.max(step, 80)}px`);
      }
    },
    [axis, visibleCount, gapPx, cssVar]
  );

  return useCallback(
    (node: HTMLDivElement | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;

      if (!node) return;

      applyStep(node);
      const ro = new ResizeObserver(() => applyStep(node));
      ro.observe(node);
      observerRef.current = ro;
    },
    [applyStep]
  );
}

/** Sizes items so exactly `visibleCount` full rows fit the container's height. Exposes `--snap-step-h`. */
export function useSnapRowHeight(
  visibleCount: number,
  gapPx = 12
): (node: HTMLDivElement | null) => void {
  return useSnapItemSize(visibleCount, 'height', gapPx);
}

/** Sizes items so exactly `visibleCount` full columns fit the container's width. Exposes `--snap-step-w`. */
export function useSnapColumnWidth(
  visibleCount: number,
  gapPx = 12
): (node: HTMLDivElement | null) => void {
  return useSnapItemSize(visibleCount, 'width', gapPx);
}

export function mergeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (node: T | null) => {
    refs.forEach((r) => {
      if (typeof r === 'function') r(node);
      else if (r) (r as MutableRefObject<T | null>).current = node;
    });
  };
}

export { VERTICAL_ATTR, HORIZONTAL_ATTR };
