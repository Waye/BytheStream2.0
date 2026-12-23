import AsyncStorage from '@react-native-async-storage/async-storage'
import {create} from 'zustand'
import {useAppStore,type ContentItem} from '../store'

type List={name:string,tracks:ContentItem[]}
type Lists={all:List[],target:ContentItem|null,ready:boolean,error:string}
export const useLists=create<Lists>(()=>({all:[],target:null,ready:false,error:''}))
const key='stream.personal.playlists.v1'
let start:Promise<void>|undefined
let writing=Promise.resolve()
export function restoreLists(){
  if(!start)start=AsyncStorage.getItem(key).then(raw=>{
    const all=raw?JSON.parse(raw):[]
    if(!Array.isArray(all)||!all.every(l=>typeof l.name==='string'&&Array.isArray(l.tracks)))throw Error()
    useLists.setState({all,ready:true})
  }).catch(()=>useLists.setState({error:'歌单读取失败，保留本地原件'}))
  return start
}
export function collect(track:ContentItem){
  const app=useAppStore.getState()
  if(!app.favAudioIds.has(track.id))void app.toggleFavAudio(track)
  void restoreLists()
  useLists.setState({target:track})
}
export function toggleList(name:string,track:ContentItem){
  name=name.trim()
  const {all,ready}=useLists.getState()
  if(!ready||!name||name==='喜欢')return
  const next=all.some(l=>l.name===name)?all.map(l=>l.name!==name?l:{
    name,tracks:l.tracks.some(t=>t.id===track.id)?l.tracks.filter(t=>t.id!==track.id):[...l.tracks,track]
  }):[...all,{name,tracks:[track]}]
  useLists.setState({all:next,error:''})
  writing=writing.then(()=>AsyncStorage.setItem(key,JSON.stringify(next))).catch(()=>{
    useLists.setState({error:'歌单保存失败，本次仅在内存中保留'})
  })
}
export function playList(queue:ContentItem[]){
  if(!queue.length)return
  const state=useAppStore.getState()
  useAppStore.setState({queue:[...queue],currentIdx:0,playing:true})
  if(state.queue[state.currentIdx]?.id===queue[0].id)require('./engine').seek(0)
}
