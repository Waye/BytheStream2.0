import React, { useEffect, useRef } from 'react'
export type Conditions = { kind: 'snow' | 'rain' | 'wind' | 'clear' | 'cloud'; still: boolean; sun: number }
export function Effects({ kind, still, sun }: Conditions) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current,
      ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const paint = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (el.width !== w) el.width = w
      if (el.height !== h) el.height = h
      ctx.clearRect(0, 0, w, h)
      const t = still ? 2 : performance.now() / 1000
      if (kind === 'clear' && sun >= 0 && sun <= 1) {
        ctx.fillStyle = '#ffb96077'
        ctx.beginPath()
        ctx.arc(w * (0.1 + 0.8 * sun), h * (0.68 - 0.52 * Math.sin(sun * Math.PI)), 15, 0, Math.PI * 2)
        ctx.fill()
      } else if (kind === 'snow' || kind === 'rain' || kind === 'wind') {
        ctx.fillStyle = '#fffaf0cf'
        for (let i = 0; i < 42; i++) {
          const y = (((i * 37 + t * (kind === 'wind' ? 0 : kind === 'snow' ? 15 : 140)) % 265) / 265) * h
          const x = ((i * 67 + t * (kind === 'wind' ? 190 : 12)) % (w + 32)) - 16
          ctx.fillRect(
            x,
            y,
            kind === 'wind' ? 28 : kind === 'rain' ? 1 : 3,
            kind === 'rain' ? 14 : kind === 'snow' ? 3 : 1,
          )
        }
      }
    }
    paint()
    const t = still || kind === 'clear' || kind === 'cloud' ? undefined : setInterval(paint, 50)
    window.addEventListener('resize', paint)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', paint)
    }
  }, [kind, still, sun])
  return (
    <canvas
      ref={ref}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  )
}
