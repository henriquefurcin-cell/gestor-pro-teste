const CACHE = 'gestor-pro-shell-v280-oficial-1:'+self.registration.scope;
const ASSETS = ['./icon-192.png','./icon-512.png','./manifest.webmanifest','./ia-voz-192.png'];
// Only static public app assets are cached. Never cache API, private records or recovery URLs.
const SHELL = new URL('./index.html',self.registration.scope).href;
self.addEventListener('install',event=>{event.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 const shell=await fetch(SHELL,{cache:'reload',credentials:'omit'});
 if(!shell.ok||!/^text\/html\b/i.test(shell.headers.get('content-type')||''))throw Error('Shell indisponível');
 await c.put(SHELL,shell);
 await Promise.allSettled(ASSETS.map(async p=>{const url=new URL(p,self.registration.scope).href;const r=await fetch(url,{cache:'reload',credentials:'omit'});if(r.ok)await c.put(url,r);}));
 await self.skipWaiting();
})())});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(((k.startsWith('gestor-pro-shell-v200-')||k.startsWith('gestor-pro-shell-v210-')||k.startsWith('gestor-pro-shell-v220-')||k.startsWith('gestor-pro-shell-v230-')||k.startsWith('gestor-pro-shell-v240-')||k.startsWith('gestor-pro-shell-v250-')||k.startsWith('gestor-pro-shell-v260-')||k.startsWith('gestor-pro-shell-v270-')||k.startsWith('gestor-pro-shell-v280-'))&&k.endsWith(self.registration.scope)&&k!==CACHE)||(k==='gestor-pro-shell-v176-stable-1'&&self.registration.scope==='https://henriquefurcin-cell.github.io/gestor-pro-teste/'))).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    const u=new URL(request.url),root=new URL('./',self.registration.scope);
    if(!u.search&&(u.href===root.href||u.href===SHELL)){
      event.respondWith(fetch(request,{cache:'no-store'}).catch(async()=>{const c=await caches.open(CACHE);return await c.match(SHELL)||Response.error();}));
    }
    return;
  }
  if(ASSETS.some(p=>new URL(p,self.registration.scope).href===request.url)){
    event.respondWith(caches.open(CACHE).then(c=>c.match(request)).then(cached=>cached||fetch(request)));
  }
});
function gpDate(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-')}
self.addEventListener('message',event=>{
  if(event.data?.type==='GP615_PING')event.ports[0]?.postMessage('gp615-push');
  if(event.data?.type==='GP133_PING')event.ports[0]?.postMessage('gp133-reminders');
  if(event.data?.type==='GP134_PING')event.ports[0]?.postMessage('gp134-priorities');
});
function priorityValid(p){return p&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.device||'')&&/^\d{4}-\d{2}-\d{2}$/.test(p.day||'')}
function reminderValid(p){return p&&p.type==='GP133_REMINDER'&&/^[0-9a-f-]{36}$/i.test(p.device||'')&&/^[A-Za-z0-9_-]{1,120}$/.test(p.id||'')&&Number.isSafeInteger(p.due)}
self.addEventListener('push',event=>{
  let p=null;try{p=event.data?.json()}catch{}
  if(p?.type==='GP134_PRIORITIES'){
    const valid=priorityValid(p);
    event.waitUntil(self.registration.showNotification('Gestor Pro · Minha oficina hoje',{
      body:'Você tem prioridades para conferir. Abra o aplicativo.',
      tag:valid?'gp134-'+p.device+'-'+p.day:'gp134-priorities',
      icon:new URL('./icon-192.png',self.registration.scope).href,
      silent:false,renotify:false,
      data:valid?{kind:'priorities',device:p.device,day:p.day}:{kind:'priorities'},
      actions:valid?[{action:'open',title:'Ver prioridades'}]:[]
    }));return;
  }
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
  if(data.kind==='priorities'){
    const valid=priorityValid(data);
    const q=valid?new URLSearchParams({'gp-prioridades':data.device,day:data.day}):null;
    const target=new URL('./'+(q?'#'+q.toString():''),self.registration.scope);
    event.waitUntil((async()=>{
      const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
      const client=list.find(c=>c.url.startsWith(self.registration.scope));
      if(client){try{await client.focus();if(valid)client.postMessage({type:'GP134_OPEN_PRIORITIES',device:data.device,day:data.day});return;}catch{}}
      await self.clients.openWindow(target.href);
    })());return;
  }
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
