import React from 'react'
import { useAppStore as player } from '../../lib/store'
import { Frame, T, Btn, go } from '../ui'
import { Track } from '../listen'
export default function Queue() {
  const queue = player((s) => s.queue)
  return (
    <Frame title="播放队列" tools={<Btn text="歌单" onPress={() => go('lists')} />}>
      {!queue.length && <T muted>队列为空</T>}
      {queue.map((t, i) => (
        <Track key={t.id} track={t} remove={() => player.getState().removeFromQueue(i)} />
      ))}
    </Frame>
  )
}
