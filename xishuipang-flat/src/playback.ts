import { AppState } from 'react-native'
import { useAppStore as player } from '../lib/store'
import { connectPlayer, setOptions } from '../lib/playback/engine'
import { restore } from '../lib/scripture/storage'
import { change, prefs, usePrefs, useSession, session } from './personal/state'
import { resolve } from './data'

export function restoreQueue() {
  const { queue, current, positions } = prefs()
  if (!player.getState().playing)
    player.setState({
      queue: queue.map(resolve),
      currentIdx: Math.max(0, queue.indexOf(current)),
      audioPosition: positions[current] || 0,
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
      if (prefs().positions[id] !== pos) change((p) => ({ positions: { ...p.positions, [id]: pos } }))
    }
  }
  const persist = player.subscribe((s, p) => {
    const id = s.queue[s.currentIdx]?.id,
      previous = p.queue[p.currentIdx]?.id
    if (id !== previous || s.queue !== p.queue || s.playing !== p.playing) {
      const positions = { ...prefs().positions }
      if (previous && previous !== id && p.audioDuration > 0)
        positions[previous] = p.audioPosition >= p.audioDuration - 1 ? 0 : Math.floor(p.audioPosition)
      change((d) => ({
        current: id || '',
        rate: id === d.current ? d.rate : 1,
        positions,
        queue: s.queue.map((t) => t.id),
        recent: id && s.playing ? [id, ...d.recent.filter((k) => k !== id)].slice(0, 100) : d.recent,
      }))
      if (!s.playing) save()
    }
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
    save()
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
