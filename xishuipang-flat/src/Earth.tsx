import React from 'react'
export function Earth({ html }: { html: string }) {
  return (
    <iframe
      sandbox="allow-scripts"
      title="圣经地图"
      style={{ width: '100%', height: 375, border: 0 }}
      srcDoc={html}
    />
  )
}
