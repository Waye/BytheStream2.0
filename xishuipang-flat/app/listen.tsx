import React, {useEffect,useMemo,useState} from 'react'
import {ScrollView,FlatList,View,Text,TextInput,Pressable,Image,useWindowDimensions} from 'react-native'
import {router} from 'expo-router'
import {useQuery} from '@apollo/client'
import {GET_LATEST_VOLUME,GET_AUDIO_EPISODES} from '../lib/graphql'
import {playList,restoreLists,useLists} from '../lib/playback/lists'
import {useAppStore,type ContentItem} from '../lib/store'
import {itemFor,sermons,parseChapter,chapter} from '../lib/scripture/catalog'
import {restore,useDownloads} from '../lib/scripture/storage'
import {AudioActions,AudioHeader,Link,DownloadStatus,ink,ivory,mist} from '../lib/ui/Listening'

const pictures = {
  pod:require('../modules/stream-playback/ios/Streampulpit.jpg'),
  bible:require('../modules/stream-playback/ios/Streamsheep.jpg'),
  journal:require('../modules/stream-playback/ios/Streamlyre.jpg')
}
function artwork(t:ContentItem){
  return t.id.startsWith('pod-')?pictures.pod:parseChapter(t.id)?pictures.bible:pictures.journal
}
const tabs = ['主日信息','期刊','圣经','歌单','已下载']
export default function Listen(){
  const [mode,setMode]=useState(0)
  const lists=useLists(s=>s.all)
  const [name,setName]=useState('喜欢')
  const {data:latest}=useQuery(GET_LATEST_VOLUME,{skip:mode!==1})
  const {data:recordings,loading}=useQuery(GET_AUDIO_EPISODES,{variables:{volume:latest?.latestVolume},skip:mode!==1||!latest?.latestVolume})
  const [query,setQuery]=useState('')
  const {width}=useWindowDimensions(), wide=width>=820
  const playing=useAppStore(s=>s.playing)
  const current=useAppStore(s=>s.queue[s.currentIdx])
  const likes=useAppStore(s=>s.favAudioItems)
  const queue=useAppStore(s=>s.queue)
  const ids=useDownloads(s=>s.ids)
  useEffect(()=>{restore();restoreLists()},[])
  const items=useMemo<ContentItem[]>(()=>{
    if(mode===4)return ids.map(itemFor).filter((t):t is ContentItem=>!!t)
    if(mode===3)return name==='喜欢'?likes:lists.find(l=>l.name===name)?.tracks||[]
    if(mode===2){
      const {b,c}=parseChapter(current?.id||'')||{b:19,c:23}
      return [chapter(b,c,'zh'),chapter(b,c,'en')]
    }
    if(mode===1){
      const added=queue.filter(t=>!itemFor(t.id))
      const latestItems:ContentItem[]=(recordings?.audioEpisodes||[]).map((a:ContentItem&{durationSeconds:number})=>({
        id:a.id,volume:a.volume,title:a.title||'第 '+a.volume+' 期',author:a.author||'编辑部',mins:Math.ceil(a.durationSeconds/60)
      }))
      return [...latestItems,...added.filter(t=>!latestItems.some(r=>r.id===t.id))]
    }
    return sermons.filter(t=>(t.title+t.author+t.date+t.ref).includes(query.trim()))
  },[mode,ids,likes,queue,current,query,name,lists,recordings])
  const focus=items.find(t=>t.id===current?.id)||items[0]
  const detail=(t:ContentItem)=>[t.author,'date' in t?t.date:null,'ref' in t?t.ref:null].filter(Boolean).join(' · ')
  const featured=focus?<View style={{gap:14,paddingVertical:18}}>
    <View style={{flexDirection:wide?'column':'row',gap:18,alignItems:wide?'stretch':'center'}}>
      <View style={{width:wide?'100%':'34%',aspectRatio:1,borderBottomLeftRadius:42,overflow:'hidden'}}>
        <Image source={artwork(focus)} resizeMode="cover" style={{width:'100%',height:'100%'}}/>
      </View>
      <View style={{flex:wide?undefined:1,gap:8}}>
        <Text style={{fontSize:13,color:mist,letterSpacing:1}}>{current?.id===focus.id?playing?'正在播放':'继续聆听':mode===0?'主日分享':tabs[mode]}</Text>
        <Text style={{fontSize:wide?27:21,fontWeight:'700',color:ivory,lineHeight:wide?38:30}}>{focus.title}</Text>
        <Text style={{color:mist,lineHeight:21}}>{detail(focus)}</Text>
      </View>
    </View>
    <AudioActions track={focus}/>
  </View>:null
  return <View style={{flex:1,backgroundColor:ink}}>
    <View style={{width:'100%',maxWidth:1120,paddingHorizontal:width<380?14:24,alignSelf:'center',flex:1}}>
      <AudioHeader/>
      <Text style={{fontWeight:'700',fontSize:30,letterSpacing:2,color:ivory,marginTop:12,marginBottom:8}}>聆听溪水旁</Text>
      <View style={{flexDirection:'row',justifyContent:'space-between',maxWidth:450,width:'100%'}}>
        {tabs.map((label,i)=><Link key={i} label={label} color={mode===i?ivory:mist} selected={mode===i} press={()=>setMode(i)}/>)}
      </View>
      {mode===3&&<View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:20}}>
          {['喜欢',...lists.map(l=>l.name)].map(n=><Link key={n} label={n} selected={n===name} press={()=>setName(n)}/>)}
        </ScrollView>
        {!!items.length&&<Link label="播放全部" press={()=>playList(items)}/>}
      </View>}
      <DownloadStatus/>
      <View style={{flex:1,flexDirection:wide?'row':'column',gap:wide?44:0}}>
        {wide && focus && <FlatList style={{flex:0.72}} data={[focus]} renderItem={()=>featured}/>}
        <FlatList key={mode+'-'+name} style={{flex:1}} initialNumToRender={9} windowSize={7}
          keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:36}}
          ListHeaderComponent={<View style={{paddingVertical:10}}>
            {!wide&&featured}
            {mode===0&&<TextInput value={query} onChangeText={setQuery} placeholder="搜索标题、讲员、日期或经文" placeholderTextColor={mist}
              style={{color:ivory,fontSize:16,minHeight:48,paddingHorizontal:4,borderBottomWidth:1,borderColor:'#466478'}}/>}
            {mode===2&&<Link label="选择书卷与章节  →" press={()=>router.navigate('/bible')}/>}
            {mode===1&&<Link label="浏览期刊，把朗读加入队列  →" press={()=>router.navigate('/volumes')}/>}
            {!focus&&<Text style={{color:mist,lineHeight:25,marginVertical:28}}>{['没有匹配的分享',loading?'正在加载期刊朗读…':'暂无本期录音，请在期刊中加入朗读','','点音频旁的 ＋ 加入喜欢或新建歌单','点主日分享或圣经章节旁的 ↓ 下载到本机'][mode]}</Text>}
          </View>}
          data={items.filter(t=>t!==focus)} keyExtractor={t=>t.id} renderItem={({item:t})=>
          <View style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:80,borderBottomWidth:1,borderColor:'#345367',paddingVertical:12}}>
            <Pressable style={{flex:1,gap:5}} onPress={()=>useAppStore.getState().playNow(t)}>
              <Text style={{fontSize:17,fontWeight:'600',lineHeight:25,color:ivory}}>{t.title}</Text>
              <Text style={{fontSize:13,color:mist,lineHeight:20}}>{detail(t)}</Text>
            </Pressable>
            <AudioActions track={t} compact/>
          </View>}/>
      </View>
    </View>
  </View>
}
