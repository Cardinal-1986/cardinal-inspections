import * as GENV from './gate_env.mjs';
/* gate_1547 — the inspection report in the layout of the hand-built reports (Theo, 28 Dec 2026).
 *
 *   A  both templates: no Contents page, six sections each with the three labelled parts (18 labels,
 *      30 parts), the write-up still the first <p class="ph"> after its heading
 *   B  rendered in Chromium: Archivo and Inter Tight load (from inside the document, nothing fetched), a filled bold line sits on the
 *      panel, an unfilled one is yellow in the editor
 *   C  the app's OWN print cleanup (function text lifted from the artifact): a section left blank is
 *      gone with its three labels; a section with only What we found filled prints that label and
 *      drops the other two; the Re-analyze bar under a section does not keep a blank part alive
 *   D  the assistant's edit sees the parts (aeBlocks, lifted) and its first draft fills them
 *   E  api/inspect-assist.js asks for, requires and returns the parts
 *
 *   node gate_1547.mjs [artifact]        default: the repo index.html.  Must be RED on build 1545.
 */
import fs from 'fs';
import { dirname, join, resolve } from 'path';
const HERE = GENV.SCRIPTS.slice(0, -1);
const FILE = resolve(process.argv[2] || join(HERE, '../../../../index.html'));
const ROOT = resolve(HERE, '../../../..');
setTimeout(() => { console.log('  ✗ FAIL gate timed out'); process.exit(3); }, 240000).unref();
let passes = 0; const fails = [];
function ok(c, msg, det) { if (c) passes++; else fails.push(msg); console.log((c ? '  ✓ ' : '  ✗ FAIL ') + msg + (det !== undefined ? '  — ' + (typeof det === 'string' ? det : JSON.stringify(det)) : '')); }

const src = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
function tplOf(name) {
  const k = 'var ' + name + ' = `', a = src.indexOf(k);
  if (a < 0) return '';
  const b = src.indexOf('\n`;\n', a);
  try { return new Function('CR_RPT_FONTS', 'return `' + src.slice(a + k.length, b) + '\n`;')(FONTS); } catch (e) { return ''; }
}
function fn(nm) {   /* '' when the artifact has no such function, so the control reports red instead of crashing */
  const i = src.indexOf('function ' + nm + '(');
  if (i < 0) return '';
  let j = src.indexOf('{', src.indexOf(')', i)), d = 0, k = j;
  for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } }
  return src.slice(i, k + 1);
}
const count = (s, x) => s.split(x).length - 1;
/* the fonts constant, read out of the artifact ('' on a build without one) */
const FM = /var CR_RPT_FONTS = ('@font-face\{[^'\n]*') \+\n  ('@font-face\{[^'\n]*');/.exec(src);
const FONTS = FM ? FM[1].slice(1, -1) + FM[2].slice(1, -1) : '';

/* ---- A ---- */
const T = { roof: tplOf('REPORT_TEMPLATE'), ext: tplOf('EXTERIOR_TEMPLATE') };
for (const k of ['roof', 'ext']) {
  const t = T[k];
  ok(t.length > 5000, k + ': template reads', t.length);
  ok(count(t, 'class="toc-row"') === 0 && !/>Contents<\/h2>/.test(t), k + ': no Contents page');
  ok(count(t, '<h3 class="lab">') === 18, k + ': 18 part labels', count(t, '<h3 class="lab">'));
  ok(count(t, 'data-cr-part="') === 30, k + ': 30 parts', count(t, 'data-cr-part="'));
  ok(count(t, '<h2 class="sec">') === 10, k + ': ten sections', count(t, '<h2 class="sec">'));
  let firstP = true;
  for (let n = 3; n <= 8; n++) {
    const h = t.indexOf('<h2 class="sec"><span class="num">' + n + '</span>');
    const nx = t.indexOf('<h2 class="sec">', h + 10);
    const seg = h < 0 ? '' : t.slice(h, nx);
    const p = seg.indexOf('<p class="ph"'), w = seg.indexOf('data-cr-part="why"');
    if (!(p > 0 && w > p && /^<p class="ph">\[/.test(seg.slice(p)))) firstP = false;
  }
  ok(firstP, k + ': in sections 3-8 the write-up is still the first <p class="ph">, ahead of Why it matters');
}
ok(count(FONTS, '@font-face{') === 2 && count(FONTS, 'src:url(data:font/woff2;base64,') === 2, 'the two fonts are carried inside the document, as data');
ok(!/url\(\s*["']?\/?fonts\//.test(T.roof + T.ext) && !/https?:\/\/[^"')]*\.woff2/.test(T.roof + T.ext), 'no font is fetched from a server (a font request holds the editor\'s load event open)');

/* ---- B, C, D in Chromium ---- */
const lib = ['compactForPrint', 'ensurePrintFix', 'findSectionHeading', 'sectionElements', 'crRptParts', 'aeBlocks'].map(fn);
const aePart = (src.match(/var AE_PART = \{[\s\S]{0,400}?\};/) || [''])[0];
const REQS = [];
const b = await GENV.chromium.launch(GENV.launchOpts);
try {
  const page = await (await b.newContext({ viewport: { width: 900, height: 1100 } })).newPage();
  await page.route('**/*', async r => {
    const u = new URL(r.request().url()); REQS.push(u.pathname);
    if (u.pathname === '/__roof.html') return r.fulfill({ contentType: 'text/html', body: T.roof || '<html></html>' });
    const f = join(ROOT, decodeURIComponent(u.pathname));
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream' });
    return r.fulfill({ status: 404, body: '' });
  });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://gate.test/__roof.html');
  await page.addScriptTag({ content: 'var titleInput=null;function crMarkUnpriced(){}function crIsContractDoc(){return false;}\n' + aePart + '\n' + lib.join('\n') });
  const R = await page.evaluate(async () => {
    const out = {}, d = document, W = /** @type {any} */ (window);
    const has = n => typeof W[n] === 'function';
    out.has = { parts: has('crRptParts'), ae: has('aeBlocks'), print: has('compactForPrint') };
    const sec0 = n => { const hs = d.querySelectorAll('h2.sec'); for (const h of hs) { const s = h.querySelector('.num'); if (s && s.textContent.trim() === String(n)) return h; } return null; };
    /* held by ELEMENT: the print cleanup renumbers the headings, so a lookup by number after it finds another section */
    const HEADS = {}; for (let n = 1; n <= 10; n++) HEADS[n] = sec0(n);
    const sec = n => HEADS[n];
    const els = n => { const o = []; for (let e = sec(n) && sec(n).nextElementSibling; e && !(e.tagName === 'H2' && e.classList.contains('sec')); e = e.nextElementSibling) o.push(e); return o; };
    const fill = (el, t) => { el.textContent = t; el.classList.remove('ph'); el.classList.add('fill'); };
    /* section 5: every part; section 6: What we found only; 3, 4, 7, 8: nothing */
    const firstP = n => els(n).find(e => e.tagName === 'P' && e.classList.contains('ph'));
    if (firstP(5)) fill(firstP(5), 'Found five.');
    els(5).forEach(e => { if (e.getAttribute('data-cr-part')) fill(e, 'Part ' + e.getAttribute('data-cr-part')); });
    if (firstP(6)) fill(firstP(6), 'Found six.');
    const fl6 = els(6).find(e => e.getAttribute('data-cr-part') === 'found-lead'); if (fl6) fill(fl6, 'Lead six.');
    /* the editor's Re-analyze bar, where wireReanalyzeButtons puts it: after the section's last node */
    const last6 = els(6).pop(); if (last6) { const bar = d.createElement('div'); bar.className = 'reanalyzeBar'; bar.innerHTML = '<button class="reanalyzeBtn">Re-analyze</button>'; last6.parentNode.insertBefore(bar, last6.nextSibling); }
    try { await d.fonts.load('800 20px Archivo'); await d.fonts.load('650 14px "Inter Tight"'); await d.fonts.ready; } catch (e) {}
    out.fonts = [...d.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    const actF = d.querySelector('.act.fill'), actP = d.querySelector('.act.ph');
    out.actFill = actF ? getComputedStyle(actF).backgroundColor : null;
    out.actBlank = actP ? getComputedStyle(actP).backgroundColor : null;
    out.actWeight = actF ? getComputedStyle(actF).fontWeight : null;
    out.numSize = sec(5) ? parseFloat(getComputedStyle(sec(5).querySelector('.num')).fontSize) : 0;
    out.parts5 = out.has.parts ? W.crRptParts(d, 5).map(e => e.getAttribute('data-cr-part')) : [];
    if (out.has.ae) { const bl = W.aeBlocks(d); out.aeKinds = [...new Set(bl.map(x => x.kind))]; out.aeLast = bl.length ? bl[bl.length - 1].kind : ''; out.aeN = bl.length; }
    if (out.has.print) {
      W.compactForPrint(d); W.ensurePrintFix(d);
      const shown = e => getComputedStyle(e).display !== 'none';
      await new Promise(r => setTimeout(r, 50));
      const mq = d.createElement('style'); mq.textContent = (d.getElementById('printFix') || { textContent: '' }).textContent.replace(/@media print\{/g, '@media all{'); d.head.appendChild(mq);
      const labs = n => els(n).filter(e => e.tagName === 'H3' && e.classList.contains('lab')).map(e => [e.textContent.trim(), shown(e)]);
      out.sec5 = { head: sec(5) && shown(sec(5)), labs: labs(5) };
      out.sec6 = { head: sec(6) && shown(sec(6)), labs: labs(6) };
      out.blank = [3, 4, 7, 8].map(n => sec(n) ? [shown(sec(n)), els(n).filter(shown).length] : null);
      out.printedNums = [...d.querySelectorAll('h2.sec')].filter(shown).map(h => h.querySelector('.num').textContent.trim());
    }
    return out;
  });
  ok(errs.length === 0, 'no page errors', errs.slice(0, 2));
  ok(!REQS.some(u => /woff/.test(u)), 'B: opening a report asks the network for no font', REQS.filter(u => /woff/.test(u)));
  ok((R.fonts || []).includes('Archivo') && (R.fonts || []).includes('Inter Tight'), 'B: Archivo and Inter Tight load', R.fonts);
  ok(R.actFill === 'rgb(247, 243, 240)' && +R.actWeight >= 600, 'B: a filled bold line sits on the panel, bold', [R.actFill, R.actWeight]);
  ok(R.actBlank === 'rgb(255, 246, 196)', 'B: an unfilled bold line is yellow in the editor', R.actBlank);
  ok(R.numSize >= 24, 'B: the section number is the big one', R.numSize);
  ok(R.has.parts && R.parts5.join() === 'found-lead,why-lead,why,fix-lead,fix', 'D: crRptParts lists the five parts of a section in order', R.parts5);
  ok(R.sec5 && R.sec5.head && R.sec5.labs.length === 3 && R.sec5.labs.every(l => l[1]), 'C: a fully written section prints all three labels', R.sec5);
  ok(R.sec6 && R.sec6.head && R.sec6.labs.length === 3 && R.sec6.labs[0][1] && !R.sec6.labs[1][1] && !R.sec6.labs[2][1], 'C: only What we found filled: that label prints, the other two do not (Re-analyze bar present)', R.sec6);
  ok(R.blank && R.blank.every(x => x && x[0] === false && x[1] === 0), 'C: a blank section is gone, labels and all', R.blank);
  ok(R.printedNums && R.printedNums.join() === '1,2,3,4,5,6', 'C: the printed sections renumber 1-6', R.printedNums);
  ok(R.has.ae && (R.aeKinds || []).includes('why it matters, bold line') && (R.aeKinds || []).includes('what we recommend'), 'D: the assistant\'s edit is handed the parts', R.aeKinds);
  ok(R.aeLast === 'recommendations', 'D: the Recommendations paragraph still reaches the assistant (not cut off the end)', [R.aeN, R.aeLast]);
} finally { await b.close(); }
ok(/crRptParts\(doc, s\.num\)\.forEach\(function\(el\)\{[\s\S]{0,200}say\[el\.getAttribute\('data-cr-part'\)\]/.test(src), 'D: the first draft writes each part from the assistant\'s answer');

/* ---- E ---- */
const api = fs.readFileSync(join(ROOT, 'api/inspect-assist.js'), 'utf8');
ok(/required: \['num', 'narrative', 'found_lead', 'why_lead', 'why', 'fix_lead', 'fix'\]/.test(api), 'E: the answer shape requires the parts');
ok(/found_lead: clip\(s && s\.found_lead, 300\)/.test(api) && /fix: clip\(s && s\.fix, 1500\)/.test(api), 'E: the route returns the parts, clipped');
ok(/never recommend patching over a bad install/.test(api), 'E: the writing rules say fix the cause');

console.log(fails.length ? `\nRED — ${fails.length} failed, ${passes} passed` : `\nGREEN — gate_1547: ${passes} passed`);
process.exit(fails.length ? 1 : 0);
