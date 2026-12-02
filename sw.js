const CACHE='xiaojinku-v1.4.3';const SHELL=['./','./index.html','./config.js','./app.js?v=1.4.3','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('xiaojinku-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request,{cache:"no-store"}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request).then(r=>r|| (e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});

const notificationIcons=new Set(["flower","bowl","toast","rice","dinner","coffee","cake","train","car","fuel","bag","shirt","basket","phone","house","bulb","tool","ticket","movie","game","heart","plane","hotel","medicine","cross","gift","money","star","envelope","refund","coin","transfer","book","pet","plant","music","sport","beauty","wallet","globe","milk","tea","burger","pizza","sushi","fruit","ice","bread","bus","bike","parking","shoes","handbag","watch","camera","glasses","bed","laundry","broom","wifi","umbrella","gym","book2","pencil","lipstick","perfume","scissors","cat","dog","suitcase","passport","bandage","tree","cake2","ring","umbrella2","cash","bank","piggy","briefcase"]);
self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{}}catch{}
 const title=typeof data.body==='string'&&data.body.trim()?data.body.trim():'另一半更新了你们的共享账本 ♡';
 const icon=notificationIcons.has(data.icon)?'notification-icons/'+data.icon+'.png':'icon-192.png';
 const scope=self.registration.scope;
 event.waitUntil((async()=>{
  let shown=false;
  try{
   await self.registration.showNotification(title,{icon:new URL(icon,scope).href,badge:new URL('icon-192.png',scope).href,tag:'xjk-'+(data.id||Date.now()),data:{url:scope}});
   shown=true;
  }catch(e){
   try{await self.registration.showNotification(title,{tag:'xjk-'+(data.id||Date.now()),data:{url:scope}});shown=true}catch{}
  }
  try{const diagnostic=await caches.open('xjk-push-diagnostic');await diagnostic.put(new URL('push-received',scope).href,new Response(JSON.stringify({at:Date.now(),shown}),{headers:{'Content-Type':'application/json'}}))}catch{}
 })());
});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async list=>{const client=list.find(c=>c.url.startsWith(self.registration.scope));if(client){await client.focus();return}await self.clients.openWindow(self.registration.scope)}))});
