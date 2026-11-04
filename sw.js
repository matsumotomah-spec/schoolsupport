// v195: restore homework medals after later submission and refresh roster changes reliably.
const CACHE_NAME='class-support-shell-v195';
const SHELL=['./','./index.html','./styles.css?v=195','./db.js?v=195','./migration.js?v=195','./xlsx-reader.js?v=195','./csv-export.js?v=195','./app-core.js?v=195','./app-shell.js?v=195','./app-settings-core.js?v=195','./app-help.js?v=195','./app-settings-display.js?v=195','./app-settings-records.js?v=195','./app-settings-security.js?v=195','./app-settings-classes.js?v=195','./app-settings.js?v=195','./app-data-import.js?v=195','./app-data-crypto.js?v=195','./app-data-sync.js?v=195','./app-data-text-transfer.js?v=195','./app-data-migration.js?v=195','./app-data-transfer.js?v=195','./app-notebook-history.js?v=195','./app-records.js?v=195','./app-weekly.js?v=195','./app-behavior.js?v=195','./app-grades.js?v=195','./app-seating.js?v=195','./app-cleaning.js?v=195','./app-reports.js?v=195','./app-data.js?v=195','./app.js?v=195','./manifest.webmanifest','./icon.svg'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('class-support-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>{
    if(response&&response.ok){
      const copy=response.clone();
      caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy));
    }
    return response;
  }).catch(async()=>{
    const cached=await caches.match(event.request);
    if(cached)return cached;
    if(event.request.mode==='navigate')return caches.match('./index.html');
    throw new Error('offline resource unavailable');
  }));
});
