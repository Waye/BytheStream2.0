import { AppState } from 'react-native'
import { useAppStore as player } from '../lib/store'
import { connectPlayer, setOptions } from '../lib/playback/engine'
import { restore } from '../lib/scripture/storage'
import { change, prefs, usePrefs, useSession, session } from './personal/state'
import { resolve, mediaLength, type Item } from './data'

// A saved duration is useful for displaying progress, but cannot enable seeking
// until the actual player is attached to this item.
export function useDuration(track: Item) {
  const live = player((s) => s.audioDuration)
  const previous = usePrefs((s) => (s.current === track.id ? s.duration : 0))
  return live || previous || track.durationSeconds || mediaLength[track.id] || 0
}
export function restoreQueue() {
  const { queue, current, positions } = prefs()
  if (!player.getState().playing)
    player.setState({
      queue: queue.map(resolve),
      currentIdx: Math.max(0, queue.indexOf(current)),
      audioPosition: positions[current] || 0,
      audioDuration: 0,
    })
}
export function startPlayback() {
  void restore()
  const options = () => {
    const { rate, repeat, shuffle } = prefs()
    setOptions({ rate, repeat, shuffle, sleep: useSession.getState().sleep })
  }
  const save = () => {
    const s = player.getState(),
      id = s.queue[s.currentIdx]?.id
    if (id && s.audioDuration > 0) {
      const pos = s.audioPosition >= s.audioDuration - 1 ? 0 : Math.floor(s.audioPosition)
      if (prefs().positions[id] !== pos || prefs().duration !== s.audioDuration)
        change((p) => ({ positions: { ...p.positions, [id]: pos }, duration: s.audioDuration }))
    }
  }
  const persist = player.subscribe((s, p) => {
    const id = s.queue[s.currentIdx]?.id,
      previous = p.queue[p.currentIdx]?.id
    if (id !== previous || s.queue !== p.queue || s.playing !== p.playing) {
      const switched = id !== previous
      const started = id && s.playing && (switched || !p.playing)
      if (switched || s.queue !== p.queue || started) {
        change((d) => {
          const positions =
            previous && switched && p.audioDuration > 0
              ? {
                  ...d.positions,
                  [previous]: p.audioPosition >= p.audioDuration - 1 ? 0 : Math.floor(p.audioPosition),
                }
              : d.positions
          return {
            current: id || '',
            duration: id === d.current ? d.duration : 0,
            rate: id === d.current ? d.rate : 1,
            positions,
            queue: s.queue === p.queue ? d.queue : s.queue.map((t) => t.id),
            recent:
              started && d.recent[0] !== id
                ? [id, ...d.recent.filter((k) => k !== id)].slice(0, 100)
                : d.recent,
          }
        })
      }
      if (!s.playing && !switched) save()
    } else if (!s.playing && s.audioPosition !== p.audioPosition) save()
  })
  const a = usePrefs.subscribe((s, p) => {
    if (s.rate !== p.rate || s.shuffle !== p.shuffle || s.repeat !== p.repeat) options()
  })
  const b = useSession.subscribe((s, p) => {
    if (s.sleep !== p.sleep) options()
  })
  options()
  const stop = connectPlayer(
    (id) => prefs().positions[id] || 0,
    (rate) => {
      if (!player.getState().queue.length) restoreQueue()
      else if (rate) change({ rate })
    },
  )
  const timer = setInterval(() => {
    const deadline = useSession.getState().sleep
    if (deadline && deadline <= Date.now()) {
      player.setState({ playing: false })
      session({ sleep: 0 })
    }
    if (player.getState().playing) save()
  }, 4000)
  const active = AppState.addEventListener('change', save)
  return () => {
    save()
    persist()
    stop()
    a()
    b()
    clearInterval(timer)
    active.remove()
  }
}
