import React, { memo, useEffect, useRef } from 'react'
import type { EarthProps } from './atlasBridge'

export const Earth = memo(function Earth({ html, command, onPlace }: EarthProps) {
  const ref = useRef<HTMLIFrameElement>(null)
  const ready = useRef(false)
  const send = () => ref.current?.contentWindow?.postMessage(JSON.stringify(command), '*')
  function measure() {
    const frame = ref.current
    if (!frame || !ready.current || !frame.clientWidth || !frame.clientHeight) return
    frame.contentWindow?.postMessage(
      JSON.stringify({
        action: 'viewport',
        w: frame.clientWidth,
        h: frame.clientHeight,
      }),
      '*',
    )
  }
  useEffect(() => {
    if (ready.current) send()
  }, [command])
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    function receive(e: MessageEvent) {
      if (e.source === ref.current?.contentWindow && typeof e.data === 'string') onPlace(e.data)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [onPlace])
  return (
    <iframe
      ref={ref}
      sandbox="allow-scripts"
      title="圣经地图"
      onLoad={() => {
        ready.current = true
        measure()
        send()
      }}
      style={{ width: '100%', height: '100%', display: 'block', border: 0, touchAction: 'none' }}
      srcDoc={html}
    />
  )
})
