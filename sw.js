// Cache only the static shell; never cache fleet API responses, credentials,
// signed attachment links or per-user data.
const CACHE="samba-shell-1";
self.addEventListener("install",(event)=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",(event)=>event.waitUntil(self.clients.claim()));
// Push is delivered by the browser service, without an open application tab.
self.addEventListener("push",(event)=>{
 let message;try{message=event.data.json();}catch{return;}
 const href=message.href==="/settings"?"/settings":"/notifications";
 event.waitUntil(self.registration.showNotification(String(message.title||"Samba Fleet"),{
  body:String(message.body||""),tag:String(message.tag||"fleet-alert"),icon:"./fleet-icon.svg",
  badge:"./fleet-icon.svg",silent:false,vibrate:[200,100,200],data:{href},
 }));
});
self.addEventListener("notificationclick",(event)=>{
 event.notification.close();
 const base=new URL(self.registration.scope),relative=event.notification.data?.href==="/settings"?"settings":"notifications";
 const target=new URL(relative,base).href;
 event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(async(windows)=>{
  for(const client of windows)if(new URL(client.url).origin===base.origin&&client.url.startsWith(base.href)){
   await client.navigate(target);return client.focus();
  }
  return self.clients.openWindow(target);
 }));
});
self.addEventListener("install",(event)=>event.waitUntil(caches.open(CACHE).then((cache)=>cache.addAll(["./","./manifest.webmanifest","./fleet-icon.svg"]))));
self.addEventListener("activate",(event)=>event.waitUntil(caches.keys().then((keys)=>Promise.all(keys.filter((key)=>key.startsWith("samba-shell-")&&key!==CACHE).map((key)=>caches.delete(key))))));
self.addEventListener("fetch",(event)=>{
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin||url.pathname.includes("/api/")||event.request.method!=="GET")return;
  if(event.request.mode==="navigate")event.respondWith(fetch(event.request).catch(()=>caches.match("./")));
  else if(url.pathname.includes("/assets/"))event.respondWith(caches.open(CACHE).then(async(cache)=>{
    const stored=await cache.match(event.request);
    if(stored)return stored;
    const response=await fetch(event.request);
    if(response.ok)await cache.put(event.request,response.clone());
    return response;
  }));
});
