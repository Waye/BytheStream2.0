const fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process');
const {load,src,pack}=require('./shared.cjs');
const js=[src,load('browser.js'),load('downloads.js'),load('follow.js'),load('interactions.js')].join('\n');
new vm.Script(js);
const chunks=[]
function storeResource(raw){
 const id='resource-'+chunks.length
 chunks.push('<script type="application/octet-stream" id="'+id+'">'+raw.replaceAll('<','\\u003c')+'</script>')
 return id
}
const compact={...pack,scripture:pack.scripture.map(v=>v.map(book=>storeResource(JSON.stringify(book))))}
for(const kind of ['images','audio'])compact[kind]=Object.fromEntries(Object.entries(pack[kind]).map(([key,{url,...entry}])=>[key,{...entry,chunk:storeResource(url)}]))
const doc=load('index.html').replace('__PACK__',()=>JSON.stringify(compact).replaceAll('<','\\u003c')).replace('<script>__CODE__</script>',()=>chunks.join('')+'<script>'+js+'</script>');
fs.writeFileSync('溪水旁-第五版.html',doc);
console.log('interactive HTML',Math.round(Buffer.byteLength(doc)/1024**2)+' MiB');
if(!process.argv.includes('--fast')){
 for(let p of ['proof.cjs','test.cjs','atlas-test.cjs','measure.cjs'])cp.execFileSync(process.execPath,['source/'+p],{stdio:'inherit'})
}
