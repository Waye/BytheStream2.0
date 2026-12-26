import React, { useState } from 'react'
import { View, Modal } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useArticle, imageTag, photo, useIssue, useRecordings } from '../data'
import { Frame, Btn, T, Rule, Pic, wrap, go, jump, Tap, navy, flex } from '../ui'
import { Bookmark } from '../magazine'
import { Track } from '../listen'
import { usePrefs, change } from '../personal/state'
import { share } from '../bible'
import { references } from '../citations'
export default function Article() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const { item: t, loading } = useArticle(id),
    { items } = useIssue(t.volume)
  const tracks = useRecordings(t.volume),
    track = tracks.find((a) => a.id === id)
  const index = items.findIndex((a) => a.id === id)
  const size = usePrefs((s) => 16 + 2 * s.size),
    trad = usePrefs((s) => s.trad)
  const [image, setImage] = useState('')
  return (
    <Frame
      title={'第 ' + t.volume + ' 期'}
      tools={
        <>
          <Btn text="Aa" onPress={() => go('settings')} />
          <Btn text={trad ? '简' : '繁'} onPress={() => change({ trad: !trad })} />
          <Bookmark id={id} />
          <Btn
            icon="share"
            label="分享"
            onPress={() =>
              share(
                '《溪水旁》第 ' +
                  t.volume +
                  ' 期 · ' +
                  t.title +
                  '\n' +
                  t.author +
                  '\n' +
                  (t.content?.[0] || ''),
              )
            }
          />
        </>
      }
    >
      <T muted>
        {t.category}　·　VOL. {t.volume}
      </T>
      <T title size={31}>
        {t.title}
      </T>
      <T muted>
        {t.author}　{t.mins} 分钟
      </T>
      {track && <Track track={track} />}
      <Rule />
      {!t.content && <T muted>{loading ? '正文加载中…' : '未缓存这篇文章，请连接期刊服务后重试。'}</T>}
      {t.content?.map((line, i) => {
        const img = imageTag(line),
          refs = references(line)
        if (img)
          return (
            <Tap key={i} onPress={() => setImage(img[1])}>
              <Pic source={photo(t.volume, img[1])} fit="contain" ratio={1.36} />
              {!!img[2] && (
                <T muted size={14}>
                  {img[2]}
                </T>
              )}
            </Tap>
          )
        return (
          <View key={i}>
            <T size={size} style={{ lineHeight: Math.round(size * 1.92) }}>
              {line}
            </T>
            {!!refs.length && (
              <View style={wrap}>
                {refs.map(([name, ref]) => (
                  <Btn text={name} key={name} active icon="book-open" onPress={() => jump(...ref)} />
                ))}
              </View>
            )}
          </View>
        )
      })}
      <Rule />
      <View style={wrap}>
        {index > 0 && (
          <Btn text="上一篇" icon="arrow-left" onPress={() => go('article', { id: items[index - 1].id })} />
        )}
        <Btn text="本期目录" onPress={() => go('issue', { id: String(t.volume) })} />
        {index >= 0 && index < items.length - 1 && (
          <Btn text="下一篇" icon="arrow-right" onPress={() => go('article', { id: items[index + 1].id })} />
        )}
      </View>
      {!!image && (
        <Modal onRequestClose={() => setImage('')} visible>
          <Tap
            style={[flex, { backgroundColor: navy, justifyContent: 'center' }]}
            onPress={() => setImage('')}
          >
            <Pic source={photo(t.volume, image)} fit="contain" ratio={0.85} />
          </Tap>
        </Modal>
      )}
    </Frame>
  )
}
