import React, { useRef, useState } from 'react'
import { View } from 'react-native'
import Slider from '@react-native-community/slider'
import { useAppStore as player } from '../../lib/store'
import { seek } from '../../lib/playback/engine'
import { parseChapter } from '../../lib/scripture/catalog'
import { useDownloads } from '../../lib/scripture/storage'
import { usePrefs, change, session, useSession } from '../personal/state'
import { Artwork, collect, ListenButton, clock, Download } from '../listen'
import { T, Frame, Btn, row, wrap, flex, buzz, go, jump, orange, cream } from '../ui'
function Scrub() {
  const seconds = player((s) => s.audioPosition),
    total = player((s) => s.audioDuration)
  const [drag, setDrag] = useState<number | null>(null)
  const beat = useRef(0)
  return (
    <>
      <Slider
        accessibilityLabel="播放进度"
        style={{ height: 38, width: '100%' }}
        minimumTrackTintColor={orange}
        maximumTrackTintColor="#618190"
        thumbTintColor={cream}
        minimumValue={0}
        maximumValue={total || 1}
        disabled={!total}
        value={drag ?? seconds}
        onValueChange={(s) => {
          if (Math.abs(beat.current - s) > Math.max(1, total / 30)) {
            buzz(Math.abs(s - beat.current) > total / 10 ? 2 : 0)
            beat.current = s
          }
          setDrag(s)
        }}
        onSlidingComplete={(s) => {
          buzz()
          seek(s)
          setDrag(null)
        }}
      />
      <View style={row}>
        <T muted style={flex}>
          {clock(drag ?? seconds)}
        </T>
        <T muted>{clock(total)}</T>
      </View>
    </>
  )
}
export default function Player() {
  const track = player((s) => s.queue[s.currentIdx]),
    error = player((s) => s.audioError),
    loading = player((s) => s.audioLoading)
  const rate = usePrefs((s) => s.rate),
    repeat = usePrefs((s) => s.repeat),
    shuffle = usePrefs((s) => s.shuffle)
  const sleep = useSession((s) => s.sleep),
    message = useDownloads((s) => s.message)
  const bible = parseChapter(track?.id || '')
  const speeds = [0.75, 1, 1.25, 1.5, 1.75, 2]
  const next = speeds[(speeds.indexOf(rate) + 1) % speeds.length]
  return (
    <Frame title="正在播放" tools={<Btn icon="list" label="播放队列" onPress={() => go('queue')} />}>
      {track ? (
        <>
          <View style={{ width: '80%', maxWidth: 327, alignSelf: 'center' }}>
            <Artwork track={track} />
          </View>
          <T title size={26}>
            {track.title}
          </T>
          <View style={row}>
            <T style={flex} muted>
              {track.author}
            </T>
            <Download id={track.id} />
            <Btn icon="plus-circle" label="加入歌单" onPress={() => collect(track.id)} />
          </View>
          {loading || error || message ? <T muted>{error || (loading ? '正在加载音频…' : message)}</T> : null}
          <Scrub key={track.id} />
          <View style={[row, { justifyContent: 'space-between', gap: 0 }]}>
            <Btn
              icon="shuffle"
              label="随机播放"
              active={shuffle}
              onPress={() => change({ shuffle: !shuffle })}
            />
            <Btn icon="skip-back" label="上一首" level={2} onPress={() => player.getState().prev()} />
            <ListenButton track={track} solid />
            <Btn icon="skip-forward" label="下一首" level={2} onPress={() => player.getState().next()} />
            <Btn
              icon="repeat"
              text={repeat === 2 ? '1' : ''}
              label="循环模式"
              active={!!repeat}
              onPress={() => change({ repeat: (repeat + 1) % 3 })}
            />
          </View>
          <View style={[wrap, { justifyContent: 'space-between' }]}>
            <Btn
              text={rate + ' ×'}
              level={next >= 1.5 ? 2 : next <= 1 ? 0 : 1}
              onPress={() => change({ rate: next })}
            />
            <Btn
              icon="clock"
              text={sleep ? '取消定时' : '15 分钟后暂停'}
              active={!!sleep}
              onPress={() => session({ sleep: sleep ? 0 : Date.now() + 900000 })}
            />
          </View>
          {bible ? (
            <Btn
              text="跟读经文"
              icon="book-open"
              onPress={() => {
                change({ voice: bible.voice, follow: true })
                jump(bible.b, bible.c)
              }}
            />
          ) : track.volume > 0 ? (
            <Btn text="阅读原文" icon="book" onPress={() => go('article', { id: track.id })} />
          ) : null}
        </>
      ) : (
        <T>还没有播放内容</T>
      )}
    </Frame>
  )
}
