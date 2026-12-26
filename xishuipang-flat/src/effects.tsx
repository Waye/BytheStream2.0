import React, { useEffect, useRef } from 'react'
export type Conditions = { kind: 'snow' | 'rain' | 'wind' | 'clear' | 'cloud'; still: boolean; sun: number }
export function Effects({ kind, still, sun }: Conditions) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current,
      ctx = el?.getContext('2d')
    if (!el || !ctx) return
    let frame = 0,
      previous = -Infinity,
      w = 0,
      h = 0
    const moving = !still && kind !== 'clear' && kind !== 'cloud'
    const paint = (now: number) => {
      if (moving) frame = requestAnimationFrame(paint)
      if (now - previous < 32 || !w || !h) return
      previous = now
      ctx.clearRect(0, 0, w, h)
      const t = still ? 2 : now / 1000
      if (kind === 'clear' && sun >= 0 && sun <= 1) {
        const x = w * (0.1 + 0.8 * sun),
          y = h * (0.68 - 0.52 * Math.sin(sun * Math.PI))
        for (const [r, alpha] of [
          [44, 0.09],
          [28, 0.18],
          [15, 0.55],
        ]) {
          ctx.fillStyle = 'rgba(255,197,103,' + alpha + ')'
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fill()
        }
      } else if (kind === 'snow' || kind === 'rain' || kind === 'wind') {
        const wind = kind === 'wind',
          snow = kind === 'snow'
        for (let i = 0; i < 42; i++) {
          const depth = 0.6 + (i % 5) * 0.16
          const y = ((i * 37 + t * depth * (wind ? 0 : snow ? 19 : 155)) % (h + 16)) - 8
          const x =
            ((i * 67 + t * depth * (wind ? 190 : 10) + (snow ? 8 * Math.sin(t * 1.4 + i) : 0) + 32) %
              (w + 48)) -
            24
          ctx.fillStyle = i % 2 ? '#fffaf0c4' : '#fffaf088'
          if (snow) {
            ctx.beginPath()
            ctx.arc(x, y, 1.8 * depth, 0, 2 * Math.PI)
            ctx.fill()
          } else ctx.fillRect(x, y, wind ? 32 * depth : 1, wind ? 1 : 14 * depth)
        }
        if (snow) {
          ctx.fillStyle = '#fffaf0bb'
          ctx.fillRect(0, h - 4, w, 4)
        }
      }
    }
    const resize = () => {
      cancelAnimationFrame(frame)
      w = el.clientWidth
      h = el.clientHeight
      const ratio = Math.min(1.5, window.devicePixelRatio || 1)
      el.width = Math.round(w * ratio)
      el.height = Math.round(h * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      previous = -Infinity
      paint(performance.now())
    }
    resize()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    observer?.observe(el)
    if (!observer) window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [kind, still, sun])
  return (
    <canvas
      ref={ref}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  )
}
