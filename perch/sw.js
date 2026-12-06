/* Perch's own service worker (perch 15), scope /perch/ only. The Cardinal app's /sw.js is a different file and is not
   touched by Perch. With no signal Perch still opens: a page load goes to the network first and falls back to the
   last copy of Perch kept here (also when the network takes over 3.5 s or answers with a server error); Perch's icons and manifest, the database library and the fonts are kept here too.
   Nothing from the database, sign-in, photo storage, live updates, the map tiles, the address lookup or /api is ever
   kept: those requests are not touched at all. */
'use strict';
var CACHE = 'perch-shell-v2';   /* perch 22: Leaflet is no longer kept */
var SHELL = ['/perch/', '/perch/manifest.json', '/perch/icon-192.png', '/perch/icon-512.png', '/perch/apple-touch-icon.png'];
var LIBS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'];
var FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
var WAIT = 3500;
var OFFLINE = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Perch</title>' +
  '<body style="font:16px system-ui,sans-serif;background:#F5F7FA;color:#142334;margin:0;padding:48px 24px;text-align:center">' +
  '<h1 style="font-size:22px">No signal</h1><p>Perch has not been opened on this phone with a signal yet, so it cannot open now. Try again when the phone is back online.</p></body></html>';

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    var shell = SHELL.map(function(u){ return c.add(new Request(u, { cache: 'reload' })).catch(function(){}); });
    var libs = LIBS.map(function(u){ return fetch(u, { mode: 'no-cors' }).then(function(r){ if(r && (r.ok || r.type === 'opaque')) return c.put(u, r); }).catch(function(){}); });
    return Promise.all(shell.concat(libs));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return /^perch-/.test(k) && k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
/* perch 22: the kept copy was shown because the network was slow; when the copy that then came is a different one,
   the open Perch is told, and offers it */
function newer(old, fresh){
  return Promise.all([old.text(), fresh.text()]).then(function(t){ if(t[0] === t[1]) return;
    return self.clients.matchAll({ type: 'window' }).then(function(cs){ cs.forEach(function(c){ try{ if(new URL(c.url).pathname.indexOf('/perch/') === 0) c.postMessage({ perch: 'newer' }); }catch(x){} }); });
  }).catch(function(){});
}
/* never kept, never answered from here: the database, sign-in, storage and live updates (supabase), the map tiles, the
   address lookup and Cardinal's /api */
function never(u){
  return /(^|\.)supabase\.(co|in)$/.test(u.hostname) || /(^|\.)tile\.openstreetmap\.org$/.test(u.hostname) || u.hostname === 'maps.googleapis.com' ||
    (u.origin === self.location.origin && u.pathname.indexOf('/api/') === 0);
}
self.addEventListener('fetch', function(e){
  var req = e.request; if(req.method !== 'GET') return;
  var u; try{ u = new URL(req.url); }catch(x){ return; }
  if(never(u)) return;
  var same = u.origin === self.location.origin;
  if(req.mode === 'navigate'){
    if(!same || u.pathname.indexOf('/perch/') !== 0) return;
    /* the network first, for WAIT ms at most (one bar can leave a page load hanging): then the kept copy. A server error
       (5xx) also gives the kept copy; a good answer is kept for next time, finishing even after the kept copy was shown */
    var net = fetch(req).then(function(r){
      if(r && r.ok && (u.pathname === '/perch/' || u.pathname === '/perch/index.html')){ var copy = r.clone(); return caches.open(CACHE).then(function(c){ return c.put('/perch/', copy); }).catch(function(){}).then(function(){ return r; }); }
      return r;
    });
    e.waitUntil(net.catch(function(){}));
    var offline = function(){ return new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); };
    e.respondWith(new Promise(function(res){
      var sent = false, give = function(r){ if(!sent && r){ sent = true; res(r); } };
      var old = null, t = setTimeout(function(){ caches.match('/perch/').then(function(hit){ if(hit && !sent) old = hit.clone(); give(hit); }, function(){}); }, WAIT);
      net.then(function(r){
        if(r && r.status >= 500) return caches.match('/perch/').then(function(hit){ clearTimeout(t); give(hit || r); }, function(){ give(r); });
        clearTimeout(t); if(sent && old && r && r.ok) newer(old, r.clone()); give(r);
      }, function(){
        clearTimeout(t); caches.match('/perch/').then(function(hit){ give(hit || offline()); }, function(){ give(offline()); });
      });
    }));
    return;
  }
  /* Perch's own icons and manifest, the database library and the fonts: the kept copy at once, refreshed behind it */
  var own = same && u.pathname.indexOf('/perch/') === 0 && /\.(png|json|svg|ico|webmanifest)$/.test(u.pathname);
  if(own || LIBS.indexOf(req.url) !== -1 || FONT_HOSTS.indexOf(u.hostname) !== -1){
    e.respondWith(caches.open(CACHE).then(function(c){
      return c.match(req).then(function(hit){
        var net = fetch(req).then(function(r){ if(r && (r.ok || (!own && r.type === 'opaque'))) c.put(req, r.clone()); return r; });
        if(hit){ net.catch(function(){}); return hit; }
        return net;
      });
    }));
  }
});
