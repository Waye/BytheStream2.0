import { AppState, Platform } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import { Audio } from 'expo-av'
import { useAppStore as store, type ContentItem } from '../store'
import { apolloClient, GET_AUDIO_EPISODE } from '../graphql'
import { itemFor } from '../scripture/catalog'
import { playbackURL, useDownloads } from '../scripture/storage'

interface Session {
  send(action:string, data:string): Promise<void>
  state(): Promise<string>
  session(): Promise<string>
}
type Status = {token:string,id:string,playing:boolean,loading:boolean,error:string,position:number,duration:number}
const native = Platform.OS === 'web' ? null : requireOptionalNativeModule<Session>('StreamPlayback')
const webMedia = () => Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.mediaSession : undefined
const get = store.getState
const current = () => get().queue[get().currentIdx]
let sound: Audio.Sound | undefined
let objectURL = ''
let generation = 0, queueRevision = 0, mirror = false, token = '', loaded = '', reading = false
let requested = 0
const resolved = new Map<string, string>()
function reflect(values:Partial<ReturnType<typeof get>>) {
  mirror = true
  try { store.setState(values) } finally { mirror = false }
}
function failure(message = '暂时无法播放，请检查网络或下载后重试') {
  loaded = ''
  reflect({playing:false,audioLoading:false,audioError:message})
}
async function source(t:ContentItem) {
  if (itemFor(t.id)) return playbackURL(t.id)
  const id = t.id.includes(':') ? t.id : t.volume + ':' + t.id
  const {data} = await apolloClient.query({query:GET_AUDIO_EPISODE,variables:{id},fetchPolicy:'cache-first'})
  const url: string | undefined = data?.audioEpisode?.streamUrl
  if (!url) throw Error('暂无音频')
  return url
}
function entry(t:ContentItem,url:string) {
  const art = t.id.startsWith('pod-') ? 'pulpit' : itemFor(t.id) ? 'sheep' : 'lyre'
  return {id:t.id,title:t.title,author:t.author || '溪水旁',art,url}
}
// Prepare URIs, never audio bytes. Native players own the resulting queue even when JS sleeps.
async function updateQueue() {
  if (!native || !loaded || current()?.id !== loaded) return
  const revision = ++queueRevision, key = token
  const {queue,currentIdx:index} = get()
  const items = queue.map(t=>entry(t,resolved.get(t.id)||''))
  const order = queue.map((_,i)=>i).sort((a,b)=>Math.abs(a-index)-Math.abs(b-index))
  async function flush() {
    if (key===token && revision===queueRevision)
      await native?.send('queue', JSON.stringify({token:key,items,index}))
  }
  for (let i=0; i<order.length; i+=3) {
    if (key!==token || revision!==queueRevision) return
    await Promise.all(order.slice(i,i+3).map(async j=>{
      if (items[j].url) return
      try {
        const url = await source(queue[j])
        if (key===token && revision===queueRevision) {
          items[j].url=url
          resolved.set(queue[j].id,url)
        }
      } catch { /* Preserve boundaries of unavailable tracks. */ }
    }))
    if (i===0 || (i+3)%30===0 || i+3>=order.length) await flush()
  }
}
function mediaControls(t:ContentItem) {
  const m = webMedia()
  if (!m) return
  try {
    const {Asset}=require('expo-asset')
    const art=entry(t,'').art
    const src=Asset.fromModule(art==='sheep'?require('../../modules/stream-playback/ios/Streamsheep.jpg'):
      art==='pulpit'?require('../../modules/stream-playback/ios/Streampulpit.jpg'):require('../../modules/stream-playback/ios/Streamlyre.jpg')).uri
    if (typeof MediaMetadata !== 'undefined') m.metadata = new MediaMetadata({
      title:t.title,artist:t.author,album:'溪水旁',artwork:[{src,type:'image/jpeg'}]
    })
  } catch { /* Metadata is optional on the web. */ }
  const handlers: Partial<Record<MediaSessionAction,MediaSessionActionHandler>> = {
    play:()=>store.setState({playing:true}), pause:()=>store.setState({playing:false}),
    nexttrack:()=>get().next(), previoustrack:()=>get().prev(),
    seekto:e=>{if (e.seekTime!==undefined) seek(e.seekTime)}
  }
  for (const [action,fn] of Object.entries(handlers)) {
    try { m.setActionHandler(action as MediaSessionAction, fn) } catch {}
  }
}
function unloadFallback() {
  const s = sound
  sound = undefined
  s?.unloadAsync().catch(()=>{})
  if (objectURL) URL.revokeObjectURL(objectURL)
  objectURL = ''
}
async function load(t:ContentItem) {
  const previous = loaded
  const seq = ++generation
  token = Date.now() + '-' + seq
  loaded = ''
  unloadFallback()
  reflect({audioPosition:0,audioDuration:0,audioLoading:true,audioError:null})
  try {
    if (native && previous) await native.send('pause','')
    if (seq!==generation) return
    const uri = await source(t)
    if (seq!==generation || !get().playing) {
      if (uri.startsWith('blob:')) URL.revokeObjectURL(uri)
      return
    }
    if (native) {
      requested = Date.now()
      await native.send('load',JSON.stringify({token,index:0,items:[entry(t,uri)]}))
      if (seq!==generation) return
      loaded = t.id
      resolved.set(t.id,uri)
      updateQueue().catch(()=>{})
    } else {
      if (uri.startsWith('blob:')) objectURL = uri
      if (Platform.OS !== 'web') await Audio.setAudioModeAsync({playsInSilentModeIOS:true,staysActiveInBackground:true,shouldDuckAndroid:false})
      const result = await Audio.Sound.createAsync({uri},{shouldPlay:false,progressUpdateIntervalMillis:300}, s=>{
        if (seq!==generation) return
        if (!s.isLoaded) { if(s.error) failure(); return }
        const seconds = s.positionMillis/1000, total = (s.durationMillis||0)/1000
        get().setAudioStatus(seconds,total)
        const m = webMedia()
        if (m && total>0 && isFinite(total)) try {
          m.playbackState = s.isPlaying ? 'playing' : 'paused'
          m.setPositionState({duration:total,position:Math.min(seconds,total),playbackRate:1})
        } catch {}
        if (s.didJustFinish) {
          if (get().currentIdx+1<get().queue.length) get().next()
          else { reflect({playing:false}); seek(0) }
        }
      })
      if (seq!==generation) { await result.sound.unloadAsync();return }
      sound = result.sound
      loaded = t.id
      mediaControls(t)
      reflect({audioLoading:false})
      if (get().playing) await sound.playAsync()
    }
  } catch { if (seq===generation) failure() }
}
export function seek(seconds:number) {
  if (!Number.isFinite(seconds)) return
  const s = Math.max(0,seconds)
  if (native) native.send('seek',String(s)).catch(()=>{})
  else sound?.setPositionAsync(s*1000).catch(()=>{})
}
async function refresh() {
  if (!native || reading || AppState.currentState!=='active' || !loaded) return
  reading = true
  const seq = generation
  try {
    const raw = await native.state()
    if (seq!==generation || !loaded) return
    const s: Status | undefined = raw ? JSON.parse(raw) : undefined
    if (!s || s.token!==token) {
      if (Date.now()-requested>6000) {
        if (!get().playing) loaded=''
        else failure('播放已停止，点播放重新载入')
      }
      return
    }
    const idx = get().queue.findIndex(t=>t.id===s.id)
    if (idx<0) return
    loaded = s.error ? '' : s.id
    if (!s.playing && !get().playing && get().audioPosition===s.position && !get().audioLoading && !s.error && current()?.id===s.id) return
    reflect({currentIdx:idx,playing:s.playing,audioPosition:s.position,audioDuration:s.duration,
      audioLoading:s.loading,audioError:s.error||null})
  } catch { /* A subsequent foreground snapshot reconciles state. */ }
  finally { reading=false }
}
// Notification taps may create a new React activity while the Android service is still playing.
async function attachSession() {
  if (!native || current()) return
  const seq=generation
  const raw=await native.session()
  if (!raw || seq!==generation || current()) return
  const s:Status & {items:ReturnType<typeof entry>[]} = JSON.parse(raw)
  const queue=s.items.map(t=>itemFor(t.id) || {id:t.id,title:t.title,author:t.author,volume:Number(t.id.split(':')[0])||0,mins:0})
  const currentIdx=queue.findIndex(t=>t.id===s.id)
  if (currentIdx<0) return
  token=s.token
  loaded=s.error?'':s.id
  for(const item of s.items)if(item.url)resolved.set(item.id,item.url)
  reflect({queue,currentIdx,playing:s.playing,audioLoading:s.loading,audioPosition:s.position,
    audioDuration:s.duration,audioError:s.error||null})
}
export function connectPlayer() {
  attachSession().catch(()=>{})
  const unsub = store.subscribe((s,p)=>{
    if (mirror) return
    const t = s.queue[s.currentIdx], prev = p.queue[p.currentIdx]
    if (!t) {
      if (prev) {
        resolved.clear()
        ++generation; loaded=''; token=''
        unloadFallback()
        native?.send('stop','').catch(()=>{})
        reflect({playing:false,audioLoading:false,audioError:null,audioPosition:0,audioDuration:0})
      }
      return
    }
    if (t.id!==prev?.id || s.playing!==p.playing) {
      if (s.playing && loaded!==t.id) { load(t);return }
      if (!loaded || t.id!==loaded) {
        ++generation; loaded=''
        unloadFallback()
        native?.send('stop','').catch(()=>{})
        reflect({audioLoading:false,audioPosition:0,audioDuration:0})
        return
      }
      if (native) {
        ++generation
        const seq=generation
        requested=Date.now()
        native.send(s.playing?'play':'pause','').catch(()=>{if(seq===generation)failure()})
        if(s.queue!==p.queue)updateQueue().catch(()=>{})
      } else (s.playing?sound?.playAsync():sound?.pauseAsync())?.catch(()=>failure())
    } else if (s.queue!==p.queue) updateQueue().catch(()=>{})
  })
  const downloads = useDownloads.subscribe((s,p)=>{if(s.ids!==p.ids){
    for(const id of [...s.ids,...p.ids]) if(s.ids.includes(id)!==p.ids.includes(id))resolved.delete(id)
    updateQueue().catch(()=>{})
  }})
  const timer = native ? setInterval(refresh,400) : undefined
  const sub = AppState.addEventListener('change', state=>{if(state==='active')refresh()})
  return () => {unsub();downloads();sub.remove();if(timer)clearInterval(timer);unloadFallback()}
}
