// Gate for build 1512: the ProVia window contract and the window measure sheet in Company Documents.
// Reads the REAL index.html and the two PDFs on disk.
//   node gate_1512.mjs <index.html>                exit 1 on any failure
//   node gate_1512.mjs <index.html> --expect-red   the build before this one must fail (negative control)
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.resolve(process.argv[2]);
const EXPECT_RED = process.argv.includes('--expect-red');
const ROOT = path.dirname(FILE);
const src = fs.readFileSync(FILE, 'utf8');
let fails = 0, n = 0;
const ok = (c, what) => { n++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + what); };

const a = src.indexOf('var COMPANY_DOCS = ['), z = src.indexOf('];', a);
const block = a === -1 ? '' : src.slice(a, z);
const rows = [...block.matchAll(/\{\s*trade:'([^']+)',\s*name:'([^']+)',\s*file:'([^']+)'/g)].map(m => ({ trade: m[1], name: m[2], file: m[3] }));
ok(rows.length >= 7, 'Company Documents lists at least seven files (found ' + rows.length + ')');
const win = rows.filter(r => r.trade === 'Windows');
ok(win.map(r => r.name).join('|') === 'Andersen Window Construction Agreement (Master)|ProVia Window Construction Agreement (Master)|Window Measure Sheet', 'Windows holds the Andersen master, the ProVia master and the measure sheet, in that order');
ok(win.length === 3 && win[0].file === 'docs/Cardinal_Window_Contract.pdf', 'the Andersen row still points at the same file');
ok(new Set(rows.map(r => r.file)).size === rows.length, 'no two rows point at one file');
// the Windows rows only: the fillable gutter PDF has been listed without a file since before this build
const missing = win.filter(r => !fs.existsSync(path.join(ROOT, r.file)));
ok(missing.length === 0, 'every Windows file exists in the repo' + (missing.length ? ' (missing: ' + missing.map(r => r.file).join(', ') + ')' : ''));
for (const f of ['docs/Cardinal_ProVia_Window_Contract.pdf', 'docs/Cardinal_Window_Measure_Sheet.pdf']) {
  const p = path.join(ROOT, f);
  const head = fs.existsSync(p) ? fs.readFileSync(p).subarray(0, 5).toString('latin1') : '';
  ok(head === '%PDF-' && fs.statSync(p).size > 50000 && rows.some(r => r.file === f), f + ' is a real PDF and is listed');
}
ok(/build 1512</.test(src) && /\{ b: 1512,/.test(src), 'the stamp and the What’s New entry say 1512');

console.log(`\n${n - fails}/${n} passed`);
if (EXPECT_RED) { console.log(fails ? 'negative control: RED as expected' : 'negative control FAILED: the old build passed'); process.exit(fails ? 0 : 1); }
process.exit(fails ? 1 : 0);
