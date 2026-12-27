const cacheName='pocketday-__VERSION__'
const files=['/','/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/maskable.png']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 for(const path of files){
  const response=await fetch(path,{cache:'reload',credentials:'same-origin'})
  if(!response.ok||response.redirected)throw Error('Unavailable app asset')
  if(path==='/'&&!(await response.clone().text()).includes('pocketday-shell'))throw Error('Unexpected page')
  await cache.put(path,response)
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('pocketday-')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url)
 if(request.method!=='GET'||url.origin!==location.origin||url.search||!files.includes(url.pathname))return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  try{
   const response=await fetch(request)
   if(response.status>=500)return await cache.match(url.pathname)||response
   return response
  }catch{return await cache.match(url.pathname)||Response.error()}
 })())
})
