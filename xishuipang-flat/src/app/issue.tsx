import React from 'react'
import { View, useWindowDimensions } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { playList } from '../../lib/playback/lists'
import { Frame, T, Btn, Heading, Tap, go } from '../ui'
import { useIssue, useCatalog, useRecordings } from '../data'
import { Cover, ArticleRow } from '../magazine'
import { Track } from '../listen'
export default function Issue() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const v = Number(id),
    i = useCatalog().volumes.find((x) => x.id === v)
  const { items, loading, error } = useIssue(v),
    tracks = useRecordings(v),
    wide = useWindowDimensions().width > 810
  return (
    <Frame title={'第 ' + v + ' 期'} wide>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 36 }}>
        <View style={{ gap: 15, width: wide ? '38%' : '100%' }}>
          {i && (
            <Tap
              style={{ width: '64%', maxWidth: 260, alignSelf: 'center' }}
              onPress={() => {
                const t = items.find((a) => a.category?.includes('封面'))
                if (t) go('article', { id: t.id })
              }}
            >
              <Cover issue={i} />
            </Tap>
          )}
          <T title size={28}>
            {i?.subtitle || '溪水旁'}
          </T>
          <T muted>
            {items.length} 篇 · {items.reduce((n, t) => n + t.mins, 0)} 分钟
          </T>
          {tracks.length > 0 && (
            <Btn
              icon="play"
              solid
              text={'播放本期 · ' + tracks.length + ' 篇有声'}
              onPress={() => playList(tracks)}
            />
          )}
          {tracks.map((t) => (
            <Track key={t.id} track={t} />
          ))}
        </View>
        <View style={{ flex: wide ? 1 : undefined, gap: 18 }}>
          <Heading title="本期目录" />
          {!items.length && (
            <T muted>
              {loading ? '目录加载中…' : error ? '本期需要联网读取，请检查期刊服务。' : '还没有文章'}
            </T>
          )}
          {items.map((t, i) => (
            <ArticleRow item={t} index={i} key={t.id} />
          ))}
        </View>
      </View>
    </Frame>
  )
}
