"""1544: the window measure sheet grows Wincore, a 3rd floor and "what's there now" (colour, grids, glass).
Exact-match edits, each asserted once, all inside <script id="cr-wms-script"> except the stamp and the changelog. LF kept."""
import io, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..', '..', 'index.html')
s = io.open(P, encoding='utf-8', newline='').read()
assert '\r\n' not in s
i0 = s.index('<script id="cr-wms-script">'); i1 = s.index('</script>', i0)
blk = s[i0:i1]

def sub(t, a, b):
    assert t.count(a) == 1, a[:90]; return t.replace(a, b)

blk = sub(blk, "var FLOORS = [['1','1st floor'],['2','2nd floor'],['B','Basement']];",
          "var FLOORS = [['1','1st floor'],['2','2nd floor'],['3','3rd floor'],['B','Basement']];   /* 1544: a 3rd floor; old sheets never had one, so nothing moves */\n"
          "  var BRANDS = ['Andersen','ProVia','Wincore'];   /* 1544: Wincore beside the other two */\n"
          "  var GRIDS_NOW = ['Yes','No'], GLASS_NOW = ['Clear','Obscure'];   /* 1544: what is there today */")
blk = sub(blk, "w:'', wf:'', h:'', hf:'', glass:[], grids:'', notes:'' }; }",
          "w:'', wf:'', h:'', hf:'', glass:[], grids:'', notes:'', color_now:'', grids_now:'', glass_now:'' }; }")
blk = sub(blk, "d.windows = d.windows.map(function(w){ var b = wmsBlank(); Object.keys(b).forEach(function(k){ if(w && w[k] != null) b[k] = w[k]; }); if(!Array.isArray(b.glass)) b.glass = []; if(!/^(1|2|B)$/.test(b.floor)) b.floor = '1'; return b; });",
          "/* 1544: every key a window carries is kept, known or not, so a newer writer (Perch) never loses a field here;\n"
          "       the blank fills in what an older sheet never had */\n"
          "    d.windows = d.windows.map(function(w){ var b = wmsBlank(); if(w && typeof w === 'object') Object.keys(w).forEach(function(k){ if(w[k] != null) b[k] = w[k]; }); if(!Array.isArray(b.glass)) b.glass = []; if(!/^(1|2|3|B)$/.test(b.floor)) b.floor = '1'; return b; });")
blk = sub(blk, "'<label class=\"wms-l\">Window now (what is there today)</label>' + chips('now', TYPES, w.now) +",
          "'<label class=\"wms-l\">Window now (what is there today)</label>' + chips('now', TYPES, w.now) +\n"
          "      '<label class=\"wms-l\" for=\"wms-cn-' + o.i + '\">Color now</label><input type=\"text\" id=\"wms-cn-' + o.i + '\" data-wt=\"color_now\" value=\"' + h(w.color_now) + '\" placeholder=\"White, almond, wood…\" autocomplete=\"off\">' +\n"
          "      '<label class=\"wms-l\">Grids now</label>' + chips('grids_now', GRIDS_NOW, w.grids_now) +\n"
          "      '<label class=\"wms-l\">Glass now</label>' + chips('glass_now', GLASS_NOW, w.glass_now) +")
blk = sub(blk, "chips('brand', ['Andersen','ProVia'], d.brand, ' data-hd=\"1\"')", "chips('brand', BRANDS, d.brand, ' data-hd=\"1\"')")
blk = sub(blk, "Then the 2nd floor the same way. Basement last.", "Then the 2nd floor the same way, then the 3rd. Basement last.")
blk = sub(blk, "h(w.now) + '</td><td><b>' + h(goingText(w))",
          "h(w.now) + nowMore(w) + '</td><td><b>' + h(goingText(w))")
blk = sub(blk, "  function sheetHtml(p, d){",
          "  /* 1544: what is there today, under the type, on the printed sheet */\n"
          "  function nowMore(w){ var x = [w.color_now, w.grids_now ? (w.grids_now === 'Yes' ? 'grids' : 'no grids') : '', w.glass_now ? (w.glass_now.toLowerCase() + ' glass') : ''].filter(Boolean);\n"
          "    return x.length ? '<br><i>' + h(x.join(', ')) + '</i>' : ''; }\n"
          "  function sheetHtml(p, d){")
blk = sub(blk, "then the 2nd floor the same way; basement (B) last.", "then the 2nd floor the same way, then the 3rd; basement (B) last.")
s = s[:i0] + blk + s[i1:]

s = sub(s, 'v2026-12-08 build 1543<', 'v2026-12-08 build 1544<')
s = sub(s, "  { b: 1543, d:'2026-12-08', t:'One thread per insurance job',",
        "  { b: 1544, d:'2026-12-08', t:'The window measure sheet: Wincore, a 3rd floor, and what is there now', s:'The window measure sheet now offers Wincore as a brand beside Andersen and ProVia, and a 3rd floor beside the 1st, 2nd and basement; it numbers and prints 3rd-floor windows after the 2nd. Each window also records what is there today: its colour, whether it has grids, and clear or obscure glass, and the printed sheet shows them under the window type. Old sheets open exactly as before, and anything a phone wrote into a window that this screen does not show is kept rather than dropped.' },\n"
        "  { b: 1543, d:'2026-12-08', t:'One thread per insurance job',")
io.open(P, 'w', encoding='utf-8', newline='\n').write(s)
print('ok', P)
