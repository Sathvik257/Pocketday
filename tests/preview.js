import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await browser.newPage()
p.on('pageerror',err=>console.log(err))
p.on('console',m=>console.log(m.text().slice(0,200)))
await p.goto(pathToFileURL('Pocketday.html').href)
for(const [width,height] of [[1366,768],[390,844],[1280,960],[1024,820]]){
 await p.setViewportSize({width,height})
 await p.evaluate(()=>document.fonts.ready)
 await p.screenshot({path:'build/'+width+'.png',fullPage:true})
 console.log(width,await p.evaluate(()=>[document.body.scrollHeight,document.body.scrollWidth]))
}
}finally{await browser.close()}
