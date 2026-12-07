// gate_1527: Curtis is an admin. Every app-side admin list names him, the role picker answers
// 'admin' for him, the roster says admin, and Scottie (production) is still not an admin.
// Run: node gate_1527.mjs [path-to-index.html]   (the 1526 file is the negative control)
import fs from 'node:fs';
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const C = 'curtis@cardinalrenovations.net', S = 'scottie@cardinalrenovations.net';
const lists = [...src.matchAll(/var ADMIN_EMAILS = \[([\s\S]{0,300}?)\];/g)].map(m => new Function('return [' + m[1] + '];')());
ok(lists.length >= 12, 'found ' + lists.length + ' ADMIN_EMAILS lists (floor 12)');
ok(lists.every(l => l.includes(C)), 'every ADMIN_EMAILS list names Curtis');
ok(lists.every(l => !l.includes(S)), 'no ADMIN_EMAILS list names Scottie');
const a = /var ADMINS = (\[[^\]]*\]);\s*var PRODS\s*= (\[[^\]]*\]);/.exec(src);
ok(!!a, 'role picker lists found');
if (a) { const AD = eval(a[1]), PR = eval(a[2]); const role = e => AD.includes(e) ? 'admin' : PR.includes(e) ? 'prod' : '';
  ok(role(C) === 'admin', 'role picker: Curtis = admin'); ok(role(S) === 'prod', 'role picker: Scottie still prod'); }
ok(/email:'curtis@cardinalrenovations\.net',\s*role:'admin'/.test(src), 'roster: Curtis role admin');
console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
