const V="duo-v1.1";
const SHELL=["./","index.html","app.css?v=1.1","app.js?v=1.1","manifest.webmanifest","icons/icon-180.png","icons/icon-192.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))));self.clients.claim();});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url); if(e.request.method!=="GET"||u.origin!==location.origin) return;
  if(u.pathname.includes("/themes/")){ // cache-first for art
    e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put(e.request,c));return res;})));
  } else { // network-first for the app shell so updates land
    e.respondWith(fetch(e.request,{cache:"no-store"}).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put(e.request,c));return res;}).catch(()=>caches.match(e.request)));
  }
});
