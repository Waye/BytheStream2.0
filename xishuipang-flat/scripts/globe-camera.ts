// North-up perspective view. Angles in radians, altitude in Earth radii, input in CSS pixels.
export type Orbit = { lon: number; lat: number; distance: number }
export type Point = { x: number; y: number }
export type Size = { w: number; h: number }
export const fov = 35
export const rad = Math.PI / 180
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const focal = ({ h }: Size) => h / (2 * Math.tan((fov * rad) / 2))
export const planet = (size: Size) => Math.hypot(1, focal(size) / (0.432 * Math.min(size.w, size.h))) - 1
export const altitude = (n: number, size: Size) => clamp(n, 0.035, planet(size))
const latitude = (n: number) => clamp(n, -Math.PI / 2 + 0.015, Math.PI / 2 - 0.015)

export function fit(points: number[][], size: Size, focus = false): Orbit {
  if (!points.length) return { lon: 28 * rad, lat: 32 * rad, distance: planet(size) }
  const xs = points.map(([x]) => x * rad)
  const ys = points.map(([, y]) => y * rad)
  const lon = (Math.min(...xs) + Math.max(...xs)) / 2
  const lat = (Math.min(...ys) + Math.max(...ys)) / 2
  let distance = focus ? 0.092 : points.length === 1 ? 0.19 : 0.079
  const fx = focal(size) / Math.max(size.w * 0.24, size.w / 2 - 62)
  const fy = focal(size) / Math.max(size.h * 0.24, size.h / 2 - 54)
  for (let i = 0; i < xs.length; i++) {
    const x = Math.sin(xs[i] - lon) * Math.cos(ys[i])
    const k = Math.cos(xs[i] - lon) * Math.cos(ys[i])
    const y = Math.sin(ys[i]) * Math.cos(lat) - k * Math.sin(lat)
    const z = Math.sin(ys[i]) * Math.sin(lat) + k * Math.cos(lat)
    distance = Math.max(distance, z - 1 + Math.max(fx * Math.abs(x), fy * Math.abs(y)))
  }
  return { lon, lat, distance: altitude(distance, size) }
}

// Nearest ray/sphere intersection in the current camera frame.
function surface(p: Point, size: Size, d: number) {
  const x = (p.x - size.w / 2) / focal(size)
  const y = (size.h / 2 - p.y) / focal(size)
  const q = d * (2 + d)
  const disc = 1 - q * (x * x + y * y)
  if (disc < 0) return
  const t = q / (1 + d + Math.sqrt(disc))
  return { x: x * t, y: y * t, z: 1 + d - t }
}

export function pan(view: Orbit, size: Size, dx: number, dy: number): Orbit {
  const k = view.distance / focal(size)
  return {
    ...view,
    lat: latitude(view.lat + dy * k),
    lon: wrap(view.lon - (dx * k) / Math.max(0.16, Math.cos(view.lat))),
  }
}

// Keep the same geographic point under a moving finger or the midpoint of a pinch.
// Fall back to tangent motion over empty space and near the horizon/poles.
export function drag(view: Orbit, size: Size, from: Point, to: Point, factor = 1): Orbit {
  const distance = altitude(view.distance * factor, size)
  const a = surface(from, size, view.distance)
  const b = surface(to, size, distance)
  if (a && b && Math.abs(view.lat) < 1.45) {
    const sin = Math.sin(view.lat),
      cos = Math.cos(view.lat)
    const vertical = (cos * a.y + sin * a.z) / Math.hypot(b.y, b.z)
    const depth = cos * a.z - sin * a.y
    if (Math.abs(vertical) < 1 && depth > 0.12) {
      const lat = latitude(Math.asin(vertical) - Math.atan2(b.y, b.z))
      const lon =
        view.lon + Math.atan2(a.x, depth) - Math.atan2(b.x, Math.cos(lat) * b.z - Math.sin(lat) * b.y)
      if (Math.abs(wrap(lon - view.lon)) < 0.65) return { lon: wrap(lon), lat, distance }
    }
  }
  return pan({ ...view, distance }, size, to.x - from.x, to.y - from.y)
}

export function midpoint(points: Map<number, Point>) {
  const [a, b] = points.values()
  if (!a) return null
  if (!b) return { ...a, span: 0 }
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    span: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)),
  }
}

export function interpolate(a: Orbit, b: Orbit, t: number): Orbit {
  const k = t * t * (3 - 2 * t)
  return {
    lon: wrap(a.lon + wrap(b.lon - a.lon) * k),
    lat: a.lat + (b.lat - a.lat) * k,
    distance: a.distance * (b.distance / a.distance) ** k,
  }
}
