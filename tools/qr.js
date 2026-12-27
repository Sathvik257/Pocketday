import QR from 'qrcode'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const url='https://pocketday-log-k7v4.harikaus98.chatgpt.site/'
await QR.toFile('Pocketday-QR.png',url,{width:246,margin:4,errorCorrectionLevel:'M',color:{dark:'#261943ff',light:'#ffffffff'}})
const {data,width,height}=PNG.sync.read(readFileSync('Pocketday-QR.png'))
const result=jsQR(new Uint8ClampedArray(data),width,height)
assert.equal(result.data,url)
console.log('Verified QR',result.data)

const {Resvg}=await import('@resvg/resvg-js')
const {writeFileSync}=await import('node:fs')
const code=readFileSync('Pocketday-QR.png').toString('base64')
const share='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="900" height="288" viewBox="0 0 900 288"><rect width="900" height="288" fill="#f1edff" rx="28"/><image x="21" y="21" width="246" height="246" xlink:href="data:image/png;base64,'+code+'"/><g font-family="Arial" fill="#261943"><text x="298" y="103" font-size="48" font-weight="bold">Pocketday</text><text x="298" y="148" font-size="24">Scan to open your expense tracker</text><text x="298" y="207" font-size="20" fill="#5836bf">'+url+'</text></g></svg>'
const png=new Resvg(share).render().asPng()
const rendered=PNG.sync.read(png)
assert.equal(jsQR(new Uint8ClampedArray(rendered.data),rendered.width,rendered.height).data,url)
writeFileSync('Pocketday-Share.png',png)
