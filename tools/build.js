import {build} from 'esbuild'
import fs from 'node:fs'
import {Resvg} from '@resvg/resvg-js'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const read=path=>fs.readFileSync(path,'utf8')
const write=(path,bytes)=>fs.writeFileSync(path,bytes)
fs.mkdirSync('build',{recursive:true})
const js=(await build({entryPoints:['src/main.jsx'],bundle:true,write:false,minify:true,loader:{'.svg':'dataurl'},legalComments:'none'})).outputFiles[0].text
const font=fs.readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').toString('base64')
const licenses=['react','react-dom','scheduler','lucide-react','@fontsource-variable/inter'].map(x=>x+'\n'+read('node_modules/'+x+'/LICENSE')).join('\n\n')
const page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>Pocketday · Daily expenses</title><link rel="icon" href="data:image/svg+xml;base64,'+fs.readFileSync('src/logo.svg').toString('base64')+'"><style>@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,'+font+')}'+read('src/style.css')+'</style><body><div id="root"></div><script>'+js+'</script><!--\n'+licenses.replaceAll('--','—')+'\n--></body></html>'
write('Pocketday.html',page)
const sizes=[16,24,32,48,64,128,256]
const icons=sizes.map(width=>new Resvg(read('src/logo.svg'),{fitTo:{mode:'width',value:width}}).render().asPng())
const header=Buffer.alloc(6+16*sizes.length)
header[2]=1;header[4]=sizes.length
let offset=header.length
icons.forEach((icon,i)=>{const p=6+i*16;header[p]=header[p+1]=sizes[i]%256;header[p+4]=1;header[p+6]=32;header.writeUInt32LE(icon.length,p+8);header.writeUInt32LE(offset,p+12);offset+=icon.length})
write('build/logo.ico',Buffer.concat([header,...icons]))
if(!process.argv.includes('--web')){
 const w='build/webview/',lib=w+'lib/net462/', core='Microsoft.Web.WebView2.Core.dll', forms='Microsoft.Web.WebView2.WinForms.dll'
 if(!fs.existsSync(lib+core)){
  if(!fs.existsSync('build/webview.zip'))execFileSync('curl.exe',['-fsSL','https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg','-o','build/webview.zip'])
  const digest=createHash('sha256').update(fs.readFileSync('build/webview.zip')).digest('hex')
  if(digest!=='ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74')throw Error('Unexpected WebView2 SDK archive. Check build/webview.zip before rebuilding.')
  fs.mkdirSync(w,{recursive:true})
  execFileSync('tar.exe',['-xf','build/webview.zip','-C',w])
 }
 write('build/Notices.txt',licenses+'\n\nWebView2\n'+read(w+'LICENSE.txt')+'\n'+read(w+'NOTICE.txt'))
 execFileSync(process.env.WINDIR+'/Microsoft.NET/Framework64/v4.0.30319/csc.exe',['/nologo','/target:winexe','/platform:x64','/optimize+',process.argv.includes('--stage')?'/out:build/Pocketday.exe':'/out:Pocketday.exe','/win32icon:build/logo.ico','/r:'+lib+core,'/r:'+lib+forms,'/res:'+lib+core+','+core,'/res:'+lib+forms+','+forms,'/res:'+w+'runtimes/win-x64/native/WebView2Loader.dll,WebView2Loader.dll','/res:build/Notices.txt,Notices.txt','/res:Pocketday.html,index.html','src\\App.cs'],{stdio:'inherit'})
}


// Generate the standalone installable site separately from desktop files.
const folder='mobile/dist/'
fs.mkdirSync(folder,{recursive:true})
const markup='<meta name="application-name" content="Pocketday"><meta name="pocketday-shell" content="1"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Pocketday"><meta name="theme-color" content="#ffffff"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">'
const app=page.replace('<title>',markup+'<title>').replace("img-src data:;", "worker-src 'self'; manifest-src 'self'; connect-src 'self'; img-src 'self' data:;")
write(folder+'index.html',app)
const mobileIcons=[]
for(const width of [180,192,512]){
 const name=width===180?'apple-touch-icon.png':'icon-'+width+'.png'
 write(folder+name,new Resvg(read('src/logo.svg'),{background:'#7351ee',fitTo:{mode:'width',value:width}}).render().asPng())
 if(width!==180)mobileIcons.push({src:'/'+name,sizes:width+'x'+width,type:'image/png',purpose:'any'})
}
const safeLogo=read('src/logo.svg').replace('viewBox="0 0 64 64"','viewBox="-10 -10 84 84"')
write(folder+'maskable.png',new Resvg(safeLogo,{background:'#7351ee',fitTo:{mode:'width',value:512}}).render().asPng())
mobileIcons.push({src:'/maskable.png',sizes:'512x512',type:'image/png',purpose:'maskable'})
write(folder+'manifest.webmanifest',JSON.stringify({name:'Pocketday',short_name:'Pocketday',description:'Daily expenses, budgets and spending insights',id:'/',start_url:'/',scope:'/',display:'standalone',background_color:'#f7f7fc',theme_color:'#ffffff',icons:mobileIcons},null,2))
write(folder+'sw.js',read('src/sw.js').replace('__VERSION__',createHash('sha256').update(app).update(read('src/sw.js')).digest('hex').slice(0,12)))

// Only the hosted worker enables account requests. The plain HTML remains local.
const assets={}
for(const file of ['index.html','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','apple-touch-icon.png','maskable.png']){
 const type=({'index.html':'text/html; charset=utf-8','manifest.webmanifest':'application/manifest+json','sw.js':'text/javascript; charset=utf-8'})[file]||'image/png'
 const bytes=file==='index.html'?Buffer.from(app.replace('<title>','<meta name="pocketday-sync" content="1"><title>')):fs.readFileSync(folder+file)
 assets[file==='index.html'?'/':'/'+file]={type,body:bytes.toString('base64')}
}
await build({entryPoints:['server/worker.js'],bundle:true,format:'esm',outfile:'build/worker.js',define:{ASSETS:JSON.stringify(assets)},legalComments:'none'})
