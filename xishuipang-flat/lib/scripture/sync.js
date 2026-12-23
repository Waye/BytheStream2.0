// Shared by Expo and the offline browser reader. Keep two translations keyed by verse number.
const ScriptureSync = (() => {
  function pair(zh, en, book, chapter) {
    const rows=[]
    for (let i=0;i<Math.max(zh.length,en.length);i++) {
      let english=(en[i]||'').trim()
      // ASV combines the closing greeting in 3 John and moves the shore line to Rev 13.
      if (book===64 && chapter===1 && i===13) english=english.split(' Peace be unto thee.')[0]
      if (book===64 && chapter===1 && i===14) english=(en[13]||'').match(/Peace be unto thee\..*$/)?.[0]||''
      if (book===66 && chapter===12 && i===17) english='〔ASV 见启示录 13:1〕'
      rows.push({v:i+1,zh:(zh[i]||'').trim(),en:english})
    }
    return rows
  }
  function weight(s, lang) {
    if (!s || s.startsWith('〔')) return 0
    const units=lang==='en'?(s.match(/[a-z]+(?:['’-][a-z]+)*/ig)||[]).length: s.replace(/[^\u3400-\u9fff\da-z]/gi,'').length
    const pauses=(s.match(/[，、。；：？！,.;:?!]/g)||[]).length
    return Math.max(.4,units/(lang==='en'?2.65:4.1)+pauses*.21+.44)
  }
  // Normalized positions make a seek or a speed change independent of wall time.
  function cues(rows,lang) {
    let total=0
    const starts=[]
    for (const r of rows) {
      const time=weight(r[lang],lang)
      if (!time) continue
      starts.push({verse:r.v,start:total})
      total+=time+(starts.length===1?2.6:0)
    }
    return starts.map(p=>({verse:p.verse,start:p.start/total}))
  }
  function at(starts, seconds, duration) {
    if (!starts.length||!(duration>0)||!Number.isFinite(duration)||!Number.isFinite(seconds)) return 0
    let low=0, high=starts.length
    const p=Math.max(0,seconds/duration)
    while (low+1<high) {
      const mid=(low+high)>>1
      if (starts[mid].start<=p) low=mid
      else high=mid
    }
    return starts[low].verse
  }
  return {pair,cues,at}
})()
if (typeof module!=='undefined') module.exports=ScriptureSync
