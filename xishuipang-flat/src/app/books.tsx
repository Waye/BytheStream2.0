import React, { useState } from 'react'
import { View } from 'react-native'
import { books, chapters } from '../../lib/scripture/catalog'
import { usePrefs } from '../personal/state'
import { Frame, T, Btn, wrap, jump } from '../ui'
export default function Books() {
  const b = usePrefs((s) => s.book),
    c = usePrefs((s) => s.chapter),
    [book, set] = useState(b)
  return (
    <Frame title="选择书卷和章节">
      <Btn icon="book" text={book ? books[book - 1] + ' · 更换书卷' : '全部书卷'} onPress={() => set(0)} />
      {book ? (
        <View style={wrap}>
          {Array.from({ length: chapters(book) }, (_, i) => (
            <Btn
              key={i}
              text={String(i + 1)}
              active={book === b && c === i + 1}
              onPress={() => jump(book, i + 1)}
            />
          ))}
        </View>
      ) : (
        [0, 39].map((start, i) => (
          <React.Fragment key={start}>
            <T title size={26}>
              {i ? '新约' : '旧约'}
            </T>
            <View style={wrap}>
              {books.slice(start, i ? 66 : 39).map((s, j) => (
                <Btn key={s} text={s} onPress={() => set(start + j + 1)} />
              ))}
            </View>
          </React.Fragment>
        ))
      )}
    </Frame>
  )
}
