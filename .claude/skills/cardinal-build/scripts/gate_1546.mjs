#!/usr/bin/env node
/* gate_1546 — the Wincore window agreement under + New contract (the third window agreement).
 *
 *   A  the menu offers it after Andersen and ProVia; the estimate-to-agreement picker offers it too
 *   B  it makes one Contract document on the job: its own heading, the client filled in, Wincore 5400 options and
 *      no Andersen/ProVia ones, three signature slots and four initials, the app's own cancel sentence
 *      ("You, the buyer, may cancel ..."), and NO retyped Terms and Conditions; Andersen and ProVia still work
 *   C  the buyer gets the Wincore master's pages 3-6: the printed-master block stays byte-identical in the three
 *      /api files, resolves the Wincore agreement to its own PDF at page 3, turns the staff menu path into that link,
 *      and still resolves Andersen, ProVia, roofing, siding and gutters to their own masters
 *   D  the master is in docs/ and in Company Documents
 *   E  the style counts fill from the job's measure sheet for Wincore the same way as the other two: by what is
 *      going in, onto Wincore's own rows; a type Wincore's form has no row for is listed to add by hand
 *
 *   node gate_1546.mjs [index.html]      must be RED on build 1544 (API_DIR can point at 1544's api/ too)
 *   Env: PW_CORE (path to playwright's index.js), PW_CHROMIUM (chromium executable). Made-up client only.
 */
import { readFileSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const PW = process.env.PW_CORE || 'playwright';
const { chromium } = require(PW);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../../..');
const APP = process.argv.slice(2).find(a => !a.startsWith('--')) || resolve(ROOT, 'index.html');
const API = process.env.API_DIR || resolve(ROOT, 'api');
const HTML = readFileSync(APP, 'utf8');
const SETUP = readFileSync(resolve(HERE, 'sentinel_setup_cardinal.js'), 'utf8') + '\n;\n' + readFileSync(resolve(HERE, 'e2e_mock_supa.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (c, n, d) => { console.log((c ? '  PASS  ' : '  FAIL  ') + n + (d !== undefined ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 420) : '')); c ? pass++ : fail++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(3); }, 220000).unref();
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); p.on('dialog', d => d.dismiss());
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.route('**/*', r => r.request().url().startsWith('https://cardinal.test/') ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 200, contentType: 'text/plain', body: '' }));
await p.addInitScript(SETUP);
await p.goto('https://cardinal.test/?as=theo', { waitUntil: 'domcontentloaded' }); await wait(3800);

const SHEET = { brand: 'Wincore', windows: [
  { floor: '1', now: 'Double-hung', same: true, going: '' }, { floor: '1', now: 'Casement', same: false, going: 'Double-hung' },
  { floor: '1', now: 'Picture', same: false, going: 'Slider (2-lite)' }, { floor: '2', now: 'Garden', same: true, going: '' },
  { floor: '2', now: 'Slider (3-lite)', same: true, going: '' }, { floor: '3', now: 'Other', same: false, going: 'Shape' },
  { floor: 'B', now: 'Hopper', same: true, going: '' } ] };
async function make(key) {
  await p.evaluate(() => { window.openProject('p1'); }); await wait(2000);
  await p.evaluate(async sh => { try { await window.patchProjectCk(window.currentProject, { win_measure: sh }); } catch (e) {} }, SHEET); await wait(400);
  const clicked = await p.evaluate(k => { const o = document.querySelector('#pContractMenu [data-ctpl="' + k + '"]'); if (!o) return false; o.click(); return true; }, key);
  await wait(2600);
  return { clicked };
}
const menu = await (async () => { await p.evaluate(() => { window.openProject('p1'); }); await wait(2000);
  return p.evaluate(() => [...document.querySelectorAll('#pContractMenu [data-ctpl]')].map(o => o.getAttribute('data-ctpl') + ':' + o.textContent.trim())); })();
ok(menu.join('|') === 'roof:Roofing agreement|siding:Siding agreement|gutters:Gutter agreement|andersen:Andersen window agreement|provia:ProVia window agreement|wincore:Wincore window agreement',
  'A  + New contract offers the Wincore agreement after Andersen and ProVia', menu);
const pk = HTML.slice(HTML.indexOf('async function pickAgreement('), HTML.indexOf('async function generate(est, project)'));
ok(/\{ id:'provia', label:'ProVia Window Construction Agreement' \},\s*\{ id:'wincore', label:'Wincore Window Construction Agreement' \}/.test(pk), 'A  the estimate-to-agreement picker offers Wincore too');

const SPEC = {
  wincore: { label: 'Wincore Window', head: 'WINCORE WINDOW CONSTRUCTION', has: ['5400 Series', 'Double Slider', 'Geometric / Shapes', 'Rain Glass', 'Tinted Grey', 'Perimeter', 'Sunburst', 'Half fiberglass', 'Brass', 'Exterior laminate colors', 'Wincore Window Construction Agreement (Master)'],
    not: ['ProVia', 'Andersen', 'Aspect', 'Endure', 'Low-E4', '>400 Series', 'Hopper', 'Garden', 'Slider (3-Lite)'], pdf: '/docs/Cardinal_Wincore_Window_Contract.pdf' },
  provia: { label: 'ProVia Window', head: 'PROVIA WINDOW CONSTRUCTION', has: ['Aspect', 'Endure', 'DLA-UV-HC'], not: ['Wincore', '5400 Series'], pdf: '/docs/Cardinal_ProVia_Window_Contract.pdf' },
  andersen: { label: 'Andersen Window', head: 'ANDERSEN WINDOW CONSTRUCTION', has: ['>400 Series', 'Low-E4'], not: ['Wincore', '5400 Series'], pdf: '/docs/Cardinal_Window_Contract.pdf' }
};
const docs = {};
for (const k of Object.keys(SPEC)) {
  const sp = SPEC[k]; const r = await make(k);
  const d = await p.evaluate(label => { const rows = (window.cacheRows || []).filter(x => (x.title || '').indexOf('Contract — ' + label + ' — ') === 0);
    return { n: rows.length, title: rows[0] ? rows[0].title : null, html: rows[0] ? String(rows[0].html || '') : '',
      isContract: rows[0] && typeof window.isContractTitle === 'function' ? window.isContractTitle(rows[0].title) : null }; }, sp.label);
  docs[k] = d.html;
  const h = d.html;
  /* the staff-only count note may name a type the form has no row for (that is its job), so leaks are read without it */
  const hf = h.replace(/<p class="items-hint no-print" data-wcount="1">[^<]*<\/p>/, '');
  const missing = sp.has.filter(x => h.indexOf(x) === -1), leaked = sp.not.filter(x => hf.indexOf(x) !== -1);
  ok(r.clicked && d.n === 1 && d.isContract === true && /Mark Diamond$/.test(d.title || ''), 'B  ' + k + ': one Contract document is filed on the job', { clicked: r.clicked, n: d.n, title: d.title });
  ok(new RegExp('class="est-title">\\s*' + sp.head).test(h) && h.indexOf('<span class="fill">Mark Diamond</span>') !== -1 && h.indexOf('[BUYER]') === -1,
    'B  ' + k + ': its own heading, and the client is filled in', { head: (/class="est-title">([^<]*)/.exec(h) || [])[1] });
  ok(h.length > 3000 && !missing.length && !leaked.length, 'B  ' + k + ': its own brand’s options and none of the others’', { missing, leaked });
  ok((h.match(/class="sigslot" data-sig="(buyer|cobuyer|contractor)"/g) || []).length === 3 && (h.match(/Initials(?:\s|&nbsp;)*<span class="ph">\[__\]<\/span>/g) || []).length === 4,
    'B  ' + k + ': buyer, co-buyer and contractor sign, and four places to initial');
  ok(/<b>You, the buyer, may cancel this transaction at any time prior to\s+midnight of the third business day after the date of this transaction\.<\/b>/.test(h) && !/The buyer has the right to cancel/.test(h)
    && /Notice of Cancellation/.test(h) && !/Limitation of Liability|Governing Law|DETACH AND KEEP|Workmanship Warranty/i.test(h),
    'B  ' + k + ': the app’s cancel sentence, and the Terms and notices are not retyped');
}

/* C — the block the three routes share */
const block = f => { const s = existsSync(resolve(API, f)) ? readFileSync(resolve(API, f), 'utf8').replace(/\r\n/g, '\n') : ''; const i = s.indexOf('const MASTERS = {'), j = s.indexOf('/* one value cell of'); return i > 0 && j > i ? s.slice(i, j) : ''; };
const b1 = block('share.js'), b2 = block('clientsign.js'), b3 = block('senddoc.js');
ok(b1.length > 1500 && b1 === b2 && b2 === b3, 'C  the printed-master block is byte-identical in share.js, clientsign.js and senddoc.js', [b1.length, b2.length, b3.length]);
let M = null; try { M = new Function(b1 + '\nreturn { masterFor, masterLinked, cancelLine };')(); } catch (e) { ok(false, 'C  the block runs', String(e)); }
const old = await p.evaluate(() => ({ roof: String(window.ROOF_AGREEMENT || ''), siding: String(window.SIDING_AGREEMENT || ''), gutter: String(window.GUTTER_AGREEMENT || '') }));
if (M) {
  for (const k of Object.keys(SPEC)) {
    const m = M.masterFor(docs[k]) || {}; const linked = M.masterLinked(docs[k], m, 'https://x.test'); const want = 'https://x.test' + SPEC[k].pdf + '#page=3';
    ok(m.href === SPEC[k].pdf && m.page === 3 && m.pages === '3–6', 'C  ' + k + ': resolves to its own master, pages 3–6', m);
    ok(!!docs[k] && linked.split('href="' + want + '"').length - 1 >= 1 && !/Menu\s*(?:&#8594;|→)\s*Company Documents/.test(linked),
      'C  ' + k + ': the staff menu path becomes a link to the master’s page 3');
    ok(/^You, the buyer, may cancel this transaction at any time prior to midnight of the third business day after the date of this transaction\.$/.test(M.cancelLine(docs[k])),
      'C  ' + k + ': the cancel sentence is quoted as written', M.cancelLine(docs[k]));
  }
  /* the menu-path fallback alone (no est-title) also finds Wincore */
  const bare = '<p>Notice of Cancellation</p><b>&#9776; Menu &#8594; Company Documents &#8594; Windows &#8594; Wincore Window Construction Agreement (Master)</b>';
  ok((M.masterFor(bare) || {}).href === '/docs/Cardinal_Wincore_Window_Contract.pdf', 'C  the menu-path fallback resolves Wincore too');
  const reg = { roof: (M.masterFor(old.roof) || {}).href, siding: (M.masterFor(old.siding) || {}).href, gutter: (M.masterFor(old.gutter) || {}).href };
  ok(reg.roof === '/docs/Cardinal_Roofing_Contract.pdf' && reg.siding === '/docs/Cardinal_Siding_Contract.pdf' && reg.gutter === '/docs/Cardinal_Gutter_Contract.pdf',
    'C  roofing, siding and gutters still resolve to their own masters', reg);
}

/* D */
const pdf = resolve(ROOT, 'docs/Cardinal_Wincore_Window_Contract.pdf');
const raw = existsSync(pdf) ? readFileSync(pdf) : Buffer.alloc(0);
ok(raw.length > 50000 && raw.slice(0, 5).toString() === '%PDF-' && (raw.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length === 6, 'D  the Wincore master is in docs/, a 6-page PDF', raw.length);
const cd = await p.evaluate(() => { try { return (typeof COMPANY_DOCS !== 'undefined' ? COMPANY_DOCS : []).filter(d => /Wincore/.test(d.name)).map(d => d.trade + '|' + d.name + '|' + d.file); } catch (e) { return String(e); } });
ok(Array.isArray(cd) && cd.length === 1 && cd[0] === 'Windows|Wincore Window Construction Agreement (Master)|docs/Cardinal_Wincore_Window_Contract.pdf', 'D  a Company Documents row under Windows points at it', cd);

/* E — the counts */
const qty = (h, row) => { const m = new RegExp('<td>' + row.replace(/[()\/]/g, '\\$&') + '<\\/td><td class="price"><span class="(fill|ph)">([^<]*)<').exec(h || ''); return m ? m[2] : null; };
const ew = { dh: qty(docs.wincore, 'Double-Hung'), ds: qty(docs.wincore, 'Double Slider'), geo: qty(docs.wincore, 'Geometric / Shapes'), pic: qty(docs.wincore, 'Picture'), cas: qty(docs.wincore, 'Casement'),
  note: ((/<p class="items-hint no-print" data-wcount="1">([^<]*)</.exec(docs.wincore || '') || [])[1] || '') };
ok(ew.dh === '2' && ew.ds === '1' && ew.geo === '1' && ew.pic === '[qty]' && ew.cas === '[qty]', 'E  wincore: counted by what is going in (2 double-hung, 1 double slider, 1 geometric), the rest left blank', ew);
ok(/4 of 7 windows/.test(ew.note) && /1 Garden/.test(ew.note) && /1 Slider \(3-lite\)/.test(ew.note) && /1 Hopper/.test(ew.note), 'E  wincore: what its form has no row for is listed to add by hand', ew.note);
const ep = { dh: qty(docs.provia, 'Double-Hung'), sl: qty(docs.provia, 'Slider (2-Lite)'), note: ((/data-wcount="1">([^<]*)</.exec(docs.provia || '') || [])[1] || '') };
ok(ep.dh === '2' && ep.sl === '1' && /7 of 7 windows/.test(ep.note), 'E  provia still counts onto its own rows', ep);
ok(!/<!--wcount-->/.test((docs.wincore || 'x<!--wcount-->')), 'E  no marker is left in a saved Wincore agreement');
ok(errs.length === 0, 'no page errors', errs);
await browser.close();
console.log(`GATE 1546 ${fail ? 'RED' : 'GREEN'} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
