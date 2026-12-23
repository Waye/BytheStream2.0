import {Asset} from 'expo-asset'
import * as FS from 'expo-file-system'
import {Platform} from 'react-native'
import {books} from './assets'

export type Book = [string[][],string[][]]
let last: {id:number, data:Promise<Book>} | undefined
export function loadBook(id:number):Promise<Book>{
  if(last?.id===id)return last.data
  const data = readBook(id).catch(err=>{
    if(last?.id===id)last=undefined
    throw err
  })
  last={id,data}
  return data
}
async function readBook(id:number):Promise<Book>{
  const asset=Asset.fromModule(books[id-1])
  if(Platform.OS==='web'){
    const r=await fetch(asset.uri)
    if(!r.ok)throw Error('书卷暂时不可用')
    return r.json()
  }
  const {localUri}=await asset.downloadAsync()
  if(!localUri)throw Error('书卷暂时不可用')
  return JSON.parse(await FS.readAsStringAsync(localUri))
}
