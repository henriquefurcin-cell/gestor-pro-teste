const CACHE = 'gestor-pro-shell-v615-1';
const ASSETS = ['./icon-192.png','./icon-512.png','./manifest.webmanifest'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('gestor-pro-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).catch(()=>caches.match('./index.html')));
    return;
  }
  if(ASSETS.some(p=>new URL(p,self.registration.scope).href===request.url)){
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
  }
});
function gpDate(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-')}
self.addEventListener('message',event=>{if(event.data?.type==='GP615_PING')event.ports[0]?.postMessage('gp615-push')});
self.addEventListener('push',event=>{
  const date=gpDate();
  event.waitUntil(self.registration.showNotification('Gestor Pro',{
    body:'Confira o fechamento diário da Ponto Solda.',
    tag:'fechamento-diario-'+date,
    icon:new URL('./icon-192.png',self.registration.scope).href,
    data:{date}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const date=/^\d{4}-\d{2}-\d{2}$/.test(event.notification.data?.date||'')?event.notification.data.date:gpDate();
  const target=new URL('./#gp-fechamento='+encodeURIComponent(date),self.registration.scope);
  event.waitUntil((async()=>{
    const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=list.find(c=>c.url.startsWith(self.registration.scope));
    if(client){await client.focus();client.postMessage({type:'GP615_REPORT',date});return;}
    await self.clients.openWindow(target.href);
  })());
});
