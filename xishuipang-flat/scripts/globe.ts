import * as T from 'three'
declare const LAND: number[][][]
declare const LABELS: string[]
declare const OVERVIEW: boolean
declare const ROUTE: number[][]
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(35, 1, 0.001, 20)
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1))
renderer.setClearColor(0x0a2333)
document.body.replaceChildren(renderer.domElement)
const group = new T.Group()
scene.add(group)
const rad = Math.PI / 180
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
const pins: T.Mesh[] = []
const pin = new T.SphereGeometry(1, 12, 10),
  ink = new T.MeshBasicMaterial({ color: 0xff723e })
ROUTE.forEach((pair, i) => {
  const dot = new T.Mesh(pin, ink)
  dot.position.copy(xyz(pair, 1.001))
  group.add(dot)
  pins.push(dot)
  if (!i) return
  const a = xyz(ROUTE[i - 1]),
    b = xyz(pair)
  const pts = Array.from({ length: 49 }, (_, n) =>
    a
      .clone()
      .lerp(b, n / 48)
      .normalize()
      .multiplyScalar(1.001 + 0.03 * a.angleTo(b) * Math.sin((n / 48) * Math.PI)),
  )
  group.add(
    new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xffb37b })),
  )
})
const center = ROUTE.reduce((v, c) => v.add(xyz(c)), new T.Vector3()).normalize()
let lon = ROUTE.length ? Math.atan2(center.x, center.z) : 0.58,
  lat = ROUTE.length ? Math.asin(center.y) : 0.56
let distance =
  !OVERVIEW && ROUTE.length ? Math.max(0.24, ...ROUTE.map((c) => xyz(c).angleTo(center) * 4.8)) : 3.1
const labels = LABELS.map((name) => {
  const label = document.createElement('span')
  label.textContent = name
  label.style.cssText =
    'position:absolute;top:0;left:0;padding:3px 7px;border-radius:4px;background:#0a2333de;color:#fff0dd;font:600 13px/18px system-ui;white-space:nowrap;pointer-events:none'
  document.body.appendChild(label)
  return label
})
function positionLabels() {
  const occupied: number[][] = []
  const point = new T.Vector3()
  pins.forEach((pin, i) => {
    const label = labels[i]
    label.style.visibility = 'hidden'
    pin.getWorldPosition(point)
    if (point.z * camera.position.z <= 1.001 * 1.001) return
    point.project(camera)
    if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return
    const x = (innerWidth * (1 + point.x)) / 2,
      y = (innerHeight * (1 - point.y)) / 2
    const w = LABELS[i].length * 14 + 16
    const left = Math.min(innerWidth - w - 4, Math.max(4, x - w / 2))
    for (const top of [y + 9, y - 34]) {
      if (
        top < 2 ||
        top + 25 > innerHeight ||
        occupied.some(([l, t, r]) => left < r + 4 && left + w > l - 4 && Math.abs(top - t) < 27)
      )
        continue
      occupied.push([left, top, left + w])
      label.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)'
      label.style.visibility = 'visible'
      break
    }
  })
}
let frame = 0
function renderScene() {
  frame = 0
  group.rotation.set(lat, -lon, 0, 'XYZ')
  camera.position.z = 1 + distance
  for (const p of pins) p.scale.setScalar(0.008 * distance)
  renderer.render(scene, camera)
  positionLabels()
}
function draw() {
  if (!frame) frame = requestAnimationFrame(renderScene)
}
function resize() {
  camera.aspect = innerWidth / Math.max(innerHeight, 1)
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  cancelAnimationFrame(frame)
  renderScene()
}
resize()
window.onresize = resize
const touches = new Map<number, [number, number]>()
function span() {
  const [a, b] = [...touches.values()]
  return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
}
function zoom(f: number) {
  distance = Math.max(0.018, Math.min(4, distance * f))
  draw()
}
window.onwheel = (e) => zoom(Math.exp(e.deltaY * 0.001))
window.onpointerdown = (e) => {
  touches.set(e.pointerId, [e.clientX, e.clientY])
  renderer.domElement.setPointerCapture(e.pointerId)
}
window.onpointerup = window.onpointercancel = (e) => {
  touches.delete(e.pointerId)
}
window.onpointermove = (e) => {
  const prev = touches.get(e.pointerId)
  if (!prev) return
  const before = span()
  touches.set(e.pointerId, [e.clientX, e.clientY])
  if (before) return zoom(before / Math.max(1, span()))
  lon -= ((e.clientX - prev[0]) * distance * 0.66) / innerHeight
  lat = Math.min(1.56, Math.max(-1.56, lat + ((e.clientY - prev[1]) * distance * 0.66) / innerHeight))
  draw()
}
window.onpagehide = () => {
  cancelAnimationFrame(frame)
  renderer.dispose()
  renderer.forceContextLoss()
}
