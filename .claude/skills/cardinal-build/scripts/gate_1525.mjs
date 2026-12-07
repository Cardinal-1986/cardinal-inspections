/*
 * Build 1525 gate - Perch, one tap from the CRM header (#cr-hd2-perch).
 * Boots the REAL index.html in Chromium on the recording mock (made-up job) and proves, at 390 and 1440:
 *   A  the button is in the header bar on Home and on a client profile, visible, the topmost thing under its centre
 *   B  hit area >= 44x44 (gate_1206's floor), named "Open Perch"
 *   C  a click goes to /perch/ on Home and /perch/?p=<id> on a client (same tab: no target)
 *   D  icon ink against its composited ground >= 4.5:1 in dark and light (rb-light), in Retail, Claims and Community
 *   E  the title still fits beside it at 390 (no clipped portal name) in all three CRMs
 *   F  it is not on screen on the customer-facing views (the Showcase, OC Colors, the Appointment, Why Cardinal)
 *   G  a phone in a browser tab: the light/dark switch steps out of the bar so the portal name fits (installed app keeps it)
 *   node gate_1525.mjs [index.html] [--shots DIR]     node gate_1525.mjs index_1524.html  -> RED
 */
import { createRequire } from 'module';
import { readFileSync, mkdirSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || 'C:/Users/kpkor/AppData/Local/CardinalTools/pw/node_modules/playwright-core');
const args = process.argv.slice(2);
const FILE = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots') || 'index.html';
const SHOTS = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const APP_HTML = readFileSync(FILE, 'utf8');
const MOCK = readFileSync(new URL('./e2e_mock_supa.js', import.meta.url), 'utf8');
const EXE = process.env.PW_CHROMIUM || 'C:/Users/kpkor/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const SEED = {
  team_profiles: [{ email: 'theo@cardinalrenovations.net', name: 'Theo', role: 'admin' }],
  projects: [{ id: 'p1', name: 'Test Homeowner', address: '100 Test Lane, Dayton OH', stage: 'Approved' }],
};
let pass = 0, fail = 0;
const ok = (c, l, extra) => { if (c) { pass++; console.log('  PASS ' + l); } else { fail++; console.log('  FAIL ' + l + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); } };
const wait = (p, ms) => p.waitForTimeout(ms);
const timer = setTimeout(() => { console.log('GATE TIMEOUT'); process.exit(2); }, 240000);
console.log('artifact : ' + FILE);

const INK = `window.__ink = function(el){
  function parse(v){ var m = v && v.match(/rgba?\\(([^)]+)\\)/); if(!m) return null; var p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r:p[0], g:p[1], b:p[2], a: p.length > 3 ? p[3] : 1 }; }
  function lin(v){ v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); }
  function lum(c){ return 0.2126*lin(c.r)+0.7152*lin(c.g)+0.0722*lin(c.b); }
  function over(t, b){ var a = t.a; return { r:t.r*a+b.r*(1-a), g:t.g*a+b.g*(1-a), b:t.b*a+b.b*(1-a), a:1 }; }
  var stack = [], e = el, stops = [];
  while (e && e.nodeType === 1) { var cs = getComputedStyle(e);
    var bi = cs.backgroundImage; if (bi && bi !== 'none') (bi.match(/rgba?\\([^)]+\\)/g) || []).forEach(function(s){ var c = parse(s); if (c && c.a > 0.5) stops.push(c); });
    var c = parse(cs.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 0.99) break; }
    if (stops.length) break; e = e.parentElement; }
  var base = { r:255, g:255, b:255, a:1 }; var bb = parse(getComputedStyle(el.ownerDocument.body).backgroundColor); if (bb && bb.a > 0.99) base = bb;
  var solid = stack.length ? stack.reduceRight(function(acc, c){ return over(c, acc); }, base) : base;
  var gs = stops.length ? stops.map(function(s){ return over(s, solid); }) : [solid];
  var fg = parse(getComputedStyle(el).color);
  return Math.min.apply(null, gs.map(function(g){ var f = over(fg, g), x = lum(f), y = lum(g); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); }));
};`;

async function boot(w, light) {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e.message || e)));
  await page.route('**/*', async route => {
    const url = route.request().url(), rt = route.request().resourceType();
    if (url === 'https://app.cardinalroster.com/') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: APP_HTML });
    if (url.includes('@supabase/supabase-js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
    if (url.includes('chart.js') || url.includes('papaparse')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.Chart=function(){};window.Papa={parse:()=>({data:[]}),unparse:()=>""};' });
    if (url.startsWith('https://app.cardinalroster.com/api/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    if (rt === 'font' || rt === 'media' || rt === 'stylesheet') return route.abort();
    if (url.startsWith('https://app.cardinalroster.com/')) return route.fulfill({ status: 200, body: '' });
    if (url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  await page.addInitScript(([seed, lt]) => { window.__SEED__ = seed; try { localStorage.setItem('cardinal.theme.rb', lt ? '1' : '0'); } catch (e) {} }, [SEED, !!light]);
  await page.addInitScript(MOCK);
  await page.addInitScript(INK);
  await page.goto('https://app.cardinalroster.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window.cacheProjects || []).length && document.getElementById('cr-hd2-bar'), { timeout: 25000 });
  await wait(page, 2500);
  const th = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  if ((th === 'rb-light') !== !!light) throw new Error('theme mismatch: wanted ' + (light ? 'light' : 'dark') + ', got ' + th);
  return { browser, page, errs };
}

/* the button's state: in the bar, visible, topmost at its centre, hit box, name, ink */
const STATE = () => {
  const b = document.getElementById('cr-hd2-perch');
  if (!b) return { exists: false };
  const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const h1 = document.querySelector('#cr-hd2-mid #brandTitle h1');
  return { exists: true, inBar: !!b.closest('#cr-hd2-bar') && !!b.closest('header.site'), shown: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0,
    onTop: !!top && (top === b || b.contains(top)), w: Math.round(r.width), h: Math.round(r.height), name: b.getAttribute('aria-label'), title: b.title, target: b.target || '',
    bg: cs.backgroundColor, svg: !!b.querySelector('svg'), ink: Math.round(window.__ink(b) * 100) / 100, crm: document.body.dataset.crmHead || document.body.dataset.crm,
    clip: h1 ? h1.scrollWidth - h1.clientWidth : null, h1: h1 ? h1.textContent.trim() : null };
};
/* click it the way a person does and record where it would go, without leaving the page */
const CLICK = async page => page.evaluate(() => {
  const b = document.getElementById('cr-hd2-perch'); if (!b) return null;
  let to = null; const stop = e => { if (e.target.closest && e.target.closest('#cr-hd2-perch')) { to = new URL(b.href, location.href); e.preventDefault(); } };
  window.addEventListener('click', stop); b.click(); window.removeEventListener('click', stop);
  return to ? to.pathname + to.search : null;
});
const showCrm = (page, c) => page.evaluate(c => { try { if (c === 'community') window.CardinalCommunityHub.show(); else if (c === 'insurance') window.showCardinalTruth(); else window.showHome(); } catch (e) {} }, c);

for (const w of [390, 1440]) {
  for (const light of [false, true]) {
    const tn = light ? 'light' : 'dark';
    let ctx;
    try {
      ctx = await boot(w, light);
      const { page, errs } = ctx;
      if (w === 390) await page.evaluate(() => document.body.classList.add('standalone'));   /* 1525b: phones use the installed app */
      console.log(`-- ${w}px ${tn}`);
      /* A-E on Home in each CRM */
      for (const c of ['retail', 'insurance', 'community']) {
        await showCrm(page, c); await wait(page, 1800);
        const s = await page.evaluate(STATE);
        ok(s.exists && s.inBar && s.shown && s.onTop, `A  ${w} ${tn} ${c} home: the Perch button is in the header, on screen, on top`, s);
        ok(s.w >= 44 && s.h >= 44 && s.name === 'Open Perch' && s.title === 'Open Perch' && s.svg && s.target === '', `B  ${w} ${tn} ${c}: 44px+ hit area, named Open Perch, drawn icon, same tab`, s);
        ok(s.ink >= 4.5, `D  ${w} ${tn} ${c}: icon ink ${s.ink}:1 on its composited ground (>= 4.5)`, s);
        ok(s.bg === 'rgb(201, 162, 39)', `H  ${w} ${tn} ${c}: the Perch button is gold (1525c, Theo: "more noticeable")`, s.bg);
        if (w === 390) ok(s.clip !== null && s.clip <= 0, `E  390 ${tn} ${c}: the title "${s.h1}" is not clipped beside it`, s);
        if (c === 'retail') {
          const to = await CLICK(page);
          ok(to === '/perch/', `C  ${w} ${tn} home: the click goes to /perch/`, to);
          if (SHOTS && !light) await page.screenshot({ path: `${SHOTS}/${w}_home.png` });
          if (SHOTS && light && w === 1440) await page.screenshot({ path: `${SHOTS}/1440_home_light.png` });
        }
      }
      /* G: the light/dark switch, browser tab vs the installed app */
      if (w === 390) {
        const DT = () => { const d = document.getElementById('cr-dark-toggle'); return !!d && !!d.closest('#cr-hd2-bar') && getComputedStyle(d).display !== 'none' && d.getBoundingClientRect().width > 0; };
        for (const c of ['retail', 'insurance', 'community']) {
          await showCrm(page, c); await wait(page, 1500);
          const g = await page.evaluate(STATE); const dt = await page.evaluate(DT);
          ok(dt && g.shown && g.onTop && g.clip <= 0, `G  390 ${tn} installed app ${c}: switch and Perch both in the bar, "${g.h1}" not clipped`, { dt, g });
        }
        await page.evaluate(() => document.body.classList.remove('standalone')); await wait(page, 600);
        for (const c of ['retail', 'insurance', 'community']) {
          await showCrm(page, c); await wait(page, 1500);
          const g = await page.evaluate(STATE); const dt = await page.evaluate(DT);
          ok(dt && !g.shown && g.clip <= 0, `G  390 ${tn} browser tab ${c}: build 1339's light/dark switch stays in the bar, Perch steps out (the menu row), "${g.h1}" not clipped`, { dt, g });
        }
        await page.evaluate(() => document.body.classList.add('standalone')); await showCrm(page, 'retail'); await wait(page, 1200);
      }
      /* a client profile */
      await page.evaluate(() => { window.showHome(); window.openProject('p1'); }); await wait(page, 2000);
      const s = await page.evaluate(STATE);
      const pv = await page.evaluate(() => getComputedStyle(document.getElementById('projectView')).display !== 'none' && currentProject && currentProject.id);
      ok(pv === 'p1' && s.exists && s.inBar && s.shown && s.onTop && s.w >= 44 && s.h >= 44, `A  ${w} ${tn} client profile: the button is in the header, on top, 44px+`, s);
      const to = await CLICK(page);
      ok(to === '/perch/?p=p1', `C  ${w} ${tn} client profile: the click opens this client in Perch (/perch/?p=p1)`, to);
      if (SHOTS && !light && w === 390) await page.screenshot({ path: `${SHOTS}/390_client.png` });
      /* back home: the client is gone from the link */
      /* 1525b: another screen after a client (currentProject outlives the profile) - the link is Perch's home */
      await page.evaluate(() => window.showCardinalTruth()); await wait(page, 1500);
      ok(await CLICK(page) === '/perch/', `C  ${w} ${tn} on the Insurance hub after a client, the link is Perch's home (not the last client)`);
      await page.evaluate(() => window.showHome()); await wait(page, 1200);
      ok(await CLICK(page) === '/perch/', `C  ${w} ${tn} back on Home the link is Perch's home again`);
      /* F: customer-facing screens */
      if (!light) {
        for (const [nm, fn] of [['Showcase', () => window.CardinalShowcase.open()], ['Appointment', () => window.CardinalAppointment.open()], ['Why Cardinal', () => window.CardinalWhy.open()], ['OC Colors', () => window.CardinalColors.open()]]) {
          await page.evaluate(() => window.showHome()); await wait(page, 800);
          const opened = await page.evaluate(fn).then(() => true, e => String(e.message || e)); await wait(page, 1800);
          const f = await page.evaluate(STATE);
          ok(opened === true && f.exists && !(f.shown && f.onTop), `F  ${w} ${nm} (customer-facing): the Perch button is not on screen`, { opened, f });
          await page.keyboard.press('Escape'); await wait(page, 400);
          await page.evaluate(nm => { try { if (nm === 'Showcase') window.CardinalShowcase.close(); else if (nm === 'Appointment') window.CardinalAppointment.abandon ? window.CardinalAppointment.abandon() : window.CardinalAppointment.close(); else if (nm === 'OC Colors') window.CardinalColors.close(); else window.CardinalWhy.close(); } catch (e) {} }, nm);
          await wait(page, 600);
        }
      }
      ok(errs.length === 0, `${w} ${tn}: no page errors`, errs.slice(0, 3));
    } catch (e) { fail++; console.log('  FAIL harness threw: ' + String(e.message || e).split('\n')[0]); }
    if (ctx) await ctx.browser.close();
  }
}
clearTimeout(timer);
console.log(`\n${pass} passed, ${fail} failed`);
console.log(fail ? 'RED' : 'GREEN');
process.exit(fail ? 1 : 0);
