// Reproducible store exports from the supplied 1080 x 1080 artwork.
// Keep the original glyphs. Only the OS applies the final corner mask.
const fs=require('node:fs'),cp=require('node:child_process')
process.chdir(__dirname)
const ff=(args,input)=>cp.execFileSync('ffmpeg',['-v','error','-y',...args],{input,maxBuffer:6e6})
const n=1080,src=ff(['-i','icon.jpg','-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])
if(src.length!==n*n*3)throw Error('Expected original 1080px icon.jpg')
const navy=src.subarray(3*(n*90+540),3*(n*90+541)),hex='#'+navy.toString('hex')
const alpha=Buffer.alloc(n*n*4)
let radius=0
for(let i=0;i<n*n;i++){
 const x=i%n,y=Math.floor(i/n)
 // These outer strips contain only background and the baked-in black corners.
 if(x<93||x>994||y<254||y>864)navy.copy(src,i*3)
 const a=Math.max(0,Math.min(255,Math.round((src[3*i+1]-navy[1])*255/(255-navy[1]))))
 alpha.writeUInt32BE(0xffffff00+a,i*4)
 if(a>90)radius=Math.max(radius,Math.hypot(x-540,y-540))
}
function png(file,size,foreground=false){
 const fmt=foreground?'rgba':'rgb24'
 ff(['-f','rawvideo','-pixel_format',fmt,'-video_size','1080x1080','-i','pipe:0','-vf','scale='+size+':'+size+':flags=lanczos'+(foreground?',pad=432:432:(ow-iw)/2:(oh-ih)/2:color=black@0':''),
 '-frames:v','1','-pix_fmt',fmt,file],foreground?alpha:src)
}
const res='../android/res/'
if(radius*276/n>132)throw Error('Glyphs exceed adaptive icon safe circle')
png('../ios/Assets.xcassets/AppIcon.appiconset/Stream.png',1024)
png('play-icon.png',512)
png(res+'drawable-nodpi/stream_wordmark.png',276,true)
fs.writeFileSync(res+'values/colors.xml','<resources><color name="stream_paper">'+hex+'</color></resources>\n')
console.log('Adaptive icon ink radius',Math.ceil(radius*276/n),'/ 132 px',hex)
