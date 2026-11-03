// v183 build 2026-11-03: daily homework exclusions.
const CACHE_NAME='class-support-shell-v183';
const SHELL=['./','./index.html','./styles.css?v=183','./db.js?v=183','./migration.js?v=183','./xlsx-reader.js?v=183','./csv-export.js?v=183','./app-core.js?v=183','./app-shell.js?v=183','./app-settings-core.js?v=183','./app-help.js?v=183','./app-settings-display.js?v=183','./app-settings-records.js?v=183','./app-settings-security.js?v=183','./app-settings-classes.js?v=183','./app-settings.js?v=183','./app-data-import.js?v=183','./app-data-crypto.js?v=183','./app-data-sync.js?v=183','./app-data-text-transfer.js?v=183','./app-data-migration.js?v=183','./app-data-transfer.js?v=183','./app-notebook-history.js?v=183','./app-records.js?v=183','./app-weekly.js?v=183','./app-behavior.js?v=183','./app-grades.js?v=183','./app-seating.js?v=183','./app-cleaning.js?v=183','./app-reports.js?v=183','./app-data.js?v=183','./app.js?v=183','./manifest.webmanifest','./icon.svg'];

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
