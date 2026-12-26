import React, { useState, useEffect, useRef } from 'react'
import { AppState, View, ScrollView, FlatList, useWindowDimensions, RefreshControl } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useIsFocused } from '@react-navigation/native'
import { services, memories } from './generated/edition.json'
import { Weather } from './weather'
import { books, chapter, sermons } from '../lib/scripture/catalog'
import { loadBook } from '../lib/scripture/text'
import { Item, Issue, useIssue, useCatalog, useRecordings, photo, recordings } from './data'
import { usePrefs, session, useSession, change, toggle } from './personal/state'
import {
  T,
  Tap,
  Pic,
  Rule,
  Heading,
  Btn,
  Panel,
  row,
  flex,
  color,
  go,
  navy,
  orange,
  cream,
  Paper,
} from './ui'
import { ListenButton, Track } from './listen'

export const news = [
  ...services.map((s) => ({ ...s, href: 'https://chinesegospelchurch.net/' + s.id + '/' })),
  ...memories.map(([art, title, info, text, label, href], i) => ({
    art,
    title,
    info,
    href,
    rows: [[label, '', text]],
    address: '',
    id: 'memory' + i,
  })),
]
function Banner({ inView }: { inView: boolean }) {
  const [index, setIndex] = useState(0),
    [width, size] = useState(0)
  const scroller = useRef<ScrollView>(null)
  const visible = useIsFocused(),
    home = useSession((s) => s.tab === 0),
    still = usePrefs((s) => s.prefersStill)
  const [touch, setTouch] = useState(false)
  const [foreground, setForeground] = useState(AppState.currentState !== 'background')
  useEffect(() => {
    const handler = AppState.addEventListener('change', (s) => setForeground(s === 'active'))
    return () => handler.remove()
  }, [])
  const move = (i: number, animate = true) => {
    setIndex(i)
    scroller.current?.scrollTo({ x: width * i, animated: animate && !still && Math.abs(index - i) === 1 })
  }
  useEffect(() => {
    if (width) move(index, false)
  }, [width])
  useEffect(() => {
    if (!home || !inView || !visible || !foreground || still || touch || !width) return
    const timer = setTimeout(() => move((index + 1) % news.length), 7500)
    return () => clearTimeout(timer)
  }, [home, inView, visible, foreground, still, touch, width, index])
  const native = React.useMemo(() => Gesture.Native().disallowInterruption(true), [])
  return (
    <View
      style={{ backgroundColor: navy, borderBottomLeftRadius: 30, overflow: 'hidden' }}
      onLayout={(e) => size(e.nativeEvent.layout.width)}
    >
      {!!width && (
        <View>
          <GestureDetector gesture={native}>
            <ScrollView
              horizontal
              pagingEnabled
              ref={scroller}
              showsHorizontalScrollIndicator={false}
              onTouchStart={() => setTouch(true)}
              onTouchEnd={() => setTouch(false)}
              onTouchCancel={() => setTouch(false)}
              onScroll={(e) => {
                const i = Math.max(
                  0,
                  Math.min(news.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)),
                )
                if (i !== index) setIndex(i)
              }}
              scrollEventThrottle={64}
              onMomentumScrollEnd={(e) =>
                setIndex(
                  Math.min(news.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))),
                )
              }
            >
              {news.map((s, i) => (
                <Tap key={s.id} style={{ width }} onPress={() => go('service', { id: s.id })}>
                  {Math.abs(i - index) <= 1 || Math.abs(i - index) === news.length - 1 ? (
                    <Pic name={s.art} fit="contain" ratio={2} alt={s.title} />
                  ) : (
                    <View style={{ width, aspectRatio: 2 }} />
                  )}
                </Tap>
              ))}
            </ScrollView>
          </GestureDetector>
          <Weather inView={inView} />
        </View>
      )}
      <Tap
        onPress={() => go('service', { id: news[index].id })}
        style={{ paddingHorizontal: 20, paddingTop: 16 }}
      >
        <View style={row}>
          <T title tint={cream} size={21} style={flex}>
            {news[index].title}
          </T>
          <T tint={orange} size={22}>
            ↗
          </T>
        </View>
        <T tint="#c3d3d5" size={14}>
          {news[index].info}
        </T>
      </Tap>
      <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
        {news.map((n, i) => (
          <Tap key={n.id} label={n.title} onPress={() => move(i)} style={{ padding: 11 }}>
            <View
              style={{
                height: 6,
                width: i === index ? 20 : 6,
                borderRadius: 4,
                backgroundColor: i === index ? orange : '#97b5bf',
              }}
            />
          </Tap>
        ))}
      </View>
    </View>
  )
}
export function Cover({ issue }: { issue: Issue }) {
  const image = photo(issue.id, issue.coverImage)
  if (image) return <Pic source={image} fit="contain" ratio={0.745} />
  return (
    <View
      style={{ backgroundColor: navy, aspectRatio: 0.745, padding: '10%', justifyContent: 'space-between' }}
    >
      <T tint={cream} title>
        溪水旁
      </T>
      <View style={row}>
        <T title size={38} tint={cream}>
          {issue.id}
        </T>
        <View style={{ backgroundColor: orange, borderRadius: 40, width: 20, height: 20 }} />
      </View>
      <T size={12} tint={cream} lines={2}>
        {issue.subtitle || '多伦多华人福音堂'}
      </T>
    </View>
  )
}
export function Bookmark({ id }: { id: string }) {
  const saved = usePrefs((s) => s.fav.includes(id))
  return (
    <Btn
      icon="bookmark"
      active={saved}
      label={saved ? '取消收藏' : '收藏文章'}
      onPress={() => change((p) => ({ fav: toggle(p.fav, id) }))}
    />
  )
}
export const ArticleRow = React.memo(function ArticleRow({ item, index }: { item: Item; index?: number }) {
  return (
    <View style={{ gap: 12 }}>
      <Rule />
      <View style={row}>
        <Tap style={flex} onPress={() => go('article', { id: item.id })}>
          <View style={row}>
            {index != null ? (
              <T muted size={14}>
                {String(index + 1).padStart(2, '0')}
              </T>
            ) : item.firstImage ? (
              <View style={{ width: 70 }}>
                <Pic source={photo(item.volume, item.firstImage)} ratio={1} />
              </View>
            ) : null}
            <View style={[flex, { gap: 5 }]}>
              <T title size={19}>
                {item.title}
              </T>
              <T size={13} muted>
                {[item.category, item.author, item.mins ? item.mins + ' 分钟' : '']
                  .filter(Boolean)
                  .join(' · ')}
              </T>
            </View>
          </View>
        </Tap>
        <Bookmark id={item.id} />
      </View>
    </View>
  )
})
export function issueLink(i: Issue) {
  go('issue', { id: String(i.id) })
}
function Continue() {
  const b = usePrefs((s) => s.book),
    c = usePrefs((s) => s.chapter),
    v = usePrefs((s) => s.verse),
    voice = usePrefs((s) => s.voice)
  const [text, setText] = useState('')
  useEffect(() => {
    let alive = true
    loadBook(b)
      .then((book) => {
        if (alive) setText(book[0]?.[c - 1]?.[v - 1] || '')
      })
      .catch(() => setText(''))
    return () => {
      alive = false
    }
  }, [b, c, v])
  return (
    <View style={{ gap: 14 }}>
      <Heading title="继续读经" action="笔记" onPress={() => go('notes')} />
      <Tap onPress={() => session({ tab: 3 })}>
        <Pic name="sheep" fit="contain" ratio={2.16} />
      </Tap>
      <View style={row}>
        <Tap style={flex} onPress={() => session({ tab: 3 })}>
          <T title size={21}>
            {books[b - 1]} {c}:{v}
          </T>
        </Tap>
        <ListenButton track={chapter(b, c, voice)} solid />
      </View>
      {!!text && (
        <T muted lines={3}>
          {text}
        </T>
      )}
    </View>
  )
}
export function Home() {
  const { volumes, status, reload } = useCatalog(),
    current = volumes[0]
  const { items } = useIssue(current.id),
    audio = useRecordings(current.id)
  const wide = useWindowDimensions().width >= 830,
    c = color()
  const gap = { gap: 15, flex: wide ? 1 : undefined }
  // The banner is the first item inside the panel. Only notify React when
  // scrolling crosses its lower edge, not on every scroll frame.
  const viewport = useRef({ bottom: Infinity, y: 0, visible: true })
  const [inView, setInView] = useState(true)
  function checkVisibility() {
    const v = viewport.current
    const visible = v.y < v.bottom
    if (visible !== v.visible) {
      v.visible = visible
      setInView(visible)
    }
  }
  return (
    <ScrollView
      refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}
      scrollEventThrottle={120}
      onScroll={(e) => {
        viewport.current.y = e.nativeEvent.contentOffset.y
        checkVisibility()
      }}
    >
      <Panel wide>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 44 : 12 }}>
          <View style={gap}>
            <View
              onLayout={(e) => {
                viewport.current.bottom = e.nativeEvent.layout.height + 20
                checkVisibility()
              }}
            >
              <Banner inView={inView} />
            </View>
            <Heading
              title="本期阅读"
              action={'第 ' + current.id + ' 期'}
              onPress={() => issueLink(current)}
            />
            <Tap onPress={() => issueLink(current)}>
              <View style={[row, { gap: 22 }]}>
                <View style={{ width: '36%' }}>
                  <Cover issue={current} />
                </View>
                <View style={[flex, { gap: 10 }]}>
                  <T muted size={13}>
                    VOL. {current.id}　·　{current.count} 篇
                  </T>
                  <T title size={25}>
                    {current.subtitle || '溪水旁'}
                  </T>
                  <T tint={c.accent} bold>
                    打开本期　→
                  </T>
                </View>
              </View>
            </Tap>
            {items.slice(0, 3).map((t) => (
              <ArticleRow key={t.id} item={t} />
            ))}
          </View>
          <View style={gap}>
            <Continue />
            <Paper dark>
              <View
                style={{
                  backgroundColor: navy,
                  padding: 17,
                  paddingTop: 0,
                  borderBottomLeftRadius: 26,
                  gap: 13,
                }}
              >
                <Heading title="有声溪水旁" action="聆听" onPress={() => session({ tab: 2 })} />
                {(audio.length ? audio : recordings)
                  .slice(0, 2)
                  .concat(sermons[0])
                  .map((t) => (
                    <Track key={t.id} track={t} />
                  ))}
              </View>
            </Paper>
            <Heading title="往期选读" action="更多" onPress={() => session({ tab: 1 })} />
            <View style={[row, { alignItems: 'flex-start' }]}>
              {volumes.slice(1, 4).map((i) => (
                <Tap key={i.id} style={flex} onPress={() => issueLink(i)}>
                  <Cover issue={i} />
                  <T muted size={14}>
                    第 {i.id} 期
                  </T>
                </Tap>
              ))}
            </View>
          </View>
        </View>
        <T muted size={12}>
          {status} · {volumes.length} 期
        </T>
      </Panel>
    </ScrollView>
  )
}
export function Archive() {
  const { volumes, status, reload } = useCatalog(),
    [coverOnly, filter] = useState(false),
    [asc, sort] = useState(false)
  const { width } = useWindowDimensions(),
    n = width >= 1000 ? 4 : width >= 620 ? 3 : 2
  const data = React.useMemo(() => {
    const list = volumes.filter((i) => !coverOnly || i.coverImage)
    return asc ? list.reverse() : list
  }, [volumes, coverOnly, asc])
  return (
    <FlatList
      key={n}
      data={data}
      numColumns={n}
      keyExtractor={(i) => String(i.id)}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      updateCellsBatchingPeriod={45}
      windowSize={5}
      removeClippedSubviews={false}
      contentContainerStyle={{ width: '100%', maxWidth: 1140, alignSelf: 'center', padding: 14 }}
      ListHeaderComponent={
        <View style={{ gap: 12, padding: 8 }}>
          <View style={row}>
            <T title size={30} style={flex}>
              全部期刊
            </T>
            <Btn icon="refresh-cw" label="刷新期刊" onPress={reload} />
          </View>
          <T muted>
            {data.length} 期 · {status}
          </T>
          <View style={row}>
            <Btn text={asc ? '最早优先' : '最新优先'} icon="chevrons-down" onPress={() => sort(!asc)} />
            <Btn text="仅原刊封面" icon="image" active={coverOnly} onPress={() => filter(!coverOnly)} />
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <Tap
          onPress={() => issueLink(item)}
          style={{ width: (100 / n + '%') as '50%', padding: 9, marginBottom: 18 }}
        >
          <Cover issue={item} />
          <T muted size={13}>
            VOL. {item.id}
          </T>
          <T title lines={3}>
            {item.subtitle || '溪水旁'}
          </T>
        </Tap>
      )}
    />
  )
}
