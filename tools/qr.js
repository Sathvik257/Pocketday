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
