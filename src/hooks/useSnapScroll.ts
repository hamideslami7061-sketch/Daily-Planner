/**
 * Box-by-box snap scroll.
 * - Vertical zones: wheel/trackpad → up/down one item per tick (mouse: no
 *   rate limit; trackpad gestures are coalesced — see shouldStepForGesture
 *   below — so a continuous swipe doesn't restart the snap animation on
 *   every micro-tick).
 * - Horizontal zones: a native two-finger trackpad swipe left/right (or
 *   Shift + wheel from a mouse) moves between boxes; a plain vertical
 *   scroll gesture passing over the strip still falls through to the
 *   nearest vertical zone, exactly as before.
 * - Hitting the start/end of any zone in the scrolled direction triggers a
 *   small stretch-and-spring-back animation (see bounceAtBoundary) so the
 *   boundary is felt, not just silently ignored.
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

/**
 * Trackpad two-finger scrolling fires dozens of small `wheel` events per
 * second (one per frame of the physical gesture) instead of one event per
 * detent like a mouse wheel. Each of those events used to call
 * `snapScrollByDelta` directly, which cancels the in-flight animation and
 * restarts a fresh 260ms ease-out — so a single trackpad swipe could
 * restart the animation 10-20 times, which reads as lag/stutter even
 * though the final resting position is correct.
 *
 * A real mouse wheel is unaffected by the fix below: it fires one
 * (large-delta) event per detent with tens-of-ms gaps between detents, so
 * each event arrives "fresh" — no in-flight gesture to coalesce into —
 * and is dispatched immediately, exactly as before.
 *
 * Per-container gesture state, so simultaneous zones don't interfere.
 */
interface GestureState {
  /** Accumulated, not-yet-consumed delta for the current physical gesture. */
  pending: number;
  /** ms timestamp of the most recent wheel tick belonging to this gesture. */
  lastTick: number;
}

const gestures = new WeakMap<HTMLElement, GestureState>();

/** Gap (ms) after which a new wheel tick is treated as a new gesture, not a continuation. */
const GESTURE_IDLE_MS = 140;
/** Per-tick deltas at/above this are treated as a single discrete mouse-wheel detent — dispatched immediately, never coalesced. */
const DISCRETE_DELTA_THRESHOLD = 40;
/** Once a coalesced (trackpad) gesture has accumulated this much movement, it fires one snap step. */
const GESTURE_STEP_THRESHOLD = 30;

/**
 * Decides whether this wheel tick should trigger a snap step right now.
 *
 * For a mouse (large per-tick delta), every tick dispatches immediately —
 * identical to the original "one step per tick" behavior.
 *
 * For a trackpad (small per-tick delta), ticks accumulate instead of each
 * restarting the snap animation. A step fires once the accumulated delta
 * crosses the threshold OR once any snap animation already in flight has
 * finished — whichever comes first. That second condition is what lets one
 * long continuous swipe still advance through several items smoothly (each
 * step waits for the previous one to land instead of cutting it off), while
 * the rapid sub-threshold ticks within a single step's window never restart
 * the easing curve.
 */
function shouldStepForGesture(
  container: HTMLElement,
  delta: number,
  now: number
): boolean {
  const absDelta = Math.abs(delta);

  // Large single-tick deltas are a physical mouse-wheel detent — always
  // dispatch immediately, preserving the existing "no rate limit" feel.
  if (absDelta >= DISCRETE_DELTA_THRESHOLD) {
    gestures.delete(container);
    return true;
  }

  const prev = gestures.get(container);
  const isContinuation = !!prev && now - prev.lastTick < GESTURE_IDLE_MS;
  const animationInFlight = animations.has(container);

  if (!isContinuation) {
    gestures.set(container, { pending: delta, lastTick: now });
    // A fresh gesture starting while nothing is animating can step right
    // away — there's nothing to interrupt.
    return !animationInFlight;
  }

  const state = prev!;
  state.lastTick = now;
  state.pending += delta;

  if (animationInFlight) {
    // A step is already in flight for this gesture — keep accumulating
    // but don't touch the animation until it lands on its own.
    return false;
  }

  if (Math.abs(state.pending) >= GESTURE_STEP_THRESHOLD) {
    state.pending = 0;
    return true;
  }

  return false;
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

/** Per-container in-flight boundary-bounce handle, separate from the snap animation. */
const bounces = new WeakMap<HTMLElement, number>();

/** How far (px) the boundary "tug" stretches before springing back. */
const BOUNCE_DISTANCE_PX = 10;
const BOUNCE_DURATION_MS = 240;

function easeOutBack(t: number): number {
  // Slight overshoot past 0 on the way back gives the "snap back" a tiny
  // springy feel instead of a flat linear return.
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Elements whose content actually gets pushed by the bounce. Plain
 * `container.scrollTop`/`scrollLeft` can't be used for this: the DOM clamps
 * those assignments to the container's real `[0, maxScroll]` range, so
 * pushing 10px past a boundary would silently do nothing. Translating the
 * scroll container's direct children instead has no such clamp and is
 * purely compositor-driven, so it stays smooth even while a wheel gesture
 * is still arriving.
 *
 * Different zones nest items differently — TaskContainer has a single
 * flex-column wrapper holding every item, while CalendarTab/CalendarRow lay
 * items out as direct children of the scroll container itself — so all
 * direct children are translated together rather than assuming one shape.
 */
function getBounceTargets(container: HTMLElement): HTMLElement[] {
  return Array.from(container.children).filter(
    (el): el is HTMLElement => el instanceof HTMLElement
  );
}

/**
 * Small stretch-and-release animation to signal "you're already at the
 * start/end of the list" — a brief tug in the attempted scroll direction
 * that springs back, rather than the list staying completely static.
 */
function bounceAtBoundary(
  container: HTMLElement,
  direction: 'vertical' | 'horizontal',
  towardForward: boolean
) {
  const targets = getBounceTargets(container);
  if (targets.length === 0) return;

  const prevBounce = bounces.get(container);
  if (prevBounce) cancelAnimationFrame(prevBounce);
  // Don't fight an in-flight snap animation — only bounce when the
  // container is actually at rest at a boundary.
  if (animations.get(container)) return;

  const rtlHorizontal = direction === 'horizontal' && isRtl(container);
  // Rubber-band convention: pushing further "forward" (wanting to see the
  // next item) while already at the end nudges the *content* slightly
  // backward — up for vertical, and toward the start edge for horizontal —
  // which reads as "straining against the end," then springs back.
  // Horizontal start edge is on the right in RTL, the left in LTR, so the
  // sign flips there; vertical has no such ambiguity.
  let sign = towardForward ? -1 : 1;
  if (direction === 'horizontal' && rtlHorizontal) sign *= -1;
  const peak = sign * BOUNCE_DISTANCE_PX;

  const start = performance.now();

  const tick = (now: number) => {
    const elapsed = now - start;
    const t = Math.min(elapsed / BOUNCE_DURATION_MS, 1);
    // Out to the peak in the first third, spring back over the rest.
    const value =
      t < 0.35 ? peak * (t / 0.35) : peak * easeOutBack(1 - (t - 0.35) / 0.65);
    const transform = direction === 'vertical' ? `translateY(${value}px)` : `translateX(${value}px)`;

    for (const target of targets) target.style.transform = transform;

    if (t < 1) {
      bounces.set(container, requestAnimationFrame(tick));
    } else {
      bounces.delete(container);
      for (const target of targets) target.style.transform = '';
    }
  };

  bounces.set(container, requestAnimationFrame(tick));
}

function scrollToIndex(
  container: HTMLElement,
  items: HTMLElement[],
  index: number,
  direction: 'vertical' | 'horizontal',
  smooth: boolean
) {
  if (items.length === 0) return;

  // A boundary bounce mid-flight would leave a stale transform on the
  // content while a real (non-boundary) snap is about to move it via
  // scrollTop/scrollLeft — clear it immediately so the two never compound.
  const prevBounce = bounces.get(container);
  if (prevBounce) {
    cancelAnimationFrame(prevBounce);
    bounces.delete(container);
    for (const target of getBounceTargets(container)) target.style.transform = '';
  }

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
    if (smooth) bounceAtBoundary(container, direction, forward);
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
        // A native two-finger trackpad swipe left/right reports a
        // deltaX-dominant event (deltaY ~0) with no modifier key — that's
        // a direct request to move the boxes horizontally, same intent as
        // Shift+wheel from a mouse. Only deltaY-dominant events (a plain
        // vertical scroll gesture passing over the strip) should still
        // fall through to the day list below.
        const isHorizontalIntent = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);

        if (!isHorizontalIntent) {
          const vertical = findVerticalAncestor(container);
          if (vertical) {
            e.preventDefault();
            e.stopPropagation();
            if (shouldStepForGesture(vertical, e.deltaY, e.timeStamp)) {
              snapScrollByDelta(vertical, '[data-snap-day]', 'vertical', e.deltaY);
            }
          }
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        const delta = e.shiftKey && e.deltaY !== 0 ? e.deltaY : e.deltaX;
        if (shouldStepForGesture(container, delta, e.timeStamp)) {
          snapScrollByDelta(container, selector, 'horizontal', delta);
        }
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
      if (shouldStepForGesture(container, e.deltaY, e.timeStamp)) {
        snapScrollByDelta(container, selector, 'vertical', e.deltaY);
      }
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
      if (shouldStepForGesture(vertical, e.deltaY, e.timeStamp)) {
        snapScrollByDelta(vertical, itemSelector, 'vertical', e.deltaY);
      }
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
