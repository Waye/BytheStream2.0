import * as T from 'three'
import {
  altitude,
  clamp,
  drag,
  fit,
  fov,
  interpolate,
  midpoint,
  pan,
  rad,
  type Orbit,
  type Point,
  type Size,
} from './globe-camera'
import type { AtlasCommand } from '../src/atlasBridge'

declare const LAND: number[][][]
declare const PLACES: Record<string, number[]>
declare const LABELS: Record<string, string>
declare const STILL: boolean
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(fov, 1, 0.005, 100)
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
renderer.setClearColor(0x0a2333)
document.body.replaceChildren(renderer.domElement)
const group = new T.Group()
scene.add(group)
const xyz = ([x, y]: number[], r = 1) =>
  new T.Vector3(
    Math.sin(x * rad) * Math.cos(y * rad),
    Math.sin(y * rad),
    Math.cos(x * rad) * Math.cos(y * rad),
  ).multiplyScalar(r)
group.add(
  new T.Mesh(
    new T.SphereGeometry(0.998, 144, 100),
    new T.MeshPhongMaterial({ color: 0x1c5870, shininess: 10 }),
  ),
)
scene.add(new T.AmbientLight(0xffffff, 1.35))
const sun = new T.DirectionalLight(0xffebca, 2.1)
sun.position.set(-2, 3, 4)
scene.add(sun)
// One draw call for coastlines, generated from Natural Earth vectors.
// Subdivide projected polygons so chords stay above the ocean on the curved globe.
// Stop at five degrees. One geometry for every island, no raster tiles or network.
const continents: number[] = []
function triangle(a: T.Vector2, b: T.Vector2, c: T.Vector2) {
  const ab = a.distanceToSquared(b),
    bc = b.distanceToSquared(c),
    ca = c.distanceToSquared(a)
  const longest = Math.max(ab, bc, ca)
  if (longest <= 25) {
    for (const v of [a, b, c]) continents.push(...xyz(v.toArray(), 1.0001).toArray())
    return
  }
  if (longest === bc) [a, b, c] = [b, c, a]
  else if (longest === ca) [a, b, c] = [c, a, b]
  const midpoint = a.clone().lerp(b, 0.5)
  triangle(a, midpoint, c)
  triangle(midpoint, b, c)
}
const lines: number[] = []
for (const ring of LAND) {
  const polygon = ring.map(([x, y]) => new T.Vector2(x, y))
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(polygon, []))
    triangle(polygon[i], polygon[j], polygon[k])
  for (let j = 1; j < ring.length; j++) {
    const a = xyz(ring[j - 1], 1.00045),
      b = xyz(ring[j], 1.00045)
    const n = Math.max(1, Math.ceil(a.angleTo(b) * 45))
    let p = a
    for (let i = 1; i <= n; i++) {
      const q = a
        .clone()
        .lerp(b, i / n)
        .normalize()
        .multiplyScalar(1.00045)
      lines.push(...p.toArray(), ...q.toArray())
      p = q
    }
  }
}
const land = new T.BufferGeometry()
land.setAttribute('position', new T.Float32BufferAttribute(continents, 3))
land.setAttribute('normal', new T.Float32BufferAttribute(continents, 3))
group.add(new T.Mesh(land, new T.MeshLambertMaterial({ color: 0x699080, side: T.DoubleSide })))
const coast = new T.BufferGeometry()
coast.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
group.add(new T.LineSegments(coast, new T.LineBasicMaterial({ color: 0xb2d5c7 })))

// The WebView and static coast geometry survive route, focus and zoom changes.
const path = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffb37b }))
group.add(path)
let route: string[] = []
let focus = ''
const markers = Object.entries(PLACES).map(([name, pair]) => ({ name, pos: xyz(pair) }))
function changeRoute(next: string[]) {
  if (next.length === route.length && next.every((n, i) => n === route[i])) return
  route = next
  const vertices: T.Vector3[] = []
  for (let i = 1; i < route.length; i++) {
    const a = xyz(PLACES[route[i - 1]]),
      b = xyz(PLACES[route[i]])
    const arc = 0.025 * a.angleTo(b)
    let prev = a.clone().multiplyScalar(1.001)
    for (let j = 1; j <= 32; j++) {
      const p = a
        .clone()
        .lerp(b, j / 32)
        .normalize()
        .multiplyScalar(1.001 + arc * Math.sin((Math.PI * j) / 32))
      vertices.push(prev, p)
      prev = p
    }
  }
  path.geometry.dispose()
  path.geometry = new T.BufferGeometry().setFromPoints(vertices)
  path.visible = !!vertices.length
}

const canvas = renderer.domElement
canvas.tabIndex = 0
canvas.setAttribute('aria-label', '圣经地图，方向键移动，加减键缩放，0 返回行程')
const overlay = document.createElement('canvas')
overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none'
document.body.appendChild(overlay)
const ctx = overlay.getContext('2d')!
type Label = Point & { name: string; active: boolean; box?: number[] }
let visible: Label[] = []
const projected = new T.Vector3()
function priority(name: string) {
  if (name === focus) return 0
  if (name === route[0] || name === route[route.length - 1]) return 1
  return route.includes(name) ? 2 : 3
}
function labels() {
  const { w, h } = size
  ctx.clearRect(0, 0, w, h)
  ctx.font = '600 13px system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  visible = []
  // Place route endpoints first. Hide secondary towns in a dense cluster until zoomed in.
  for (const { name, pos } of markers) {
    projected.copy(pos).applyMatrix4(group.matrixWorld)
    if (projected.z * camera.position.z <= 1) continue
    projected.project(camera)
    if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) continue
    const x = (w * (1 + projected.x)) / 2,
      y = (h * (1 - projected.y)) / 2
    const active = priority(name) < 3
    if (visible.some((p) => Math.hypot(x - p.x, y - p.y) < (active ? 10 : 34))) continue
    visible.push({ name, x, y, active })
  }
  for (const p of visible) {
    const { x, y, name, active } = p
    const width = ctx.measureText(LABELS[name]).width + 14
    const left = clamp(Math.round(x - width / 2), 3, w - width - 3)
    if (active || view.distance < 1.4) {
      for (const top of [Math.round(y - 34), Math.round(y + 10)]) {
        if (top < 3 || top + 24 > h - 3) continue
        if (
          visible.some((q) => {
            if (q.box) {
              const [l, t, r] = q.box
              if (left < r + 4 && left + width > l - 4 && Math.abs(top - t) < 28) return true
            }
            return (
              (active ? q.active : true) &&
              q.x > left - 9 &&
              q.x < left + width + 9 &&
              q.y > top - 8 &&
              q.y < top + 32
            )
          })
        )
          continue
        p.box = [left, top, left + width]
        break
      }
    }
  }
  for (const { x, y, name, active } of visible) {
    ctx.beginPath()
    ctx.arc(x, y, name === focus ? 7 : active ? 5.5 : 3.5, 0, 2 * Math.PI)
    ctx.fillStyle = active ? '#ff6533' : '#fff2db'
    ctx.fill()
    ctx.strokeStyle = active ? '#fff2db' : '#12364a'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  for (const { name, active, box } of visible) {
    if (!box) continue
    const [left, top, right] = box
    ctx.fillStyle = name === focus ? '#ff875c' : active ? '#082333' : '#0a2333ba'
    ctx.fillRect(left, top, right - left, 24)
    ctx.fillStyle = name === focus ? '#092739' : '#fff0dd'
    ctx.fillText(LABELS[name], left + 7, top + 12)
  }
}
function hit(p: Point) {
  let name = '',
    gap = 21
  for (const q of visible) {
    if (q.box) {
      const [l, t, r] = q.box
      if (l <= p.x && p.x <= r && t <= p.y && p.y <= t + 24) return q.name
    }
    const d = Math.hypot(p.x - q.x, p.y - q.y)
    if (d < gap) {
      gap = d
      name = q.name
    }
  }
  return name
}

const still = STILL || window.matchMedia('(prefers-reduced-motion: reduce)').matches
let host: Size | undefined
let size: Size = { w: 0, h: 0 }
let view = fit([], { w: 1, h: 1 })
let mode: 'world' | 'route' | 'focus' | 'manual' = 'world'
let frame = 0
let flight: { from: Orbit; to: Orbit; start: number; duration: number } | null = null
let drift: { x: number; y: number; time: number } | null = null
function draw() {
  if (!frame) frame = requestAnimationFrame(renderScene)
}
function renderScene(time: number) {
  frame = 0
  if (flight) {
    const t = clamp((time - flight.start) / flight.duration, 0, 1)
    view = interpolate(flight.from, flight.to, t)
    if (t < 1) draw()
    else flight = null
  } else if (drift) {
    const dt = clamp(time - drift.time, 0, 40)
    const k = Math.exp(-dt / 95)
    view = pan(view, size, drift.x * 95 * (1 - k), drift.y * 95 * (1 - k))
    drift.x *= k
    drift.y *= k
    drift.time = time
    if (Math.hypot(drift.x, drift.y) > 0.025) draw()
    else drift = null
  }
  group.rotation.set(view.lat, -view.lon, 0, 'XYZ')
  camera.position.z = 1 + view.distance
  renderer.render(scene, camera)
  labels()
}
function move(to: Orbit, duration = 360) {
  drift = null
  flight = null
  if (still || !duration) view = to
  else flight = { from: view, to, start: performance.now(), duration }
  draw()
}
function target() {
  if (mode === 'world') return fit([], size)
  if (mode === 'focus') return fit([PLACES[focus]], size, true)
  return fit(
    route.map((n) => PLACES[n]),
    size,
  )
}
function zoom(factor: number) {
  mode = 'manual'
  const base = flight?.to || view
  move({ ...base, distance: altitude(base.distance * factor, size) }, 180)
}
let initialized = false
function receive(e: MessageEvent) {
  // Android delivers on document and may bubble to window. iOS and iframe deliver on window.
  if (e.target !== e.currentTarget || (e.source && e.source !== window.parent) || typeof e.data !== 'string')
    return
  let cmd: AtlasCommand | { action: 'viewport'; w: number; h: number }
  try {
    cmd = JSON.parse(e.data)
  } catch {
    return
  }
  if (cmd?.action === 'viewport') {
    if (window.parent === window || !Number.isFinite(cmd.w) || !Number.isFinite(cmd.h)) return
    if (cmd.w < 1 || cmd.h < 1 || cmd.w > 16384 || cmd.h > 16384) return
    host = { w: cmd.w, h: cmd.h }
    resize()
    return
  }
  const valid = (n: string) => typeof n === 'string' && Object.prototype.hasOwnProperty.call(PLACES, n)
  if (!Array.isArray(cmd?.route) || !cmd.route.every(valid) || cmd.route.length > markers.length) return
  if (cmd.action === 'in' || cmd.action === 'out') {
    if (!initialized) {
      changeRoute(cmd.route)
      mode = 'route'
      view = target()
      initialized = true
    }
    return zoom(cmd.action === 'in' ? 1 / 1.65 : 1.65)
  }
  if (cmd.action !== 'world' && cmd.action !== 'route' && cmd.action !== 'focus') return
  if (cmd.action === 'focus' && (!cmd.place || !valid(cmd.place))) return
  changeRoute(cmd.route)
  mode = cmd.action
  focus = mode === 'focus' ? cmd.place! : ''
  markers.sort((a, b) => priority(a.name) - priority(b.name))
  move(target(), initialized ? 380 : 0)
  initialized = true
}
window.addEventListener('message', receive)
document.addEventListener('message', receive as EventListener)

const fingers = new Map<number, Point>()
let tap: (Point & { time: number }) | null = null
let lastTap: (Point & { time: number }) | null = null
let velocity: (Point & { time: number }) | null = null
function reset() {
  fingers.clear()
  tap = lastTap = velocity = drift = null
  canvas.style.cursor = 'grab'
}
function resize() {
  // A sandboxed iframe can temporarily report device pixels instead of CSS pixels.
  const { w, h } = host || { w: Math.max(innerWidth, 1), h: Math.max(innerHeight, 1) }
  if (w === size.w && h === size.h) return
  for (const layer of [canvas, overlay]) {
    layer.style.width = w + 'px'
    layer.style.height = h + 'px'
  }
  reset()
  size = { w, h }
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(950000 / (w * h)))
  renderer.setPixelRatio(dpr)
  renderer.setSize(w, h, false)
  overlay.width = Math.round(w * dpr)
  overlay.height = Math.round(h * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  move(mode === 'manual' ? { ...view, distance: altitude(view.distance, size) } : target(), 0)
}
resize()
window.onresize = resize
window.onblur = reset
document.addEventListener('visibilitychange', reset)
const point = (e: MouseEvent) => ({ x: e.clientX, y: e.clientY })
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || fingers.size >= 2) return
  const p = point(e)
  fingers.set(e.pointerId, p)
  canvas.setPointerCapture(e.pointerId)
  canvas.style.cursor = 'grabbing'
  flight = drift = velocity = null
  tap = fingers.size === 1 ? { ...p, time: performance.now() } : null
  if (!tap) lastTap = null
}
canvas.onpointermove = (e) => {
  if (!fingers.has(e.pointerId)) return
  const p = point(e)
  if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) < 4) return
  tap = lastTap = null
  const a = midpoint(fingers)!
  fingers.set(e.pointerId, p)
  const b = midpoint(fingers)!
  mode = 'manual'
  view = drag(view, size, a, b, b.span ? a.span / b.span : 1)
  const time = performance.now()
  if (fingers.size === 1 && !still) {
    const dt = velocity ? time - velocity.time : 0
    const v = dt > 0 && dt < 70 ? Math.max(8, dt) : Infinity
    velocity = { x: clamp((b.x - a.x) / v, -0.85, 0.85), y: clamp((b.y - a.y) / v, -0.85, 0.85), time }
  }
  draw()
}
function release(e: PointerEvent) {
  if (!fingers.delete(e.pointerId)) return
  const now = performance.now()
  if (!fingers.size) canvas.style.cursor = 'grab'
  if (e.type === 'pointerup' && !fingers.size) {
    const p = point(e)
    if (tap && now - tap.time < 450 && Math.hypot(p.x - tap.x, p.y - tap.y) < 8) {
      const name = hit(p)
      if (name) {
        const bridge = (window as Window & { ReactNativeWebView?: { postMessage: (s: string) => void } })
          .ReactNativeWebView
        if (bridge) bridge.postMessage(name)
        else window.parent.postMessage(name, '*')
        lastTap = null
      } else if (lastTap && now - lastTap.time < 325 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
        mode = 'manual'
        move(drag(view, size, p, p, 0.5), 215)
        lastTap = null
      } else lastTap = { ...p, time: now }
    } else if (velocity && now - velocity.time < 55 && Math.hypot(velocity.x, velocity.y) > 0.28) {
      drift = { ...velocity, time: now }
      draw()
    }
  }
  tap = velocity = null
}
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    mode = 'manual'
    const p = point(e)
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.h : 1)
    move(drag(view, size, p, p, Math.exp(clamp(dy * (e.ctrlKey ? 0.01 : 0.0025), -0.55, 0.55))), 0)
  },
  { passive: false },
)
window.onkeydown = (e) => {
  const arrows: Record<string, number[]> = {
    ArrowLeft: [55, 0],
    ArrowRight: [-55, 0],
    ArrowUp: [0, 55],
    ArrowDown: [0, -55],
  }
  if (Object.prototype.hasOwnProperty.call(arrows, e.key)) {
    const [x, y] = arrows[e.key]
    mode = 'manual'
    move(pan(view, size, x, y), 0)
  } else if (e.key === '+' || e.key === '=') zoom(1 / 1.65)
  else if (e.key === '-') zoom(1.65)
  else if (e.key === '0') {
    mode = 'route'
    move(target())
  } else return
  e.preventDefault()
}
window.onpagehide = (e) => {
  if (e.persisted) return
  cancelAnimationFrame(frame)
  renderer.dispose()
  renderer.forceContextLoss()
}
