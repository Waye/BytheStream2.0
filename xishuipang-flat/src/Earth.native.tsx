import React, { memo, useEffect, useMemo, useRef } from 'react'
import { WebView } from 'react-native-webview'
import type { EarthProps } from './atlasBridge'

export const Earth = memo(function Earth({ html, command, onPlace }: EarthProps) {
  const ref = useRef<WebView>(null)
  const ready = useRef(false)
  const source = useMemo(() => ({ html, baseUrl: 'about:blank' }), [html])
  const send = () => ref.current?.postMessage(JSON.stringify(command))
  useEffect(() => {
    if (ready.current) send()
  }, [command])
  return (
    <WebView
      ref={ref}
      source={source}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(r) => r.url === 'about:blank'}
      onLoadStart={() => {
        ready.current = false
      }}
      onLoad={() => {
        ready.current = true
        send()
      }}
      onMessage={(e) => onPlace(e.nativeEvent.data)}
      scrollEnabled={false}
      bounces={false}
      nestedScrollEnabled
      overScrollMode="never"
      setBuiltInZoomControls={false}
      setDisplayZoomControls={false}
      domStorageEnabled={false}
      allowFileAccess={false}
      mixedContentMode="never"
      setSupportMultipleWindows={false}
      style={{ flex: 1, backgroundColor: '#0a2333' }}
    />
  )
})
