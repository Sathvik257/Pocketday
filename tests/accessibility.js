import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:390,height:844}})
try{
 await p.addInitScript({content:readFileSync('node_modules/axe-core/axe.min.js','utf8')})
 await p.goto(pathToFileURL('Pocketday.html').href)
 const scan=async name=>{
 const result=await p.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,5).map(n=>[n.target,n.failureSummary.slice(-170)])]))
 if(result.length)process.exitCode=1
 console.log(name,JSON.stringify(result))
 }
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 await scan('Overview')
 await p.locator('.amount input').fill('12,50')
 await scan('Validation')
 await p.locator('.amount input').fill('55.50')
 await click('Save expense')
 await click('History')
 await scan('History')
 await click('Insights')
 await scan('Insights')
 await click('Settings')
 await scan('Settings')
 await click('Budget and payday')
 await scan('Budget')
}finally{await browser.close()}
