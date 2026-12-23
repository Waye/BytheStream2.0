// Static companion pages. No tracking, remote fonts, scripts or dependencies.
const fs=require('node:fs'),path=require('node:path')
const policy=require('./privacy.cjs')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const support=[
 {title:'收起播放器',body:'点播放条最右边的向下箭头，或在曲名上向下滑。音频会继续播放。轻点「聆听」的橙色图标即可展开。手机上点图标下方的「聆听」文字仍可进入节目列表。'},
 {title:'在路上听',body:'在聆听里找到主日信息或圣经，点下载图标，等待完成。进入「聆听 → 下载」查看或移除。下载失败时，先核对网络和可用空间，再重试。锁屏控制使用系统媒体面板。'},
 {title:'在地图上读经',body:'在圣经页顶部选择「时间线」或「地图」。先选时期和事件，点经文打开对应章节。地图可以双指缩放，点「看行程」重新居中。地图不需要定位。'},
 {title:'保存笔记',body:'选中经节后可新增感悟，同一节可以写多次。笔记保留在当前设备上。换机、卸载或清除数据前，请先导出。'},
 {title:'反馈问题',body:'请说明设备型号、系统版本、应用版本及复现步骤。如需附截图，请先遮住个人信息与笔记内容。'+policy.at(-1).body}
]
module.exports=dir=>{
 const operator=process.env.STREAM_OPERATOR
 const mail=process.env.STREAM_SUPPORT_EMAIL
 if(mail&&!/^[^\s<>"?&@]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(mail))throw Error('Invalid support email')
 for(const [key,title,parts] of [['privacy','隐私政策',policy],['support','使用帮助',support]]){
  const doc='<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
   '<meta name="referrer" content="no-referrer"><title>'+title+' · 溪水旁</title><style>'+
   '*{box-sizing:border-box}body{max-width:43rem;margin:auto;padding:clamp(20px,5vw,58px) 24px 6rem;color:#102f42;background:#faf0e1;font:1.04rem/1.85 system-ui,sans-serif;overflow-wrap:anywhere}header,footer,nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem}header a{font:700 1.5rem STKaiti,"Kaiti SC",KaiTi,serif;letter-spacing:2px;text-decoration:none}a{color:inherit;text-underline-offset:.32rem}h1,h2{font-family:"Songti SC",serif}h1{font-size:2.3rem;margin:3rem 0 1.3rem}h1:before{content:"";display:inline-block;border-radius:50%;background:#fa602f;width:.48em;height:.48em;margin-right:.32em;vertical-align:.14em}h2{font-size:1.23rem;margin:0}section,footer{padding:1.45rem 0;border-top:1px solid #12304433}p{margin:.6rem 0 0}footer{font-size:.94rem}</style>'+
   '<header><a href="./index.html">溪水旁</a><nav><a href="support.html">使用帮助</a><a href="privacy.html">隐私政策</a></nav></header>'+
   '<main><h1>'+title+'</h1>'+(operator?'<p>运营方　'+escape(operator)+'</p>':'')+
   parts.map(t=>'<section><h2>'+escape(t.title)+'</h2><p>'+escape(t.body)+'</p></section>').join('')+
   '</main><footer><a href="https://chinesegospelchurch.net/">多伦多华人福音堂 ↗</a>'+(mail?'<a href="mailto:'+escape(mail)+'">联系支持</a>':'')+'</footer></html>'
  fs.writeFileSync(path.join(dir,key+'.html'),doc)
 }
}
