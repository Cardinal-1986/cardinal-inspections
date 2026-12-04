import * as GENV from './gate_env.mjs';
/* gate_1508 — Ideas: the quick idea inbox and the board by stage (cr-idea-script).
 *   A  phone, a sales rep: Menu -> Daily has Ideas and it opens the screen
 *   B  the rep saves an idea: one ideas insert under their own address, stage wonder, no owner;
 *      it is drawn in the Inbox
 *   C  on an idea the rep does not own, nothing can be moved
 *   D  on an idea the rep owns, the forward button writes the next stage (and stage_at), and
 *      the person who saved it gets a push linking #ideas
 *   E  desktop, Theo: Tools -> Ideas opens; all six stages show side by side; giving the inbox
 *      idea an owner and a date writes both and pushes the new owner
 *   F  ink: every text in the screen clears 4.5:1 against its ground, dark AND light
 *   G  it never touches the global scroll lock; #ideas/new opens it with the box focused
 *   H  no page errors from the module
 * The mock has no RLS: who may SEE an inbox idea is ideas.sql's job, not this file's.
 * Arg: [index.html] -> negative control (1505 must go RED). */
process.env.APPFILE = process.argv[2] || GENV.APP;
const { boot, log } = await import('./gate_1403_lib.mjs');
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 240000);
let pass = 0, fail = 0;
const ok = (c, m, d = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + m + (d ? '  → ' + d : '')); c ? pass++ : fail++; };
const SEED = `(function(){ var iso=function(d){ return new Date(Date.now()+d*864e5).toISOString(); };
  var day=function(d){ var x=new Date(Date.now()+d*864e5); return x.getFullYear()+'-'+('0'+(x.getMonth()+1)).slice(-2)+'-'+('0'+x.getDate()).slice(-2); };
  window.__SEED__.ideas = [
  { id:'i1', created_at:iso(-2), created_by:'theo@cardinalrenovations.net', body:'Text the client a photo of the finished roof', stage:'wonder', owner:null, due_on:null, note:null, stage_at:iso(-2), updated_at:iso(-2) },
  { id:'i2', created_at:iso(-9), created_by:'theo@cardinalrenovations.net', body:'A referral card left at every finished job', stage:'invention', owner:'rep@cardinalrenovations.net', due_on:day(-1), note:'Drafting the card', stage_at:iso(-5), updated_at:iso(-5) },
  { id:'i3', created_at:iso(-4), created_by:'theo@cardinalrenovations.net', body:'Monthly crew lunch', stage:'galvanizing', owner:'curtis@cardinalrenovations.net', due_on:null, note:null, stage_at:iso(-1), updated_at:iso(-1) } ];
})();`;
const open = p => p.evaluate(() => { const e = document.getElementById('cr-idea'); return !!e && e.classList.contains('open'); });
const tryClick = async (p, sel, why) => { try { await p.click(sel, { timeout: 4000 }); return true; } catch (e) { ok(false, why + ' — could not click ' + sel); return false; } };
const writes = p => p.evaluate(() => (window.__WRITES__ || []).filter(x => x.table === 'ideas'));

/* ---- A–D, G: the rep on a phone ---- */
{
  const { browser, page } = await boot('rep', { instr: false, seed: SEED });
  try {
    const ov0 = await page.evaluate(() => document.body.style.overflow);
    await page.evaluate(() => document.getElementById('navBtn').click()); await page.waitForTimeout(500);
    await page.evaluate(() => { const h = document.querySelector('#navMenu [data-crsec="daily"]'); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); });
    await page.waitForTimeout(400);
    const row = await page.$('#navMenu .navopt[data-nav="ideas"]');
    ok(!!row && await row.isVisible(), 'A  Menu -> Daily has an Ideas row');
    if (row) await row.click();
    await page.waitForTimeout(800);
    ok(await open(page), 'A  tapping it opens the Ideas screen');
    await page.fill('#idNew', 'Magnet signs for the crew trucks').catch(() => ok(false, 'B  no #idNew box'));
    if (await tryClick(page, '#cr-idea [data-id="add"]', 'B')) {
      await page.waitForTimeout(900);
      const w = (await writes(page)).filter(x => x.op === 'insert');
      const r = w[0] && w[0].payload || {};
      ok(w.length === 1, 'B  exactly one ideas insert', String(w.length));
      ok(r.created_by === 'rep@cardinalrenovations.net' && r.stage === 'wonder' && !r.owner && r.body === 'Magnet signs for the crew trucks',
         'B  the row is the rep\'s own, in the inbox, unowned', JSON.stringify(r).slice(0, 200));
      ok(await page.evaluate(() => /Magnet signs/.test(document.querySelector('#cr-idea .id-col[data-col="wonder"]').textContent)), 'B  it is drawn in the Inbox');
    }
    /* C: Curtis's idea in Rally */
    await tryClick(page, '#cr-idea [data-id="view"][data-v="galvanizing"]', 'C');
    if (await tryClick(page, '#cr-idea .id-item[data-rid="i3"] [data-id="toggle"]', 'C')) {
      await page.waitForTimeout(200);
      ok(await page.evaluate(() => { const c = document.querySelector('#cr-idea .id-item[data-rid="i3"]');
        return !!c && !c.querySelector('[data-id="move"]') && /Only the office/.test(c.textContent); }), 'C  a rep cannot move an idea they do not own');
    }
    /* D: the rep's own idea in Solution */
    await tryClick(page, '#cr-idea [data-id="view"][data-v="invention"]', 'D');
    if (await tryClick(page, '#cr-idea .id-item[data-rid="i2"] [data-id="toggle"]', 'D')) {
      ok(await page.evaluate(() => !document.querySelector('#cr-idea #idOwn')), 'D  the owner gets no owner picker (office only)');
      log.length = 0;
      await tryClick(page, '#cr-idea .id-item[data-rid="i2"] .fwd', 'D');
      await page.waitForTimeout(900);
      const u = (await writes(page)).filter(x => x.op === 'update');
      const p = u[0] && u[0].payload || {};
      ok(u.length === 1 && p.stage === 'discernment' && !!p.stage_at, 'D  forward writes the next stage and stage_at', JSON.stringify(p).slice(0, 160));
      const api = log.filter(l => /\/api\/notify/.test(l) && /moved to Gut-check/.test(l));
      ok(api.length === 1 && /theo@/.test(api[0]) && /#ideas/.test(api[0]), 'D  the person who saved it is pushed, linking #ideas', (api[0] || 'none').slice(0, 160));
      if (!api.length) console.log('DEBUG log:', log.slice(0, 8).join(' || ').slice(0, 900));
    }
    await tryClick(page, '#cr-idea [data-id="close"]', 'G');
    ok(!(await open(page)), 'G  Close closes it');
    ok(await page.evaluate(o => document.body.style.overflow === o, ov0), 'G  the global scroll lock is untouched');
    await page.evaluate(() => { history.replaceState(null, '', '#h'); location.hash = '#ideas/new'; });
    await page.waitForTimeout(1400);
    ok(await open(page) && await page.evaluate(() => document.activeElement && document.activeElement.id === 'idNew'), 'G  #ideas/new opens it with the box focused');
    await page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/ideas_phone.png' : 'ideas_phone_tmp.png' }).catch(() => {});
    const errs = log.filter(l => /PAGEERROR/.test(l) && /idea/i.test(l));
    ok(!errs.length, 'H  no page errors (rep)', errs.join(' | ').slice(0, 200));
  } catch (e) { ok(false, 'rep run crashed', e.message.split('\n')[0].slice(0, 160)); }
  finally { await browser.close(); }
}

/* ---- E, F: Theo on a desktop ---- */
{
  log.length = 0;
  const { browser, page } = await boot('theo', { instr: false, desktop: true, seed: SEED });
  try {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.hover('#crBanner .cbdd[data-dd="tools"]').catch(() => {});
    await page.evaluate(() => { const d = document.querySelector('#crBanner .cbdd[data-dd="tools"]'); if (d) d.classList.add('open'); });
    const item = await page.$('#crBanner .cbi[data-go="ideas"]');
    ok(!!item && await item.isVisible(), 'E  Tools lists Ideas');
    if (item) await item.click(); else await page.evaluate(() => window.CardinalIdeas && window.CardinalIdeas.open());
    await page.waitForTimeout(900);
    ok(await open(page), 'E  it opens');
    ok(await page.evaluate(() => [...document.querySelectorAll('#cr-idea .id-board.wide .id-col')].filter(c => c.offsetParent).length === 6),
       'E  all six stages show side by side on a wide screen');
    if (await tryClick(page, '#cr-idea .id-item[data-rid="i1"] [data-id="toggle"]', 'E')) {
      await page.selectOption('#idOwn', 'curtis@cardinalrenovations.net').catch(() => ok(false, 'E  no owner picker'));
      await page.fill('#idDue', '2026-12-20').catch(() => ok(false, 'E  no date box'));
      await tryClick(page, '#cr-idea .id-item[data-rid="i1"] [data-id="save"]', 'E');
      await page.waitForTimeout(900);
      const u = (await writes(page)).filter(x => x.op === 'update');
      const p = u[0] && u[0].payload || {};
      ok(u.length === 1 && p.owner === 'curtis@cardinalrenovations.net' && p.due_on === '2026-12-20', 'E  owner and date are written', JSON.stringify(p).slice(0, 180));
      const api = log.filter(l => /\/api\/notify/.test(l) && /An idea is yours now/.test(l));
      ok(api.length === 1 && /curtis@/.test(api[0]) && /#ideas/.test(api[0]), 'E  the new owner is pushed', (api[0] || 'none').slice(0, 160));
    }
    await page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/ideas_desktop.png' : 'ideas_desktop_tmp.png' }).catch(() => {});
    /* F: open a card so the editor is drawn too */
    await page.click('#cr-idea .id-item[data-rid="i2"] [data-id="toggle"]').catch(() => {});
    await page.waitForTimeout(200);
    for (const theme of ['dark', 'light']) {
      const worst = await page.evaluate(th => {
        if (th === 'light') document.documentElement.setAttribute('data-theme', 'rb-light'); else document.documentElement.removeAttribute('data-theme');
        const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
        const L = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        const ground = el => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > .9)) return c; } return [0, 0, 0]; };
        let min = 99, at = '', n = 0;
        document.querySelectorAll('#cr-idea .id-sheet *').forEach(e => {
          if (!e.offsetParent || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
          n++; const r = ratio(rgb(getComputedStyle(e).color), ground(e));
          if (r < min) { min = r; at = (e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 24) + '"'; }
        });
        return { min: Math.round(min * 100) / 100, at, n };
      }, theme);
      ok(worst.n >= 15 && worst.min >= 4.5, 'F  ' + theme + ': every label clears 4.5:1', JSON.stringify(worst));
    }
    await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
    const errs = log.filter(l => /PAGEERROR/.test(l) && /idea/i.test(l));
    ok(!errs.length, 'H  no page errors (Theo)', errs.join(' | ').slice(0, 200));
  } catch (e) { ok(false, 'theo run crashed', e.message.split('\n')[0].slice(0, 160)); }
  finally { await browser.close(); }
}
console.log((fail ? 'RED' : 'GREEN') + `  ${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
