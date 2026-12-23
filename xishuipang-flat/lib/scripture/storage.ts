import { Platform } from 'react-native'
import { create } from 'zustand'
import * as FS from 'expo-file-system'
import * as browser from './offline'
import { extension, itemFor, remote } from './catalog'

const web = Platform.OS === 'web'
const root = FS.documentDirectory + 'stream-audio/'
const file = (id: string) => root + id + extension(id)
type Downloads = { ids: string[], pending: Record<string, boolean>, message: string }
export const useDownloads = create<Downloads>(() => ({ids: [], pending: {}, message: ''}))
let init: Promise<void> | undefined
export function restore() {
  if (!init) init = (async () => {
    if (!web) {
      if (!FS.documentDirectory) throw Error('没有可用的本地目录')
      if (!(await FS.getInfoAsync(root)).exists) await FS.makeDirectoryAsync(root, {intermediates:true})
    }
    const ids = web ? await browser.keys() : (await FS.readDirectoryAsync(root))
      .filter(f => /\.(mp3|m4a)$/.test(f)).map(f => f.slice(0,-4))
    useDownloads.setState({ ids: ids.filter(id => !!itemFor(id)) })
  })().catch(() => {
    init = undefined
    useDownloads.setState({message:'本机存储不可用，仍可在线播放'})
  })
  return init
}
// A partial file is never listed or handed to the player.
async function saveFile(id:string, url:string) {
  const temp = file(id) + '.part'
  try {
    await FS.deleteAsync(temp,{idempotent:true})
    const r = await FS.downloadAsync(url, temp)
    const info = await FS.getInfoAsync(temp)
    if (r.status !== 200 || !info.exists || info.size < 1024) throw Error('文件不完整')
    const header = await FS.readAsStringAsync(temp, {encoding:FS.EncodingType.Base64,position:0,length:12})
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    const bytes = new Uint8Array(12)
    for (let i=0; i<12; ++i) {
      const pos = Math.floor(i*8/6)
      bytes[i] = ((alphabet.indexOf(header[pos])<<6) | alphabet.indexOf(header[pos+1])) >> (4-(i*8)%6)
    }
    if (!browser.valid(bytes)) throw Error('无效的音频文件')
    await FS.moveAsync({from:temp,to:file(id)})
  } finally { await FS.deleteAsync(temp, {idempotent:true}).catch(()=>{}) }
}
export async function changeDownload(id:string, remove=false) {
  if (!itemFor(id)) return
  await restore()
  const {getState, setState} = useDownloads
  if (getState().pending[id] || getState().ids.includes(id)!==remove) return
  setState(s => ({pending:{...s.pending,[id]:true},message:''}))
  try {
    if (remove) {
      if (web) await browser.remove(id)
      else await FS.deleteAsync(file(id),{idempotent:true})
    } else {
      const url = await remote(id)
      if (web) await browser.download(id,url)
      else await saveFile(id,url)
    }
    setState(s=>({ids: remove ? s.ids.filter(k=>k!==id) : [id,...s.ids],
      message: remove ? '已移除本机下载，保留喜欢和歌单' : '已下载到本机'}))
  } catch {
    setState({message:remove ? '移除失败，请重试' : web ? '下载失败，请检查网络、浏览器空间或跨域限制' : '下载失败，请检查网络和剩余空间后重试'})
  } finally {
    setState(s=>{const pending={...s.pending};delete pending[id];return {pending}})
  }
}
export async function playbackURL(id:string): Promise<string> {
  await restore()
  if (useDownloads.getState().ids.includes(id)) {
    if (web) {
      const data = await browser.read(id)
      if (data) return URL.createObjectURL(data)
    } else if ((await FS.getInfoAsync(file(id))).exists) return file(id)
    useDownloads.setState(s=>({ids:s.ids.filter(k=>k!==id)}))
  }
  return remote(id)
}
