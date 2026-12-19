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
// An open tab of this site is never navigated: it may hold work that lives only in the page, such as a typed form with
// no unload warning. A tab already showing the destination is focused; otherwise the destination opens in a new window
// (review 14 item 79).
self.addEventListener("notificationclick",(event)=>{
 event.notification.close();
 const base=new URL(self.registration.scope),relative=event.notification.data?.href==="/settings"?"settings":"notifications";
 const target=new URL(relative,base),path=(url)=>url.pathname.replace(/\/+$/,"");
 event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then((windows)=>{
  for(const client of windows){
   const url=new URL(client.url);
   if(url.origin===target.origin&&path(url)===path(target))return client.focus();
  }
  return self.clients.openWindow(target.href);
 }));
});
// The cache is optional everywhere: a full or unavailable browser storage (QuotaExceededError) never fails the
// installation, the activation or a fetch; a successful download is returned even when opening, writing or pruning
// the cache fails (review 13 item 59).
self.addEventListener("install",(event)=>event.waitUntil(caches.open(CACHE).then((cache)=>cache.addAll(["./","./manifest.webmanifest","./fleet-icon.svg"])).catch(()=>undefined)));
self.addEventListener("activate",(event)=>event.waitUntil(caches.keys().then((keys)=>Promise.all(keys.filter((key)=>key.startsWith("samba-shell-")&&key!==CACHE).map((key)=>caches.delete(key)))).catch(()=>undefined)));
self.addEventListener("fetch",(event)=>{
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin||url.pathname.includes("/api/")||event.request.method!=="GET")return;
  if(event.request.mode==="navigate")event.respondWith(fetch(event.request).catch(()=>caches.match("./")));
  else if(url.pathname.includes("/assets/"))event.respondWith((async()=>{
    let cache=null;
    try{cache=await caches.open(CACHE);const stored=await cache.match(event.request);if(stored)return stored;}catch{/* no cache: the network answers */}
    const response=await fetch(event.request);
    if(response.ok&&cache)try{await cache.put(event.request,response.clone());}catch{/* storage full: the response still goes out */}
    return response;
  })());
});
