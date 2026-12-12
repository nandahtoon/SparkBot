// Scroll a clipped dock while a captured pointer stays near its vertical edge.
export function dockEdgeScrollDelta(y: number, top: number, bottom: number): number {
  if (bottom <= top || y < top - 24 || y > bottom + 24) return 0;
  const edge = Math.min(40, (bottom - top) / 3);
  if (y < top + edge) return -Math.ceil(12 * Math.min(1, (top + edge - y) / edge));
  if (y > bottom - edge) return Math.ceil(12 * Math.min(1, (y - bottom + edge) / edge));
  return 0;
}

// Intersect with the actual visible scrollport; zero-area slots are not targets.
type DockBounds = { left: number; top: number; right: number; bottom: number };
export function intersectDockRects(a: DockBounds, b: DockBounds) {
  const left = Math.max(a.left, b.left), top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right), bottom = Math.min(a.bottom, b.bottom);
  return right > left && bottom > top ? { left, top, right, bottom, width: right-left, height: bottom-top } : null;
}
