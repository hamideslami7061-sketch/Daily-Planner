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
  const prevTug = edgeTugAnimations.get(container);
  if (prevTug) {
    cancelAnimationFrame(prevTug);
    edgeTugAnimations.delete(container);
    container.style.transform = '';
  }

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

/** Per-container in-flight "edge tug" animation handle. */
const edgeTugAnimations = new WeakMap<HTMLElement, number>();

/** Small, quick rubber-band-style tug — signals "you're at the start/end". */
const EDGE_TUG_DURATION_MS = 240;
const EDGE_TUG_DISTANCE_PX = 14;

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Briefly nudges the container a few pixels past the boundary and eases it
 * back — a tactile "you've hit the edge" cue for when the user keeps
 * scrolling past the first/last item.
 *
 * Uses a CSS transform on the container rather than mutating
 * scrollTop/scrollLeft: at the *start* boundary (0), the browser clamps
 * scrollTop/scrollLeft to >= 0 immediately, so trying to animate "past 0"
 * that way is invisible — the value never leaves 0. A transform has no such
 * floor and works identically at both the start and end boundary, and
 * doesn't disturb the real scroll position at all.
 */
function playEdgeTug(
  container: HTMLElement,
  direction: 'vertical' | 'horizontal',
  forward: boolean
) {
  const prev = edgeTugAnimations.get(container);
  if (prev) cancelAnimationFrame(prev);

  // Tug direction follows the gesture: scrolling further forward past the
  // end nudges further forward (then springs back); scrolling backward
  // past the start nudges further backward. In RTL, "forward" on the
  // horizontal axis is visually leftward, so the translate sign flips.
  const isRtlHorizontal = direction === 'horizontal' && isRtl(container);
  const sign = isRtlHorizontal ? (forward ? -1 : 1) : forward ? 1 : -1;
  const peak = sign * EDGE_TUG_DISTANCE_PX;
  const start = performance.now();
  const axis = direction === 'vertical' ? 'Y' : 'X';

  const apply = (px: number) => {
    container.style.transform = px === 0 ? '' : `translate${axis}(${px}px)`;
  };

  const tick = (now: number) => {
    const elapsed = now - start;
    const t = Math.min(elapsed / EDGE_TUG_DURATION_MS, 1);
    // Go out fast, ease back with a touch of overshoot for a springy feel.
    const value = t < 0.4 ? peak * (t / 0.4) : peak * easeOutBack(1 - (t - 0.4) / 0.6);

    apply(value);

    if (t < 1) {
      edgeTugAnimations.set(container, requestAnimationFrame(tick));
    } else {
      edgeTugAnimations.delete(container);
      apply(0);
    }
  };

  edgeTugAnimations.set(container, requestAnimationFrame(tick));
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
    const prevTug = edgeTugAnimations.get(container);
    if (prevTug) {
      cancelAnimationFrame(prevTug);
      edgeTugAnimations.delete(container);
      container.style.transform = '';
    }
    if (direction === 'vertical') container.scrollTop = targetReal;
    else container.scrollLeft = targetReal;
    targetIndices.delete(container);
    return;
  }

  animateScroll(container, direction, current, targetReal, () => {
    targetIndices.delete(container);
  });
}

/**
 * The highest index actually reachable by scrolling — NOT always
 * `items.length - 1`. When fewer than a full screen's worth of items
 * remain at the end of the list, the container's real max scroll is
 * reached before the last item's "natural" offset, because scrolling
 * further would leave empty space rather than revealing more content.
 * Without this, the index tracker kept incrementing past the real
 * boundary, which desynced from the actual (correctly clamped) scroll
 * position and silently swallowed the edge-tug feedback.
 */
function getMaxReachableIndex(
  container: HTMLElement,
  items: HTMLElement[],
  direction: 'vertical' | 'horizontal'
): number {
  if (items.length === 0) return 0;
  const maxReal =
    direction === 'vertical'
      ? container.scrollHeight - container.clientHeight
      : isRtl(container) && container.scrollLeft <= 0
        ? -(container.scrollWidth - container.clientWidth)
        : container.scrollWidth - container.clientWidth;
  const maxNormalized = Math.abs(maxReal);

  for (let i = items.length - 1; i >= 0; i--) {
    const offset = getItemOffset(container, items[i], direction);
    if (offset <= maxNormalized + 1) {
      return i;
    }
  }
  return 0;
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

  const maxIndex = getMaxReachableIndex(container, items, direction);
  const current = Math.min(getActiveIndex(container, items, direction), maxIndex);
  const forward = delta > 0;
  const next = Math.min(Math.max(current + (forward ? 1 : -1), 0), maxIndex);

  if (next === current) {
    // Already at the start/end — re-pin to the exact boundary so any
    // sub-pixel drift from native overscroll doesn't accumulate or cause
    // a visible micro-jitter on repeated wheel ticks, then play a small
    // "tug" so the user feels they've hit the edge.
    scrollToIndex(container, items, current, direction, false);
    playEdgeTug(container, direction, forward);
    return false;
  }

  scrollToIndex(container, items, next, direction, smooth);
  return true;
}

/**
 * Distinguishes a discrete mouse-wheel "click" from a trackpad gesture and
 * smooths the latter into one snap per logical swipe instead of one per
 * micro-event (which was restarting the 260ms snap animation dozens of
 * times a second and reading as lag/jitter).
 *
 * Heuristic: mouse wheel notches deliver one large, fairly consistent delta
 * per physical click (commonly >= ~40, often exactly 100/120 depending on
 * OS settings) with natural gaps between clicks — those are passed straight
 * through, unchanged from before. Trackpad two-finger scroll/swipe delivers
 * many small fractional deltas in rapid succession; those are accumulated
 * per-container until they cross a trigger threshold (one logical swipe)
 * or the gesture pauses, and only then do we fire a single snap.
 */
const DISCRETE_DELTA_THRESHOLD = 40;
const GESTURE_TRIGGER_PX = 28;
const GESTURE_QUIET_MS = 140;

interface GestureState {
  accumulated: number;
  quietTimer: number | null;
}

const gestureStates = new WeakMap<HTMLElement, GestureState>();

function getGestureState(container: HTMLElement): GestureState {
  let state = gestureStates.get(container);
  if (!state) {
    state = { accumulated: 0, quietTimer: null };
    gestureStates.set(container, state);
  }
  return state;
}

/**
 * Feeds one wheel-event delta through the discrete/gesture split.
 * `fire` is called with the delta to actually act on, at most once per
 * discrete tick and at most once per accumulated trackpad swipe.
 */
function processGestureDelta(
  container: HTMLElement,
  rawDelta: number,
  fire: (delta: number) => void
) {
  if (rawDelta === 0) return;

  if (Math.abs(rawDelta) >= DISCRETE_DELTA_THRESHOLD) {
    // Discrete mouse-wheel tick — unchanged behavior, fires immediately.
    fire(rawDelta);
    return;
  }

  const state = getGestureState(container);

  // A flick in the opposite direction should reset the accumulator rather
  // than partially cancel it out, so reversing a swipe feels immediate.
  if (state.accumulated !== 0 && Math.sign(state.accumulated) !== Math.sign(rawDelta)) {
    state.accumulated = 0;
  }

  state.accumulated += rawDelta;

  if (state.quietTimer !== null) {
    window.clearTimeout(state.quietTimer);
    state.quietTimer = null;
  }

  if (Math.abs(state.accumulated) >= GESTURE_TRIGGER_PX) {
    const toFire = state.accumulated;
    state.accumulated = 0;
    fire(toFire);
    return;
  }

  // Gesture paused before crossing the trigger — flush whatever we have so
  // a gentle/slow swipe still eventually moves instead of getting stuck.
  state.quietTimer = window.setTimeout(() => {
    state.quietTimer = null;
    if (state.accumulated !== 0) {
      const toFire = state.accumulated;
      state.accumulated = 0;
      fire(toFire);
    }
  }, GESTURE_QUIET_MS);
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
        const horizontallyDominant = Math.abs(e.deltaX) > Math.abs(e.deltaY);

        if (!e.shiftKey && !horizontallyDominant) {
          // Plain vertical scroll/swipe over a box row — forward to the
          // day list above, exactly as before.
          const vertical = findVerticalAncestor(container);
          if (vertical) {
            e.preventDefault();
            e.stopPropagation();
            processGestureDelta(container, e.deltaY, (delta) => {
              snapScrollByDelta(vertical, '[data-snap-day]', 'vertical', delta);
            });
          }
          return;
        }

        // Either Shift + wheel (mouse users) or a native horizontal
        // trackpad swipe (deltaX dominant, no Shift needed) — both scroll
        // this row's boxes left/right.
        e.preventDefault();
        e.stopPropagation();
        // In RTL, "forward" (revealing later boxes) is a more-negative
        // scrollLeft — the same convention snapScrollByDelta already
        // expects from the Shift+deltaY path. Native deltaX from a
        // trackpad swipe doesn't follow that convention on its own, so
        // flip its sign in RTL to match (mirrors the inversion already
        // applied to scroll position itself in getNormalizedScroll).
        const rawDelta = horizontallyDominant ? e.deltaX : e.deltaY !== 0 ? e.deltaY : e.deltaX;
        const delta = horizontallyDominant && isRtl(container) ? -rawDelta : rawDelta;
        processGestureDelta(container, delta, (d) => {
          snapScrollByDelta(container, selector, 'horizontal', d);
        });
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
      processGestureDelta(container, e.deltaY, (delta) => {
        snapScrollByDelta(container, selector, 'vertical', delta);
      });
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
      processGestureDelta(vertical, e.deltaY, (delta) => {
        snapScrollByDelta(vertical, itemSelector, 'vertical', delta);
      });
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
