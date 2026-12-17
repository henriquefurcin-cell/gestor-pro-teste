const CACHE = 'gestor-pro-shell-v133-1';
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
self.addEventListener('message',event=>{
  if(event.data?.type==='GP615_PING')event.ports[0]?.postMessage('gp615-push');
  if(event.data?.type==='GP133_PING')event.ports[0]?.postMessage('gp133-reminders');
});
function reminderValid(p){return p&&p.type==='GP133_REMINDER'&&/^[0-9a-f-]{36}$/i.test(p.device||'')&&/^[A-Za-z0-9_-]{1,120}$/.test(p.id||'')&&Number.isSafeInteger(p.due)}
self.addEventListener('push',event=>{
  let p=null;try{p=event.data?.json()}catch{}
  if(p?.type==='GP133_REMINDER'){
    const valid=reminderValid(p),icon=new URL('./icon-192.png',self.registration.scope).href;
    const body=valid&&typeof p.message==='string'&&p.message.trim()?p.message.slice(0,180):'Você tem um lembrete. Abra a agenda para conferir.';
    const options={body,icon,tag:valid?'gp133-'+p.device+'-'+p.id+'-'+p.due:'gp133-reminder',silent:false,vibrate:[250,120,250],renotify:false,data:valid?{kind:'reminder',device:p.device,id:p.id,due:p.due}:{kind:'reminder'},actions:valid?[{action:'open',title:'Abrir'},{action:'snooze',title:'Adiar 15 min'}]:[]};
    event.waitUntil(self.registration.showNotification('Gestor Pro · Lembrete',options));return;
  }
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
  const data=event.notification.data||{};
  if(data.kind==='reminder'){
    const action=event.action==='snooze'?'snooze':'open';
    const valid=reminderValid({...data,type:'GP133_REMINDER'});
    const q=valid?new URLSearchParams({'gp-lembrete':data.id,due:String(data.due),device:data.device,action}):null;
    const target=new URL('./'+(q?'#'+q.toString():''),self.registration.scope);
    event.waitUntil((async()=>{
      const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
      const client=list.find(c=>c.url.startsWith(self.registration.scope));
      if(client&&valid){try{await client.focus();client.postMessage({type:'GP133_OPEN_REMINDER',id:data.id,device:data.device,due:data.due,action});return;}catch{}}
      if(client&&!valid){try{await client.focus();return;}catch{}}
      await self.clients.openWindow(target.href);
    })());return;
  }
  const date=/^\d{4}-\d{2}-\d{2}$/.test(data.date||'')?data.date:gpDate();
  const target=new URL('./#gp-fechamento='+encodeURIComponent(date),self.registration.scope);
  event.waitUntil((async()=>{
    const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=list.find(c=>c.url.startsWith(self.registration.scope));
    if(client){await client.focus();client.postMessage({type:'GP615_REPORT',date});return;}
    await self.clients.openWindow(target.href);
  })());
});
