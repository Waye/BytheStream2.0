// Values are in points and points per second, independent of device pixel ratio.
export function settlePage(tab: number, width: number, dx: number, vx: number, last: number) {
  'worklet'
  const fast = Math.abs(vx) > 670 && Math.abs(dx) > 35 && dx * vx > 0
  const turn = Math.abs(dx) > width * 0.48 || fast
  return Math.max(0, Math.min(last, tab + (turn ? (dx < 0 ? 1 : -1) : 0)))
}
export function elasticOffset(raw: number, width: number, last: number) {
  'worklet'
  const edge = Math.max(-last * width, Math.min(0, raw))
  const delta = raw - edge
  return edge + (delta * 0.25) / (1 + Math.abs(delta) / Math.max(1, width))
}
export function scrubLevel(from: number, to: number, total: number, elapsed: number) {
  if (!total || elapsed < 42) return -1
  const distance = Math.abs(to - from) / total
  if (distance < 0.026) return -1
  const speed = (distance * 1000) / Math.max(1, elapsed)
  return speed > 1.25 ? 2 : speed > 0.5 ? 1 : 0
}
