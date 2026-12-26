import React from 'react'
import { usePrefs } from '../personal/state'
import { Frame, T, Btn, Heading, jump } from '../ui'
import { books } from '../../lib/scripture/catalog'
import { NoteCard } from '../bible'
export default function Notes() {
  const notes = usePrefs((s) => s.notes),
    marks = usePrefs((s) => s.marks)
  return (
    <Frame title="本机笔记">
      <T title size={27}>
        读经感悟 · {notes.length}
      </T>
      {!notes.length && <T muted>点按经文，写下第一条感悟。</T>}
      {notes.map((n) => (
        <NoteCard key={n.id} note={n} />
      ))}
      <Heading title="划线与高亮" />
      {Object.entries(marks).map(([k, m]) => {
        const [b, c, v] = k.split('.').map(Number)
        return (
          <Btn
            key={k}
            icon={m.highlight ? 'sun' : 'underline'}
            text={books[b - 1] + ' ' + c + ':' + v}
            onPress={() => jump(b, c, v)}
          />
        )
      })}
    </Frame>
  )
}
