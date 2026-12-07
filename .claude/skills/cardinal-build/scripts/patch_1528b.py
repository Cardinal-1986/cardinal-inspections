"""1528b, on top of 1528 (sw.js + type baseline): Theo 7 Dec "1" - Google's map picture under the CRM's four Leaflet
maps (Quick Inspection, Crew Dispatch, Punch, Route). Their pins come from Google's address lookup, and Google's rules
let Google results show only on a Google map. Everything drawn on top (pins, pop-ups, radar, fit) is unchanged; only
the tile layer is swapped, through one helper, crGTiles(map). Exact-match edits. Usage: python patch_1528b.py [base]"""
import sys, os
base = sys.argv[1] if len(sys.argv) > 1 else '.'
I = os.path.join(base, 'index.html')
S = os.path.join(base, 'sw.js')

def sub(s, old, new):
    c = s.count(old); assert c == 1, (old[:90], c); return s.replace(old, new)

HELPER = r"""
<script id="cr-gtiles">
/* 1528 (Theo 7 Dec, "1"): Google's map picture under the CRM's four Leaflet maps - Quick Inspection, Crew Dispatch,
   Punch and Route. Their pins come from Google's address lookup, and Google's rules let Google results show only on a
   Google map. Only the picture changes: pins, pop-ups, radar and fit-to-screen are the same Leaflet code as before.
   Map Tiles API: one session per map type per page load (createSession and the copyright lookups are not tile
   requests); Map and Satellite to pick from; "Google Maps" and Google's copyright line bottom right, as Google asks.
   Nothing here is cached by the app (sw.js leaves tile.googleapis.com alone). If no session can be had - no key, or
   Map Tiles API not switched on in Google Cloud - the free map shows, so the pins still have a map under them. */
(function(){
  'use strict';
  var TS = 'https://tile.googleapis.com', mem = {};
  function session(type, key){
    if(mem[type]) return mem[type];
    var body = { mapType: type, language: 'en-US', region: 'US' };
    if(type === 'roadmap'){ body.scale = 'scaleFactor2x'; body.highDpi = true; }
    var p = fetch(TS + '/v1/createSession?key=' + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function(r){ if(!r.ok) throw new Error('Map Tiles session ' + r.status); return r.json(); })
      .then(function(j){ if(!j || !j.session) throw new Error('Map Tiles: no session'); return j.session; });
    mem[type] = p; p.catch(function(){ if(mem[type] === p) delete mem[type]; });
    return p;
  }
  function free(map, ctl){
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    ctl.setPrefix(false); ctl.addAttribution('© OpenStreetMap');
  }
  function crGTiles(map){
    var L = window.L; if(!L || !map) return;
    var ctl = map.attributionControl || L.control.attribution({ prefix: false }).addTo(map);
    ctl.setPrefix(false);
    var M = window.CardinalMaps, gone = false;
    map.on('unload', function(){ gone = true; });
    Promise.resolve(M && M.loadConfig ? M.loadConfig() : null).then(function(key){
      if(!key) throw new Error('no Maps key');
      return Promise.all([session('roadmap', key), session('satellite', key).catch(function(){ return null; })]).then(function(s){
        if(gone) return;
        var mk = function(sess, nz){ return L.tileLayer(TS + '/v1/2dtiles/{z}/{x}/{y}?session=' + encodeURIComponent(sess) + '&key=' + encodeURIComponent(key), { maxZoom: 20, maxNativeZoom: nz }); };
        var road = mk(s[0], 20), sat = s[1] ? mk(s[1], 19) : null, cur = road, line = '';
        road.addTo(map);
        if(sat) L.control.layers({ 'Map': road, 'Satellite': sat }, null, { position: 'topright' }).addTo(map);
        var t = null, credit = function(){
          clearTimeout(t); t = setTimeout(function(){
            if(gone) return;
            var b = map.getBounds(), ss = cur === sat ? s[1] : s[0];
            fetch(TS + '/tile/v1/viewport?session=' + encodeURIComponent(ss) + '&key=' + encodeURIComponent(key) + '&zoom=' + Math.round(map.getZoom()) +
              '&north=' + b.getNorth().toFixed(5) + '&south=' + b.getSouth().toFixed(5) + '&east=' + b.getEast().toFixed(5) + '&west=' + b.getWest().toFixed(5))
              .then(function(r){ return r.ok ? r.json() : null; })
              .then(function(j){ var c = j && j.copyright ? String(j.copyright) : ''; if(gone || c === line) return; if(line) ctl.removeAttribution(line); line = c; if(line) ctl.addAttribution(line); })
              .catch(function(){});
          }, 400);
        };
        ctl.addAttribution('Google Maps');
        map.on('moveend', credit);
        map.on('baselayerchange', function(e){ cur = e.layer; credit(); });
        credit();
      });
    }).catch(function(e){ try{ console.warn('[maps] Google map picture unavailable, using the free map:', e && e.message); }catch(_){} if(!gone) free(map, ctl); });
  }
  window.crGTiles = crGTiles;
  window.CardinalMaps = Object.assign(window.CardinalMaps || {}, { gTiles: crGTiles });
})();
</script>
"""

s = open(I, encoding='utf8', newline='').read()
s = sub(s, """getKey           : function(){ return API_KEY; },
isConfigured     : function(){ return !!API_KEY; },
};
})();
</script>
""", """getKey           : function(){ return API_KEY; },
isConfigured     : function(){ return !!API_KEY; },
};
})();
</script>
""" + HELPER)
s = sub(s, """  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxZoom: 19, attribution: '\\u00a9 OpenStreetMap' }).addTo(qiMap);""", "  crGTiles(qiMap);   /* 1528: Google's map picture (the pin comes from Google's lookup) */")
s = sub(s, "    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom:19 }).addTo(dmap);", "    crGTiles(dmap);   /* 1528 */")
s = sub(s, "    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{ maxZoom:19 }).addTo(map);\n    layer=L.layerGroup().addTo(map);", "    crGTiles(map);   /* 1528 */\n    layer=L.layerGroup().addTo(map);")
s = sub(s, "    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom:19, attribution:'&copy; OpenStreetMap' }).addTo(map);", "    crGTiles(map);   /* 1528 */")
open(I, 'w', encoding='utf8', newline='').write(s)

w = open(S, encoding='utf8', newline='').read()
w = sub(w, "  if(url.pathname.indexOf('/api/') === 0) return;\n",
"""  if(url.pathname.indexOf('/api/') === 0) return;
  /* 1528: Google's map pictures and sessions are never kept here (Google's rules: no caching beyond its headers) */
  if(url.hostname === 'tile.googleapis.com') return;
""")
open(S, 'w', encoding='utf8', newline='').write(w)
print('1528b patched')
