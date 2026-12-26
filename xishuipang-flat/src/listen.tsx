import React, { useEffect, useMemo, useState } from 'react'
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated'
import { View, ScrollView, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppStore as player } from '../lib/store'
import { parseChapter, sermons, itemFor } from '../lib/scripture/catalog'
import { changeDownload, useDownloads } from '../lib/scripture/storage'
import { useDuration } from './playback'
import { playList } from '../lib/playback/lists'
import { Item, photo, resolve, recordings, mediaLength, useCatalog, useRecordings } from './data'
import { change, usePrefs, prefs, toggle, uid, session } from './personal/state'
import {
  T,
  Btn,
  Tap,
  Pic,
  Panel,
  Field,
  Heading,
  Rule,
  row,
  flex,
  wrap,
  color,
  orange,
  cream,
  go,
} from './ui'
export const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
export const artFor = (id: string) => (parseChapter(id) ? 'sheep' : id.startsWith('pod-') ? 'pulpit' : 'lyre')
export function Artwork({ track }: { track: Item }) {
  return <Pic name={artFor(track.id)} source={photo(track.volume, track.firstImage)} ratio={1} />
}
export function play(t: Item) {
  const p = player.getState()
  if (p.queue[p.currentIdx]?.id === t.id) p.togglePlay()
  else p.playNow(t)
}
export function ListenButton({ track, solid = false }: { track: Item; solid?: boolean }) {
  const on = player((s) => s.playing && s.queue[s.currentIdx]?.id === track.id)
  return (
    <Btn
      icon={on ? 'pause' : 'play'}
      label={(on ? '暂停' : '播放') + track.title}
      level={2}
      solid={solid}
      onPress={() => play(track)}
    />
  )
}
export function collect(id: string) {
  if (!prefs().liked.includes(id)) change((p) => ({ liked: [id, ...p.liked] }))
  go('lists', { track: id })
}
export function Download({ id }: { id: string }) {
  const saved = useDownloads((s) => s.ids.includes(id)),
    pending = useDownloads((s) => s.pending[id])
  if (!itemFor(id)) return null
  return (
    <Btn
      icon={pending ? 'loader' : saved ? 'check-circle' : 'download'}
      label={saved ? '移除下载' : '离线下载'}
      active={saved}
      disabled={pending}
      onPress={() => void changeDownload(id, saved)}
    />
  )
}
export const Track = React.memo(function Track({
  track,
  download = false,
  remove,
}: {
  track: Item
  download?: boolean
  remove?: () => void
}) {
  const active = player((s) => s.queue[s.currentIdx]?.id === track.id)
  const duration = track.durationSeconds || mediaLength?.[track.id]
  const liked = usePrefs((s) => s.liked.includes(track.id)),
    c = color()
  return (
    <View style={{ gap: 10 }}>
      <Rule />
      <View style={[row, { gap: 3 }]}>
        <Tap
          style={flex}
          onPress={() => {
            if (!active) play(track)
            go('player')
          }}
        >
          <View style={row}>
            <View style={{ width: 46 }}>
              <Artwork track={track} />
            </View>
            <View style={flex}>
              <T title tint={active ? c.accent : c.ink}>
                {track.title}
              </T>
              <T muted size={12}>
                {[track.date, track.author, duration ? clock(duration) : ''].filter(Boolean).join(' · ')}
              </T>
            </View>
          </View>
        </Tap>
        {download && <Download id={track.id} />}
        <Btn
          icon={liked ? 'check-circle' : 'plus-circle'}
          active={liked}
          label="加入歌单"
          onPress={() => collect(track.id)}
        />
        {remove ? <Btn icon="x" label="从队列移除" onPress={remove} /> : <ListenButton track={track} />}
      </View>
    </View>
  )
})
export function Mini({ bottom = false }: { bottom?: boolean }) {
  const track = player((s) => s.queue[s.currentIdx])
  const error = player((s) => s.audioError),
    loading = player((s) => s.audioLoading)
  const folded = usePrefs((s) => s.miniFolded),
    safe = useSafeAreaInsets()
  const still = usePrefs((s) => s.prefersStill)
  const padding = useSharedValue(folded ? 0 : 7)
  useEffect(() => {
    const next = folded ? 0 : 7
    padding.value = still ? next : withTiming(next, { duration: 180, easing: Easing.out(Easing.cubic) })
  }, [folded, still])
  const foldStyle = useAnimatedStyle(() => ({ paddingVertical: padding.value }))
  if (!track) return null
  return (
    <View style={{ backgroundColor: '#082638', paddingBottom: bottom ? safe.bottom : 0 }}>
      <Progress key={track.id} track={track} />
      <Animated.View
        style={[
          row,
          {
            paddingHorizontal: 10,
            alignSelf: 'center',
            maxWidth: 1100,
            width: '100%',
            gap: 3,
          },
          foldStyle,
        ]}
      >
        <Tap style={flex} onPress={() => go('player')}>
          <View style={row}>
            {!folded && (
              <View style={{ width: 43 }}>
                <Artwork track={track} />
              </View>
            )}
            <View style={flex}>
              <T bold size={14} tint={cream} lines={1}>
                {track.title}
              </T>
              {!folded && (
                <T size={12} tint={error ? orange : '#bdd2d9'} lines={1}>
                  {error || (loading ? '加载中…' : track.author)}
                </T>
              )}
            </View>
          </View>
        </Tap>
        <ListenButton track={track} />
        {!folded && <Btn icon="list" label="播放队列" onPress={() => go('queue')} />}
        <Btn
          icon={folded ? 'chevron-up' : 'chevron-down'}
          label={folded ? '展开播放器' : '收起播放器'}
          onPress={() => change({ miniFolded: !folded })}
        />
      </Animated.View>
    </View>
  )
}
function Progress({ track }: { track: Item }) {
  const total = useDuration(track)
  const still = usePrefs((s) => s.prefersStill)
  const pct = player((s) => (total > 0 ? Math.min(100, (100 * s.audioPosition) / total) : 0))
  const fill = useSharedValue(pct)
  const previous = React.useRef(pct)
  useEffect(() => {
    fill.value =
      still || pct < previous.current || pct - previous.current > 3
        ? pct
        : withTiming(pct, { duration: 280, easing: Easing.linear })
    previous.current = pct
  }, [pct, still])
  const style = useAnimatedStyle(() => ({ width: (fill.value + '%') as '0%' }))
  return (
    <View style={{ height: 3, backgroundColor: '#456374' }}>
      <Animated.View style={[{ height: 3, backgroundColor: orange }, style]} />
    </View>
  )
}
const searchText = sermons.map((t) => [t.title, t.author, t.ref, t.date].join(' '))
export function Listen() {
  const [tab, setTab] = useState(0),
    [filter, setFilter] = useState(''),
    [limit, setLimit] = useState(16)
  const { volumes } = useCatalog(),
    latest = useRecordings(volumes[0].id)
  const list = useMemo(
    () => Array.from(new Map([...latest, ...recordings].map((t) => [t.id, t])).values()),
    [latest],
  )
  const recent = usePrefs((s) => s.recent),
    downloads = useDownloads((s) => s.ids),
    message = useDownloads((s) => s.message)
  const playing = player((s) => s.queue[s.currentIdx]),
    wide = useWindowDimensions().width > 870
  const primary: Item = playing || sermons[0]
  const query = React.useDeferredValue(filter.trim())
  const matches = useMemo(
    () => (query ? sermons.filter((_, i) => searchText[i].includes(query)) : sermons),
    [query],
  )
  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <Panel wide>
        <View style={row}>
          <T title size={30} style={flex}>
            聆听溪水旁
          </T>
          <Btn text="队列" icon="list" onPress={() => go('queue')} />
        </View>
        <View style={wrap}>
          {['精选', '主日信息', '歌单', '最近', '离线'].map((name, i) => (
            <Btn key={name} text={name} active={tab === i} onPress={() => setTab(i)} />
          ))}
        </View>
        {!!message && (
          <T size={13} muted>
            {message}
          </T>
        )}
        {tab === 0 ? (
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 40 : 14 }}>
            <View style={{ width: wide ? '42%' : '100%', gap: 12 }}>
              <Tap
                onPress={() => {
                  if (!playing) play(primary)
                  go('player')
                }}
              >
                <Pic
                  ratio={wide ? 1.15 : 1.65}
                  name={artFor(primary.id)}
                  source={photo(primary.volume, primary.firstImage)}
                />
              </Tap>
              <T tint={orange} bold>
                {playing ? '继续聆听' : '最新主日信息'}
              </T>
              <T title size={25}>
                {primary.title}
              </T>
              <T muted>{[primary.author, primary.date, primary.ref].filter(Boolean).join(' · ')}</T>
              <View style={row}>
                <ListenButton track={primary} solid />
                <Btn icon="plus-circle" text="加入歌单" onPress={() => collect(primary.id)} />
                <Download id={primary.id} />
              </View>
            </View>
            <View style={{ flex: wide ? 1 : undefined, gap: 12 }}>
              <Heading title="期刊朗读" action="期刊" onPress={() => session({ tab: 1 })} />
              {list
                .filter((t) => t.id !== primary.id)
                .map((t) => (
                  <Track key={t.id} track={t} />
                ))}
              <Heading title="主日信息" action="全部" onPress={() => setTab(1)} />
              {sermons
                .filter((t) => t.id !== primary.id)
                .slice(0, 3)
                .map((t) => (
                  <Track track={t} key={t.id} />
                ))}
              <Heading title="有声圣经" action="选择章节" onPress={() => session({ tab: 3 })} />
            </View>
          </View>
        ) : tab === 1 ? (
          <>
            <Field
              placeholder="搜索题目、讲员、经文或日期"
              value={filter}
              onChange={(v) => {
                setFilter(v)
                setLimit(16)
              }}
            />
            <T muted>{matches.length} 篇主日信息</T>
            {matches.slice(0, limit).map((t) => (
              <Track track={t} key={t.id} download />
            ))}
            {limit < matches.length && <Btn text="加载更多" onPress={() => setLimit(limit + 20)} />}
          </>
        ) : tab === 2 ? (
          <Lists />
        ) : (
          <>
            {(tab === 3 ? recent : downloads).map((id) => (
              <Track key={id} track={resolve(id)} download={tab === 4} />
            ))}
            {!(tab === 3 ? recent : downloads).length && (
              <T muted>
                {tab === 3
                  ? '播放后，最近听过的内容会出现在这里。'
                  : '在主日信息或圣经章节旁点下载，可在本机离线收听。'}
              </T>
            )}
          </>
        )}
      </Panel>
    </ScrollView>
  )
}
export function Lists({ target }: { target?: string }) {
  const [name, setName] = useState(''),
    [opened, setOpened] = useState('')
  const liked = usePrefs((s) => s.liked),
    lists = usePrefs((s) => s.playlists)
  const all = [{ id: 'liked', name: '喜欢', tracks: liked }, ...lists],
    current = all.find((l) => l.id === opened)
  const add = (id: string) => {
    if (!target) return setOpened(id)
    if (id === 'liked') change({ liked: toggle(liked, target) })
    else
      change({ playlists: lists.map((p) => (p.id === id ? { ...p, tracks: toggle(p.tracks, target) } : p)) })
  }
  const create = () => {
    const id = uid()
    change({ playlists: [...lists, { id, name: name.trim(), tracks: target ? [target] : [] }] })
    setName('')
    if (!target) setOpened(id)
  }
  if (current)
    return (
      <>
        <View style={row}>
          <Btn icon="arrow-left" label="全部歌单" onPress={() => setOpened('')} />
          <T title size={22} style={flex}>
            {current.name}
          </T>
          <Btn
            icon="play"
            label="播放歌单"
            solid
            disabled={!current.tracks.length}
            onPress={() => playList(current.tracks.map(resolve))}
          />
        </View>
        {!current.tracks.length && <T muted>用音频旁的 ＋ 添加。</T>}
        {current.tracks.map((id) => (
          <Track key={id} track={resolve(id)} />
        ))}
        {current.id !== 'liked' && !current.tracks.length && (
          <Btn
            text="删除空歌单"
            onPress={() => {
              change({ playlists: lists.filter((l) => l.id !== opened) })
              setOpened('')
            }}
          />
        )}
      </>
    )
  return (
    <>
      {target && (
        <>
          <T title size={22}>
            {resolve(target).title}
          </T>
          <T muted>点选歌单可加入或移除</T>
        </>
      )}
      {all.map((l) => (
        <View key={l.id}>
          <Rule />
          <Tap onPress={() => add(l.id)}>
            <View style={[row, { paddingVertical: 15 }]}>
              <T title size={20} style={flex}>
                {l.name}
              </T>
              <T muted>{l.tracks.length} 首</T>
              <T tint={orange} size={23}>
                {target ? (l.tracks.includes(target) ? '✓' : '＋') : '→'}
              </T>
            </View>
          </Tap>
        </View>
      ))}
      <Field placeholder="新歌单名称" value={name} onChange={setName} />
      <Btn
        text="新建歌单"
        solid
        icon="plus"
        disabled={!name.trim() || all.some((l) => l.name === name.trim())}
        onPress={create}
      />
      {target && (
        <Btn
          text="加入播放队列"
          icon="list"
          onPress={() => {
            player.getState().enqueue(resolve(target))
            go('queue')
          }}
        />
      )}
    </>
  )
}
