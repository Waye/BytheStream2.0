import React from 'react'
import { Frame, T } from '../ui'
import { ArticleRow } from '../magazine'
import { resolve } from '../data'
import { usePrefs } from '../personal/state'
export default function Favorites() {
  const ids = usePrefs((s) => s.fav)
  return (
    <Frame title="我的收藏">
      {!ids.length && <T muted>点击文章上的书签，即可保存在本机。</T>}
      {ids.map((id) => (
        <ArticleRow key={id} item={resolve(id)} />
      ))}
    </Frame>
  )
}
