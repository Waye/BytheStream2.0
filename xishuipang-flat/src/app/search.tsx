import React, { useState } from 'react'
import { useSearch } from '../data'
import { Frame, Field, T, Btn } from '../ui'
import { ArticleRow } from '../magazine'
export default function Search() {
  const [input, set] = useState('')
  const { items, loading, offline, retry, more } = useSearch(input)
  return (
    <Frame title="搜索期刊">
      <Field placeholder="输入标题、作者或关键词" value={input} onChange={set} />
      {!!input && (
        <T muted>{loading ? '搜索中…' : (offline ? '随包内容 · ' : '') + items.length + ' 条结果'}</T>
      )}
      {items.map((t) => (
        <ArticleRow item={t} key={t.id} />
      ))}
      {more && <Btn text={retry ? '重试加载' : '更多结果'} onPress={more} />}
    </Frame>
  )
}
