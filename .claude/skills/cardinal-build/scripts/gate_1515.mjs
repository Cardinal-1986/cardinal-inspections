#!/usr/bin/env node
/* gate_1515 — the Andersen and ProVia window agreements under + New contract.
 *
 *   A  the menu offers both, beside the three that were there
 *   B  each one makes a Contract document on the job: right heading, client filled in, its own brand's
 *      options and not the other's, three signature slots, the master's own right-to-cancel sentence,
 *      and NO retyped Terms and Conditions
 *   C  the buyer gets the master's pages: the printed-master block is byte-identical in the three /api
 *      files, resolves each window agreement to its own PDF at page 3, turns the staff menu path into
 *      that link, quotes the cancel sentence, and still resolves roofing, siding and gutters
 *   D  both masters are in docs/
 *   E  the style counts come from the job's measure sheet, by what is going in; a type with no row on the
 *      form is listed to add by hand, never guessed; the sheet offers Slider (2-lite) and Slider (3-lite)
 *
 *   node gate_1515.mjs [index.html]      must be RED on build 1514 (run from the repo root)
 */
import { readFileSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const PW = process.env.PW_CORE || (existsSync('/opt/node22/lib/node_modules/playwright/index.js') ? '/opt/node22/lib/node_modules/playwright/index.js' : 'playwright');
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

const SHEET = { brand: 'Andersen', windows: [
  { floor: '1', now: 'Double-hung', same: true, going: '' }, { floor: '1', now: 'Slider (2-lite)', same: false, going: 'Double-hung' },
  { floor: '1', now: 'Picture', same: false, going: 'Slider (2-lite)' }, { floor: '2', now: 'Garden', same: true, going: '' },
  { floor: '2', now: 'Slider', same: true, going: '' }, { floor: 'B', now: 'Hopper', same: false, going: '' } ] };
async function make(key) {
  await p.evaluate(() => { window.openProject('p1'); }); await wait(2000);
  await p.evaluate(async sh => { try { await window.patchProjectCk(window.currentProject, { win_measure: sh }); } catch (e) {} }, SHEET); await wait(400);
  const clicked = await p.evaluate(k => { const o = document.querySelector('#pContractMenu [data-ctpl="' + k + '"]'); if (!o) return false; o.click(); return true; }, key);
  await wait(2600);
  return { clicked };
}
const menu = await (async () => { await p.evaluate(() => { window.openProject('p1'); }); await wait(2000);
  return p.evaluate(() => [...document.querySelectorAll('#pContractMenu [data-ctpl]')].map(o => o.getAttribute('data-ctpl') + ':' + o.textContent.trim())); })();
ok(menu.join('|') === 'roof:Roofing agreement|siding:Siding agreement|gutters:Gutter agreement|andersen:Andersen window agreement|provia:ProVia window agreement',
  'A  + New contract offers both window agreements after the three trades', menu);

const SPEC = {
  andersen: { label: 'Andersen Window', head: 'ANDERSEN WINDOW CONSTRUCTION', has: ['400 Series', 'Low-E4', 'Gliding (2-Lite)', 'Terratone', 'Grilles-Between-the-Glass'], not: ['Endure', 'DLA-UV', 'ProVia'], pdf: '/docs/Cardinal_Window_Contract.pdf' },
  provia: { label: 'ProVia Window', head: 'PROVIA WINDOW CONSTRUCTION', has: ['Aspect', 'Endure', 'Aeris', 'DLA-UV-HC', 'Slider (2-Lite)', 'Vintage Pecan', 'Internal V-Groove'], not: ['400 Series', 'Low-E4', 'Andersen'], pdf: '/docs/Cardinal_ProVia_Window_Contract.pdf' }
};
const docs = {};
for (const k of Object.keys(SPEC)) {
  const sp = SPEC[k]; const r = await make(k);
  const d = await p.evaluate(label => { const rows = (window.cacheRows || []).filter(x => (x.title || '').indexOf('Contract — ' + label + ' — ') === 0);
    return { n: rows.length, title: rows[0] ? rows[0].title : null, html: rows[0] ? String(rows[0].html || '') : '',
      isContract: rows[0] && typeof window.isContractTitle === 'function' ? window.isContractTitle(rows[0].title) : null }; }, sp.label);
  docs[k] = d.html;
  const h = d.html;
  const missing = sp.has.filter(x => h.indexOf(x) === -1), leaked = sp.not.filter(x => h.indexOf(x) !== -1);
  ok(r.clicked && d.n === 1 && d.isContract === true && /Mark Diamond$/.test(d.title || ''), 'B  ' + k + ': one Contract document is filed on the job', { clicked: r.clicked, n: d.n, title: d.title });
  ok(new RegExp('class="est-title">\\s*' + sp.head).test(h) && h.indexOf('<span class="fill">Mark Diamond</span>') !== -1 && h.indexOf('[BUYER]') === -1,
    'B  ' + k + ': its own heading, and the client is filled in', { head: (/class="est-title">([^<]*)/.exec(h) || [])[1] });
  ok(h.length > 3000 && !missing.length && !leaked.length, 'B  ' + k + ': its own brand’s options and none of the other’s', { missing, leaked });
  ok((h.match(/class="sigslot" data-sig="(buyer|cobuyer|contractor)"/g) || []).length === 3 && (h.match(/Initials(?:\s|&nbsp;)*<span class="ph">\[__\]<\/span>/g) || []).length === 4,
    'B  ' + k + ': buyer, co-buyer and contractor sign, and four places to initial');
  ok(/<b>You, the buyer, may cancel this transaction at any time prior to\s+midnight of the third business day after the date of this transaction\.<\/b>/.test(h) && !/The buyer has the right to cancel/.test(h)
    && /Notice of Cancellation/.test(h) && !/Limitation of Liability|Governing Law|DETACH AND KEEP/i.test(h),
    'B  ' + k + ': the master’s cancel sentence matches the other agreements, and the Terms and notices are not retyped');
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
      'C  ' + k + ': the staff menu path becomes a link to the master’s page 3', { links: linked.split('data-cr-master').length - 1 });
    ok(/^You, the buyer, may cancel this transaction at any time prior to midnight of the third business day after the date of this transaction\.$/.test(M.cancelLine(docs[k])),
      'C  ' + k + ': the cancel sentence is quoted as written', M.cancelLine(docs[k]));
  }
  const reg = { roof: (M.masterFor(old.roof) || {}).href, siding: (M.masterFor(old.siding) || {}).href, gutter: (M.masterFor(old.gutter) || {}).href, cancel: M.cancelLine(old.gutter).slice(0, 38) };
  ok(reg.roof === '/docs/Cardinal_Roofing_Contract.pdf' && reg.siding === '/docs/Cardinal_Siding_Contract.pdf' && reg.gutter === '/docs/Cardinal_Gutter_Contract.pdf' && /^You, the buyer, may cancel/.test(reg.cancel),
    'C  roofing, siding and gutters still resolve to their own masters', reg);
}
const qty = (h, row) => { const m = new RegExp('<td>' + row.replace(/[()\/]/g, '\\$&') + '<\\/td><td class="price"><span class="(fill|ph)">([^<]*)<').exec(h || ''); return m ? m[2] : null; };
const ea = { dh: qty(docs.andersen, 'Double-Hung'), gl: qty(docs.andersen, 'Gliding (2-Lite)'), g3: qty(docs.andersen, 'Gliding (3-Lite)'), pic: qty(docs.andersen, 'Picture / Fixed'), hop: qty(docs.andersen, 'Hopper'),
  note: ((/<p class="items-hint no-print" data-wcount="1">([^<]*)</.exec(docs.andersen || '') || [])[1] || '') };
ok(ea.dh === '2' && ea.gl === '1' && ea.g3 === '[qty]' && ea.pic === '[qty]' && ea.hop === '[qty]', 'E  andersen: counted by what is going in (2 double-hung, 1 gliding 2-lite), the rest left blank', ea);
ok(/3 of 6 windows/.test(ea.note) && /1 Garden/.test(ea.note) && /1 Slider \(2-lite or 3-lite not picked\)/.test(ea.note) && /1 no type picked/.test(ea.note), 'E  andersen: what it could not place is listed to add by hand', ea.note);
const ep = { dh: qty(docs.provia, 'Double-Hung'), sl: qty(docs.provia, 'Slider (2-Lite)'), gar: qty(docs.provia, 'Garden'), note: ((/data-wcount="1">([^<]*)</.exec(docs.provia || '') || [])[1] || '') };
ok(ep.dh === '2' && ep.sl === '1' && ep.gar === '1' && /4 of 6 windows/.test(ep.note) && !/Garden/.test(ep.note), 'E  provia: its own rows, and Garden has one there', ep);
ok(!/<!--wcount-->/.test((docs.andersen || 'x<!--wcount-->') + (docs.provia || '')), 'E  no marker is left in a saved agreement');
await p.evaluate(() => { window.openProject('p1'); }); await wait(1800);
await p.evaluate(() => { const b = document.getElementById('pWinMeasureBtn'); const t = b && b.closest('[id^="tab-"]'); if (t && window.showTab) window.showTab(t.id.slice(4)); }); await wait(400);
await p.evaluate(() => { const b = document.getElementById('pWinMeasureBtn'); const m = document.getElementById('cr-wms'); if (b && (!m || m.hidden)) b.click(); }); await wait(300);
await p.evaluate(() => { const a = document.querySelector('#cr-wms [data-wadd="1"]'); if (a) a.click(); }); await wait(300);
const chips = await p.evaluate(() => [...document.querySelectorAll('#cr-wms button')].map(x => (x.getAttribute('data-wv') || x.textContent).trim()).filter(t => /^Slider/.test(t)));   /* 1518: the tile label is short, the stored value is what counts */
ok(chips.indexOf('Slider (2-lite)') !== -1 && chips.indexOf('Slider (3-lite)') !== -1 && chips.indexOf('Slider') === -1, 'E  the measure sheet asks 2-lite or 3-lite', [...new Set(chips)]);
ok(existsSync(resolve(ROOT, 'docs/Cardinal_Window_Contract.pdf')) && existsSync(resolve(ROOT, 'docs/Cardinal_ProVia_Window_Contract.pdf')), 'D  both masters are in docs/');
ok(errs.length === 0, 'no page errors', errs);
await browser.close();
console.log(`GATE 1515 ${fail ? 'RED' : 'GREEN'} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
