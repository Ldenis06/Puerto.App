const FILES = [/* PRECACHE */];
const CACHE = 'puerto-app-v9-' + (FILES.find(f=>/index-.*\.js$/.test(f)) || 'dev');
const ROOT = self.registration.scope;
const assets = ['./','./turnos.html','./manifest.webmanifest','./navidad.webmanifest','./icons/icon.svg','./icons/navidad.svg',...FILES];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(assets.map(path=>new Request(new URL(path,ROOT),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(n=>n.startsWith('puerto-app-')&&n!==CACHE).map(n=>caches.delete(n)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(ROOT))return;
  if(req.mode==='navigate' && new URL(req.url).pathname===new URL(ROOT).pathname){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      return await cache.match(ROOT)||fetch(req);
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
