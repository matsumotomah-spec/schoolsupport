// v203: add absence-aftercare and printable pupil homework reports.
const CACHE_NAME='class-support-shell-v204';
const SHELL=['./','./index.html','./styles.css?v=204','./db.js?v=202','./migration.js?v=202','./xlsx-reader.js?v=202','./csv-export.js?v=202','./app-core.js?v=204','./app-shell.js?v=204','./app-settings-core.js?v=202','./app-help.js?v=202','./app-settings-display.js?v=202','./app-settings-records.js?v=202','./app-settings-security.js?v=202','./app-settings-classes.js?v=202','./app-settings.js?v=202','./app-data-import.js?v=202','./app-data-crypto.js?v=202','./app-data-sync.js?v=202','./app-data-text-transfer.js?v=202','./app-data-migration.js?v=202','./app-data-transfer.js?v=202','./app-notebook-history.js?v=202','./app-records.js?v=202','./app-weekly.js?v=204','./app-behavior.js?v=202','./app-grades.js?v=202','./app-seating.js?v=202','./app-cleaning.js?v=202','./app-reports.js?v=204','./app-data.js?v=202','./app.js?v=204','./manifest.webmanifest','./icon.svg'];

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
