// gate_1531: Perch's own address. The live CRM's Perch doors go to perch.cardinalroster.com/perch/ (other hosts keep
// /perch/); Perch on its own address sends "Back to the Cardinal app" to app.cardinalroster.com; perch.cardinalroster.com/
// redirects to /perch/. Run: node gate_1531.mjs [repo-root]   (the 1530 tree is the negative control)
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const root = process.argv[2] || new URL('../../../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const crm = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const perch = fs.readFileSync(path.join(root, 'perch', 'index.html'), 'utf8');
const vj = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  got: ' + JSON.stringify(x))); if (!c) fails++; };

const m = /<script>(\/\* 1531[\s\S]*?)<\/script>/.exec(crm);
ok(!!m, 'the CRM sets its Perch address before anything else runs');
const urlOn = host => { const w = { location: { hostname: host } }; w.window = w; if (m) vm.runInNewContext(m[1], w); return w.CR_PERCH_URL; };
ok(urlOn('app.cardinalroster.com') === 'https://perch.cardinalroster.com/perch/', 'on app.cardinalroster.com the Perch doors open perch.cardinalroster.com/perch/', urlOn('app.cardinalroster.com'));
ok(urlOn('localhost') === undefined && urlOn('cardinal-inspections-git-x.vercel.app') === undefined, 'tests and previews keep the same-site /perch/');
ok((crm.match(/window\.CR_PERCH_URL \|\| '\/perch\/'/g) || []).length >= 3, 'the header button, menu row and album still read CR_PERCH_URL');

const back = /id="toCrm" href="' \+ esc\((.*?)\) \+ '" style=/.exec(perch);
ok(!!back, 'Perch\'s Back to the Cardinal app link found');
if (back) { const f = h => vm.runInNewContext(back[1], { window: {}, location: { hostname: h } });
  ok(f('perch.cardinalroster.com') === 'https://app.cardinalroster.com/', 'Perch on its own address goes back to app.cardinalroster.com', f('perch.cardinalroster.com'));
  ok(f('app.cardinalroster.com') === '/', 'Perch at the old address still goes back to /', f('app.cardinalroster.com')); }

const r = (vj.redirects || []).find(x => x.source === '/' && (x.has || []).some(h => h.type === 'host' && h.value === 'perch.cardinalroster.com'));
ok(!!r && r.destination === '/perch/' && r.permanent === false, 'perch.cardinalroster.com/ sends to /perch/ (not permanent)', r);
ok(/perch 28 · its own address/.test(perch) && /build 1531</.test(crm), 'stamps: perch 28 and build 1531');
console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
