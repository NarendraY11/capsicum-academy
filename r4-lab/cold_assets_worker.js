'use strict';
// Asset-only worker on a unique generated synthetic origin. Never caches API,
// capability, arbitrary navigation, legacy pages, or storage records.
const hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
const digest=async b=>hex(await crypto.subtle.digest('SHA-256',b));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(self.location.origin!==CONFIG.origin||self.location.hostname!=='127.0.0.1')throw Error('Generated origin required');
 const cache=await caches.open(CONFIG.cache);
 try{
  for(const [path,hash] of Object.entries(CONFIG.assets)){
   const url=CONFIG.origin+path,r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'});
   if(!r.ok||r.url!==url||await digest(await r.clone().arrayBuffer())!==hash)throw Error('Static asset mismatch: '+path);
   await cache.put(url,r);
  }
  if((await cache.keys()).length!==Object.keys(CONFIG.assets).length)throw Error('Incomplete static cache');
 }catch(e){await caches.delete(CONFIG.cache);throw e}
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==CONFIG.origin)return;
 const path=u.pathname==='/'?'/index.html':u.pathname;
 if(!Object.hasOwn(CONFIG.assets,path)|| (u.search&&r.mode!=='navigate'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CONFIG.cache),hit=await cache.match(CONFIG.origin+path);
  if(!hit||await digest(await hit.clone().arrayBuffer())!==CONFIG.assets[path])return new Response('Verified synthetic asset unavailable',{status:503});
  return hit;
 })());
});
