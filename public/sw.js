const FILES = [/* PRECACHE */];
const CACHE = 'puerto-app-v10-' + (FILES.find(f=>/index-.*\.js$/.test(f)) || 'dev');
const ROOT = self.registration.scope;
const assets = ['./','./turnos.html','./manifest.webmanifest','./navidad.webmanifest','./icons/icon.svg','./icons/navidad.svg',...FILES];
const isHome = url => url.startsWith(ROOT) &&
  [ROOT, ROOT+'index.html'].includes(url.split(/[?#]/)[0]);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(assets.map(path=>new Request(new URL(path,ROOT),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(n=>n.startsWith('puerto-app-')&&n!==CACHE).map(n=>caches.delete(n)));
  await self.clients.claim();
  // Replace legacy startup screens once, only in Puerto's main windows.
  if(names.some(name=>/^puerto-app-v[1-9]-/.test(name))){
    const windows=await self.clients.matchAll({type:'window'});
    // Navigation fetches wait for activation, so do not await them here.
    void Promise.allSettled(windows.filter(c=>isHome(c.url)).map(c=>c.navigate(c.url)));
  }
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(ROOT))return;
  if(req.mode==='navigate' && isHome(req.url)){
    event.respondWith((async()=>{
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),3500);
      try{
        const response=await fetch(req,{cache:'no-store',signal:controller.signal});
        if(response.ok){
          // Finish reading before clearing the timeout.
          await response.clone().arrayBuffer();
          return response;
        }
      }catch{
        // Use the HTML installed together with the offline assets.
      }finally{ clearTimeout(timeout); }
      return await (await caches.open(CACHE)).match(ROOT,{ignoreVary:true}) || Response.error();
    })());
  }else if(assets.some(f=>new URL(f,ROOT).href===req.url)){
    event.respondWith((async()=>await (await caches.open(CACHE)).match(req,{ignoreVary:true})||fetch(req))());
  }
});
self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('Puerto App',{
    body:'Hay novedades en el grupo. Tocá para abrir la app.',
    icon:new URL('icons/icon.svg',ROOT).href,tag:'puerto-group'
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=windows.find(c=>c.url.startsWith(ROOT));
    if(client){client.postMessage('refresh');return client.focus()}
    return self.clients.openWindow(ROOT);
  })());
});
