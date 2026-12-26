import React from 'react'
import { WebView } from 'react-native-webview'
export function Earth({ html }: { html: string }) {
  return (
    <WebView
      source={{ html, baseUrl: 'about:blank' }}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(r) => r.url === 'about:blank'}
      scrollEnabled={false}
      domStorageEnabled={false}
      allowFileAccess={false}
      mixedContentMode="never"
      setSupportMultipleWindows={false}
      style={{ height: 375, backgroundColor: '#0a2333' }}
    />
  )
}
