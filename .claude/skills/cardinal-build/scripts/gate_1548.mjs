import * as GENV from './gate_env.mjs';
/* gate_1548.mjs — the Board (kanban) view of Leads & Jobs.
   usage: node gate_1548.mjs [index.html] [screenshot folder]      GREEN on 1548, RED (named, no crash) on 1547.
   Drives the SHIPPED app in Chromium (gate_1403_lib boot, the recording mock), phone then desktop:
     the switch, the columns, the same filtered list, a tap opening the job, a real press-and-hold drag,
     the confirm (Cancel changes nothing, Move calls setStage), the Closed/Lost strip, both themes' inks.
   Every name and address is made up. */
import fs from 'fs'; import path from 'path';
const REPO = GENV.REPO.slice(0, -1);
const INDEX = path.resolve(process.argv[2] || path.join(REPO, 'index.html'));
const SHOTS = process.argv[3] || '';
process.env.APPFILE = INDEX;
const { boot, log } = await import(GENV.url(REPO + '/.claude/skills/cardinal-build/scripts/gate_1403_lib.mjs'));
setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(3); }, 300000).unref();
let pass = 0; const fails = [];
const ok = (c, name, d) => { if (c) { pass++; console.log('  PASS  ' + name); } else { fails.push(name); console.log('  FAIL  ' + name + (d !== undefined ? '  -> ' + JSON.stringify(d).slice(0, 400) : '')); } };
const T = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ' (could not run on this build)', String(e.message || e).split('\n')[0]); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const SEED = `(function(){ var S=window.__SEED__; var r=S.projects.find(function(p){return p.id==='R1';});
  function mk(id,name,stage,addr){ S.projects.push(Object.assign({}, r, { id:id, name:name, stage:stage, address:addr, email:'', phone:'' })); }
  mk('K1','Sample Maple','Lead','12 Maple Ct'); mk('K2','Sample Birch','Lead','48 Birch Ln'); mk('K3','Sample Oak','Prospect','90 Oak Ave');
  mk('K4','Sample Spruce','Approved','8 Spruce Ct'); mk('K5','Sample Rowan','Lost','5 Rowan Ct'); })();`;

const state = (page) => page.evaluate(() => {
  const b = document.getElementById('ljBoard'), v = document.getElementById('leadsView');
  if (!b) return { noBoard: true };
  const cols = [...b.querySelectorAll('.ljbcol')].map(c => ({ s: c.getAttribute('data-ljbdrop'), n: c.querySelectorAll('.ljbcard').length, h: (c.querySelector('.ljbh b') || {}).textContent, ids: [...c.querySelectorAll('.ljbcard')].map(x => x.getAttribute('data-lj')) }));
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  return { hidden: b.hidden, mode: v.classList.contains('ljboard'), cols, stages: cols.map(c => c.s), listVis: vis(document.getElementById('ljList')), stripVis: vis(b.querySelector('.ljbstrip')),
    pressed: [...document.querySelectorAll('#ljVw button')].filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.getAttribute('data-ljvw')),
    ask: (document.querySelector('.ljbask h3') || {}).textContent || '', cards: b.querySelectorAll('.ljbcard').length };
});
const stageOf = (page, id) => page.evaluate((id) => { const p = cacheProjects.find(x => x.id === id); return p ? p.stage : null; }, id);
const center = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 60) }; }, sel);
/* a real pointer gesture, as a finger or a mouse makes it */
const drag = async (page, from, to, touch) => {
  const a = await center(page, from); const b0 = await center(page, to); const a2 = await center(page, from);
  const cdp = await page.context().newCDPSession(page);
  const type = touch ? 'touch' : 'mouse';
  const ev = (t, x, y) => page.evaluate(([t, x, y, type]) => { const el = document.elementFromPoint(x, y) || document.body;
    el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: type, clientX: x, clientY: y, button: 0, isPrimary: true })); }, [t, x, y, type]);
  await ev('pointerdown', a2.x, a2.y);
  if (touch) await sleep(450); else await ev('pointermove', a2.x + 12, a2.y + 4);
  const during = await page.evaluate(() => ({ drag: document.getElementById('leadsView').classList.contains('ljdrag'), ghost: !!document.querySelector('.ljbcard.ghost') }));
  const b = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 40) }; }, to);
  const want = await page.evaluate((sel) => document.querySelector(sel).getAttribute('data-ljbdrop'), to);
  const vw = page.viewportSize().width; let end = b, over = null;
  if (b.x < 0 || b.x > vw) end = { x: b.x > vw ? vw - 16 : 16, y: a2.y };
  await ev('pointermove', (a2.x + end.x) / 2, (a2.y + end.y) / 2); await ev('pointermove', end.x, end.y);
  /* watch from inside the page, frame by frame, and let go the moment the wanted column is under the finger */
  over = await page.evaluate(([want, x, y, type]) => new Promise((res) => { const t0 = performance.now(); (function tick() {
    const o = document.querySelector('#ljBoard .over'), s = o ? o.getAttribute('data-ljbdrop') : null;
    if (s === want || performance.now() - t0 > 6000) { window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, pointerType: type, clientX: x, clientY: y })); return res(s); }
    requestAnimationFrame(tick); })(); }), [want, end.x, end.y, type]);
  await sleep(300);
  await cdp.detach().catch(() => {});
  return { during, over };
};

for (const desk of [false, true]) {
  const W = desk ? 'desk' : 'phone';
  const { browser, page } = await boot('theo', { instr: false, seed: SEED, desktop: desk });
  try {
    await T(W + ': open', async () => {
      await page.evaluate(() => { try { localStorage.removeItem('cr-lj-view'); localStorage.setItem('cardinal.theme.rb', '0'); } catch (e) {} document.documentElement.removeAttribute('data-theme'); hideAllViews(); openLeadsView(); }); await sleep(1500);
      const s0 = await state(page);
      ok(!s0.noBoard && s0.hidden === true && s0.listVis && s0.pressed.join() === 'list', W + ': Leads & Jobs opens on the List, with a List / Board switch', s0);
      await page.click('#ljVw [data-ljvw="board"]'); await sleep(400);
      const s = await state(page);
      ok(s.mode && !s.hidden && !s.listVis && s.pressed.join() === 'board', W + ': Board shows the board and hides the list', { mode: s.mode, hidden: s.hidden, listVis: s.listVis });
      ok(JSON.stringify(s.stages) === JSON.stringify(['Lead', 'Prospect', 'OnHold', 'Approved', 'Scheduled', 'Completed', 'Invoiced']), W + ': seven columns, Lead to Invoiced; Closed and Lost are not columns', s.stages);
      const lead = s.cols.find(c => c.s === 'Lead');
      ok(lead && lead.ids.includes('K1') && lead.ids.includes('K2') && String(lead.n) === lead.h, W + ': a job sits in its stage\'s column and the count matches', lead);
      ok(!s.cols.some(c => c.ids.includes('K5')) && !s.stripVis, W + ': a Lost job is not on the board, and the Closed/Lost strip is hidden until a drag', s.stripVis);
      const total = await page.evaluate(() => ljSorted(cacheProjects.filter(ljMatches)).filter(p => ['Closed', 'Lost'].indexOf(normStage(p.stage)) === -1).length);
      ok(s.cards === total && total >= 5, W + ': the board holds exactly the list\'s jobs (' + total + ')', s.cards);
      const geo = await page.evaluate(() => { const c = document.querySelector('.ljbcol'), k = document.querySelector('.ljbcard'), sw = document.querySelector('#ljVw button'), t = document.querySelector('.ljbtab');
        const m = [...document.querySelectorAll('#ljBoard *')].map(e => parseFloat(getComputedStyle(e).fontSize)).filter(Boolean);
        return { col: Math.round(c.getBoundingClientRect().width), vw: innerWidth, card: Math.round(k.getBoundingClientRect().height), sw: Math.round(sw.getBoundingClientRect().height), tab: Math.round(t.getBoundingClientRect().height), minFont: Math.min.apply(null, m),
          over: document.documentElement.scrollWidth > innerWidth + 1, money: /\$\s?\d/.test(document.getElementById('ljBoard').innerText) }; });
      ok(geo.sw >= 44 && geo.tab >= 44 && geo.card >= 44 && geo.minFont >= 11, W + ': 44px controls, nothing under 11px', geo);
      ok(!geo.over && !geo.money, W + ': the page does not scroll sideways, and no dollar amount is on a card', geo);
      if (!desk) ok(geo.col > geo.vw * 0.6 && geo.col < geo.vw, W + ': one column nearly fills the phone, the next peeks in', geo);
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'kb_app_' + W + '_dark.png') }); }
    });
    await T(W + ': search', async () => {
      await page.fill('#ljSearch', 'Maple'); await sleep(500);
      const s = await state(page);
      ok(s.cards === 1 && s.cols.find(c => c.s === 'Lead').ids.join() === 'K1', W + ': the search box filters the board', s.cols.map(c => c.n));
      await page.fill('#ljSearch', ''); await sleep(500);
    });
    await T(W + ': drag, cancel', async () => {
      const r = await drag(page, '.ljbcard[data-lj="K4"]', '.ljbcol[data-ljbdrop="Scheduled"]', !desk);
      ok(r.during.drag && r.during.ghost && r.over === 'Scheduled', W + ': ' + (desk ? 'a mouse drag' : 'press and hold') + ' picks the card up and the column under it lights', r);
      const s = await state(page);
      ok(/^Move Sample Spruce to Scheduled\?$/.test(s.ask), W + ': dropping asks "Move Sample Spruce to Scheduled?"', s.ask);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'kb_app_' + W + '_ask.png') });
      await page.click('.ljbask button[data-a="0"]'); await sleep(300);
      ok(await stageOf(page, 'K4') === 'Approved' && !(await state(page)).ask, W + ': Cancel leaves the job where it was');
    });
    await T(W + ': drag, move', async () => {
      const n0 = log.length;
      await drag(page, '.ljbcard[data-lj="K4"]', '.ljbcol[data-ljbdrop="Scheduled"]', !desk);
      await page.click('.ljbask button.go'); await sleep(900);
      const s = await state(page);
      ok(await stageOf(page, 'K4') === 'Scheduled' && s.cols.find(c => c.s === 'Scheduled').ids.includes('K4') && !s.cols.find(c => c.s === 'Approved').ids.includes('K4'), W + ': Move saves the stage and the card is in its new column', s.cols.map(c => c.s + ':' + c.n));
      const since = await page.evaluate(() => { const p = cacheProjects.find(x => x.id === 'K4'); try { return !!JSON.parse(p.checklist || '{}').t_Scheduled; } catch (e) { return false; } });
      ok(since, W + ': it went through setStage() (the stage stamp is written)');
      ok(!(await state(page)).stripVis && !(await page.evaluate(() => document.getElementById('leadsView').classList.contains('ljdrag'))), W + ': nothing is left in the dragging state');
    });
    await T(W + ': the Lost strip', async () => {
      await page.evaluate(() => { const p = cacheProjects.find(x => x.id === 'K2'); window.__lost0 = p.stage; });
      const a = await center(page, '.ljbcard[data-lj="K2"]');
      await page.evaluate(([x, y, touch]) => { document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, pointerType: touch ? 'touch' : 'mouse', clientX: x, clientY: y, button: 0 })); }, [a.x, a.y, !desk]);
      if (!desk) await sleep(450); else await page.evaluate(([x, y]) => window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 9, pointerType: 'mouse', clientX: x + 14, clientY: y + 3 })), [a.x, a.y]);
      const st = await page.evaluate(() => { const z = document.querySelector('.ljbstrip [data-ljbdrop="Lost"]'), r = z.getBoundingClientRect(); return { vis: r.width > 0 && r.height >= 44, x: r.left + r.width / 2, y: r.top + r.height / 2, top: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === z }; });
      ok(st.vis && st.top, W + ': while dragging, Closed and Lost appear along the bottom, on top of everything', st);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'kb_app_' + W + '_drag.png') });
      await page.evaluate(([x, y]) => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 9, clientX: x, clientY: y })); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, clientX: x, clientY: y })); }, [st.x, st.y]); await sleep(300);
      ok(/to Lost\?$/.test((await state(page)).ask), W + ': dropping on Lost asks first', (await state(page)).ask);
      await page.click('.ljbask button[data-a="0"]'); await sleep(200);
    });
    await T(W + ': tap', async () => {
      await page.click('.ljbcard[data-lj="K1"]'); await sleep(900);
      const cur = await page.evaluate(() => (window.currentProject || (typeof currentProject !== 'undefined' ? currentProject : null) || {}).id);
      ok(cur === 'K1', W + ': a tap on a card opens that job', cur);
    });
    await T(W + ': light', async () => {
      await page.evaluate(() => { hideAllViews(); localStorage.setItem('cardinal.theme.rb', '1'); document.documentElement.setAttribute('data-theme', 'rb-light'); openLeadsView(); }); await sleep(1500);
      const c = await page.evaluate(() => {
        const lum = (s) => { const m = s.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
        const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        const k = document.querySelector('.ljbcard'), cs = (e) => getComputedStyle(e);
        return { view: document.getElementById('leadsView').classList.contains('ljboard'), nm: +cr(cs(k.querySelector('.nm')).color, cs(k).backgroundColor).toFixed(2), ad: +cr(cs(k.querySelector('.ad')).color, cs(k).backgroundColor).toFixed(2),
          ag: +cr(cs(k.querySelector('.ag')).color, cs(k).backgroundColor).toFixed(2), cp: +cr(cs(k.querySelector('.cp')).color, cs(k.querySelector('.cp')).backgroundColor).toFixed(2),
          h: +cr(cs(document.querySelector('.ljbh')).color, cs(document.querySelector('.ljbcol')).backgroundColor).toFixed(2), bg: cs(k).backgroundColor }; });
      ok(c.view, W + ': the Board choice is remembered when the screen is reopened');
      ok(c.bg === 'rgb(255, 255, 255)' && Math.min(c.nm, c.ad, c.ag, c.cp, c.h) >= 4.5, W + ': light theme: white cards, every ink 4.5:1 or better', c);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'kb_app_' + W + '_light.png') });
      await page.evaluate(() => { localStorage.setItem('cardinal.theme.rb', '0'); document.documentElement.removeAttribute('data-theme'); renderLeadsView(); }); await sleep(1500);
      const d = await page.evaluate(() => {
        const lum = (s) => { const m = s.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
        const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        const k = document.querySelector('.ljbcard'), cs = (e) => getComputedStyle(e);
        return { nm: +cr(cs(k.querySelector('.nm')).color, cs(k).backgroundColor).toFixed(2), ad: +cr(cs(k.querySelector('.ad')).color, cs(k).backgroundColor).toFixed(2), cp: +cr(cs(k.querySelector('.cp')).color, cs(k.querySelector('.cp')).backgroundColor).toFixed(2) }; });
      ok(Math.min(d.nm, d.ad, d.cp) >= 4.5, W + ': dark theme: every ink 4.5:1 or better', d);
    });
    const errs = log.filter(l => /^PAGEERROR/.test(l));
    ok(errs.length === 0, W + ': no page errors', errs.slice(0, 2));
    log.length = 0;
  } finally { await browser.close(); }
}
const src = fs.readFileSync(INDEX, 'utf8');
const blk = src.slice(src.indexOf('/* ---- 1548: the Board view'), src.indexOf('/* ---- sheets ---- */'));
ok(blk.length > 500 && /await setStage\(p\.id, stage\)/.test(blk) && !/pdb\.update|\.from\(/.test(blk), 'source: the board saves through setStage() and has no database write of its own');
ok(blk.length > 500 && !/style\.overflow|MutationObserver/.test(blk), 'source: no scroll-lock writer and no observer added');
console.log(fails.length ? `\nGATE 1548 RED — ${pass} passed, ${fails.length} failed` : `\nGATE 1548 GREEN — ${pass} passed, 0 failed`);
process.exit(fails.length ? 1 : 0);
