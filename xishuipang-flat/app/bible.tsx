import React,{useEffect,useMemo,useRef,useState} from 'react'
import {FlatList,Modal,Pressable,Text,View,ScrollView,useWindowDimensions} from 'react-native'
import {useLocalSearchParams} from 'expo-router'
import {useAppStore} from '../lib/store'
import {chapter,books,chapters,parseChapter} from '../lib/scripture/catalog'
import {pair,cues,at,type Voice,type Pair} from '../lib/scripture/sync'
import {loadBook,type Book} from '../lib/scripture/text'
import {restore} from '../lib/scripture/storage'
import {AudioHeader,AudioActions,DownloadStatus,Link,ink,orange} from '../lib/ui/Listening'

const paper='#faf0e1',muted='#466071'
export default function Bible(){
  const params=useLocalSearchParams<{b:string,c:string,voice:string}>()
  const [b,setB]=useState(19), [c,setC]=useState(23)
  const [voice,setVoice]=useState<Voice>('zh')
  const [pendingBook,pickBook]=useState(b)
  const [mode,setMode]=useState(1),[choose,setChoose]=useState(0),[hold,setHold]=useState(false)
  const list=useRef<FlatList<Pair>>(null)
  const retry=useRef<ReturnType<typeof setTimeout>>()
  const width=useWindowDimensions().width
  const [book,setBook]=useState<{id:number,data:Book}>()
  const [error,setError]=useState(false),[attempt,retryBook]=useState(0)
  useEffect(()=>{
    let active=true
    setError(false)
    loadBook(b).then(data=>{if(active)setBook({id:b,data})}).catch(()=>{if(active)setError(true)})
    return ()=>{active=false}
  },[b,attempt])
  const rows=useMemo(()=>book?.id===b?pair(book.data[0][c-1],book.data[1][c-1],b,c):[],[book,b,c])
  const times=useMemo(()=>cues(rows,voice),[rows,voice])
  const t=chapter(b,c,voice)
  const verse=useAppStore(s=>s.queue[s.currentIdx]?.id===t.id ? at(times,s.audioPosition,s.audioDuration) : 0)
  useEffect(()=>{restore()},[])
  useEffect(()=>{
    const track=parseChapter((params.voice==='en'?'web-':'b-')+params.b+'-'+params.c)
    if(track){setB(track.b);setC(track.c);setVoice(track.voice)}
  },[params.b,params.c,params.voice])
  useEffect(()=>{setHold(false);list.current?.scrollToOffset({offset:0,animated:false})},[b,c])
  useEffect(()=>{
    if(verse && !hold)list.current?.scrollToIndex({index:verse-1,viewPosition:0.33,animated:true})
    return ()=>clearTimeout(retry.current)
  },[verse,hold,b,c,mode,width])
  return <View style={{flex:1,backgroundColor:paper}}>
    <View style={{alignSelf:'center',width:'100%',maxWidth:840,paddingHorizontal:width<390?14:24,flex:1}}>
      <AudioHeader reader/>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
        <Pressable onPress={()=>{pickBook(b);setChoose(1)}} style={{paddingVertical:6}} accessibilityLabel="选择书卷和章节">
          <Text style={{fontSize:24,fontWeight:'700',color:ink}}>{t.title} ﹀</Text>
        </Pressable>
        <View style={{flexDirection:'row',gap:18}}>
          <Link label="国语" color={ink} selected={voice==='zh'} press={()=>setVoice('zh')}/>
          <Link label="English" color={ink} selected={voice==='en'} press={()=>setVoice('en')}/>
        </View>
      </View>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8,marginVertical:8}}>
        <AudioActions track={t} light/>
        <Text style={{color:muted,fontSize:13}}>{t.author}{verse?' · 估算跟读':''}</Text>
      </View>
      <DownloadStatus light/>
      <View style={{flexDirection:'row',gap:24,marginBottom:6,alignItems:'center'}}>
        {['和合本','中英对照','ASV'].map((label,i)=><Link key={label} label={label} selected={mode===i} color={ink} press={()=>setMode(i)}/>)}
      </View>
      {error?<Link color={ink} label="本卷加载失败，点此重试" press={()=>retryBook(n=>n+1)}/>:!rows.length&&<Text style={{color:muted}}>正在打开书卷…</Text>}
      <FlatList ref={list} data={rows} extraData={[verse,mode]} keyExtractor={r=>String(r.v)}
        initialNumToRender={10} windowSize={7} onScrollBeginDrag={()=>setHold(true)}
        onScrollToIndexFailed={({index,averageItemLength})=>{
          list.current?.scrollToOffset({offset:averageItemLength*index,animated:false})
          clearTimeout(retry.current)
          retry.current=setTimeout(()=>{if(!hold)list.current?.scrollToIndex({index,viewPosition:0.33,animated:false})},180)
        }}
        contentContainerStyle={{paddingBottom:84}}
        ListFooterComponent={<View style={{flexDirection:'row',justifyContent:'space-between',marginTop:26}}>
          {c>1&&<Link label="← 上一章" color={ink} press={()=>setC(c-1)}/>}
          {c<chapters(b)&&<Link label="下一章 →" color={ink} press={()=>setC(c+1)}/>}
        </View>}
        renderItem={({item})=><View style={{flexDirection:'row',paddingVertical:12,paddingHorizontal:7,
          backgroundColor:item.v===verse?'#f9d7b3':'transparent',borderLeftWidth:3,borderLeftColor:item.v===verse?orange:'transparent'}}>
          <Text style={{width:32,fontSize:14,lineHeight:30,color:muted}}>{item.v}</Text>
          <View style={{flex:1,gap:6}}>
            {mode!==2&&<Text style={{fontSize:19,lineHeight:33,color:ink}}>{item.zh}</Text>}
            {mode!==0&&<Text style={{fontSize:18,lineHeight:28,color:mode===1?muted:ink}}>{item.en}</Text>}
          </View>
        </View>}/>
      {!!verse&&hold&&<Pressable onPress={()=>setHold(false)} style={{position:'absolute',bottom:15,alignSelf:'center',borderRadius:24,padding:14,backgroundColor:ink}}>
        <Text style={{color:paper}}>回到第 {verse} 节</Text>
      </Pressable>}
    </View>
    <Modal visible={!!choose} onRequestClose={()=>setChoose(0)} animationType="slide" presentationStyle="pageSheet">
      <View style={{flex:1,padding:23,backgroundColor:paper}}>
        <View style={{flexDirection:'row',justifyContent:'space-between'}}>
          <Link color={ink} label={choose===1?'选择书卷':'← '+books[pendingBook-1]} press={()=>setChoose(1)}/>
          <Link color={ink} label="关闭" press={()=>setChoose(0)}/>
        </View>
        <ScrollView key={choose} contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',gap:18,paddingVertical:24}}>
          {(choose===1?books:Array.from({length:chapters(pendingBook)},(_,i)=>String(i+1))).map((name,i)=>
            <Link label={name} color={ink} key={i} press={()=>{
              if(choose===1){pickBook(i+1);setChoose(2)}
              else{setB(pendingBook);setC(i+1);setChoose(0)}
            }}/>)}
        </ScrollView>
      </View>
    </Modal>
  </View>
}
