/**
 * Tracks how many "dismissible overlay" layers are currently open, on top
 * of whatever modal/dialog they're nested inside (e.g. a TimePicker
 * popover opened from within a larger edit modal).
 *
 * Without this, a modal's own Escape-to-close listener and a nested
 * popover's Escape-to-close listener both fire on the same keydown (they're
 * independent document-level listeners — stopPropagation on one doesn't
 * stop the other), so pressing Escape to close just the popover was also
 * closing the whole modal underneath it and losing the form's data.
 *
 * Usage: a popover calls pushOverlayLayer()/popOverlayLayer() when it
 * opens/closes; an ancestor modal's Escape handler checks
 * hasOpenOverlayLayers() and skips closing if a nested layer claimed it.
 */
let openLayerCount = 0;

export function pushOverlayLayer(): void {
  openLayerCount += 1;
}

export function popOverlayLayer(): void {
  openLayerCount = Math.max(0, openLayerCount - 1);
}

export function hasOpenOverlayLayers(): boolean {
  return openLayerCount > 0;
}
