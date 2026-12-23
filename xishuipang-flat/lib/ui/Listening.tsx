import React from 'react'
import { Modal, ScrollView, TextInput, Alert, Platform, Pressable, Text, View } from 'react-native'
import { router } from 'expo-router'
import { useAppStore, type ContentItem } from '../store'
import {collect, useLists, toggleList} from '../playback/lists'
import { itemFor } from '../scripture/catalog'
import { changeDownload, useDownloads } from '../scripture/storage'

export const ink='#0c2f42', ivory='#fff2df', mist='#afc8ce', orange='#ff7041'
export function Link({label,press,color=ivory,selected=false}:{label:string,press:()=>void,color?:string,selected?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={press}
    style={({pressed})=>({minHeight:42,alignItems:'center',justifyContent:'center',opacity:pressed?.65:1,
      borderBottomWidth:2,borderColor:selected?orange:'transparent'})}>
    <Text style={{fontWeight:selected?'700':'500',fontSize:15,color}}>{label}</Text>
  </Pressable>
}
export function AudioHeader({reader=false}:{reader?:boolean}) {
  const color=reader?ink:ivory
  return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:5}}>
    <Pressable accessibilityLabel="溪水旁首页" onPress={()=>router.navigate('/')} style={{paddingVertical:8}}>
      <Text style={{fontWeight:'700',fontSize:19,letterSpacing:2,color}}>溪水旁</Text>
    </Pressable>
    <View style={{flexDirection:'row',gap:24}}>
      {reader&&<Link label="聆听" color={color} press={()=>router.navigate('/listen')}/>}
      <Link label="队列" color={color} press={()=>router.push('/queue')}/>
    </View>
  </View>
}
export function AudioActions({track:t,light=false,compact=false}:{track:ContentItem,light?:boolean,compact?:boolean}) {
  const active=useAppStore(s=>s.queue[s.currentIdx]?.id===t.id && s.playing)
  const liked=useAppStore(s=>s.favAudioIds.has(t.id))
  const saved=useDownloads(s=>s.ids.includes(t.id))
  const busy=useDownloads(s=>!!s.pending[t.id])
  const color=light?ink:ivory
  function download(){
    if(busy)return
    if(!saved)return void changeDownload(t.id)
    const remove=()=>void changeDownload(t.id,true)
    if(Platform.OS==='web'){
      if(window.confirm('移除本机下载？喜欢和歌单会保留。'))remove()
    } else Alert.alert('移除本机下载？','喜欢和歌单会保留。',[{text:'取消',style:'cancel'},{text:'移除',style:'destructive',onPress:remove}])
  }
  return <View style={{flexDirection:'row',alignItems:'center',gap:compact?4:16,flexWrap:'wrap'}}>
    <Pressable accessibilityRole="button" accessibilityLabel={active?'暂停':'播放'} onPress={()=>{
      const s=useAppStore.getState()
      if(active)s.togglePlay()
      else s.playNow(t)
    }} style={{backgroundColor:compact?'transparent':orange,minHeight:42,minWidth:40,paddingHorizontal:compact?0:19,alignItems:'center',justifyContent:'center',borderRadius:24}}>
      <Text style={{color:compact?color:ink,fontSize:16,fontWeight:'700'}}>{active?compact?'Ⅱ':'Ⅱ  暂停':compact?'▶':'▶  播放'}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="加入喜欢或歌单" onPress={()=>collect(t)}
      style={{minHeight:42,minWidth:40,alignItems:'center',justifyContent:'center'}}>
      <Text style={{fontSize:compact?21:16,color:liked?orange:color}}>{liked?compact?'♥':'♥ 喜欢':compact?'⊕':'＋ 歌单'}</Text>
    </Pressable>
    {itemFor(t.id) && <Pressable accessibilityRole="button" disabled={busy}
      accessibilityLabel={saved?'移除本机下载':'下载到本机'} onPress={download}
      style={{minHeight:42,minWidth:40,alignItems:'center',justifyContent:'center'}}>
      <Text style={{color:saved?light?'#97401f':orange:color,fontSize:compact?20:15}}>{busy?'…':saved?compact?'✓':'✓ 已下载':compact?'↓':'↓ 下载'}</Text>
    </Pressable>}
  </View>
}
export function DownloadStatus({light=false}:{light?:boolean}){
  const message=useDownloads(s=>s.message)
  React.useEffect(()=>{
    if(!message)return
    const timer=setTimeout(()=>useDownloads.setState({message:''}),4200)
    return ()=>clearTimeout(timer)
  },[message])
  return message?<Text accessibilityLiveRegion="polite" style={{color:light?ink:ivory,paddingVertical:8}}>{message}</Text>:null
}

export function PlaylistSheet(){
  const target=useLists(s=>s.target)
  const lists=useLists(s=>s.all)
  const ready=useLists(s=>s.ready)
  const error=useLists(s=>s.error)
  const fav=useAppStore(s=>target&&s.favAudioIds.has(target.id))
  const [name,setName]=React.useState('')
  const close=()=>{setName('');useLists.setState({target:null})}
  if(!target)return null
  const value=name.trim()
  const fresh=ready&&!!value&&value!=='喜欢'&&!lists.some(l=>l.name===value)
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <View style={{flex:1,backgroundColor:'#0009',justifyContent:'center',padding:22}}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{maxHeight:'76%',alignSelf:'center',width:'100%',maxWidth:460,backgroundColor:ivory,borderRadius:20}} contentContainerStyle={{padding:24,gap:8}}>
        <Text style={{color:ink,fontSize:20,fontWeight:'700'}}>{target.title}</Text>
        <Link color={ink} label={(fav?'✓　':'＋　')+'喜欢'} press={()=>useAppStore.getState().toggleFavAudio(target)}/>
        {lists.map(l=><Link key={l.name} color={ink} label={(l.tracks.some(t=>t.id===target.id)?'✓　':'＋　')+l.name} press={()=>toggleList(l.name,target)}/>)}
        <TextInput value={name} onChangeText={setName} placeholder="新歌单名称" placeholderTextColor="#5e707a" maxLength={36}
          style={{padding:12,borderBottomWidth:1,borderColor:'#c9c3b7',color:ink,fontSize:16}}/>
        {fresh&&<Link label="新建并加入" color={ink} press={()=>{toggleList(value,target);setName('')}}/>}
        {!!error&&<Text style={{color:'#a2391c'}}>{error}</Text>}
        <Link label="完成" color={ink} press={close}/>
      </ScrollView>
    </View>
  </Modal>
}
