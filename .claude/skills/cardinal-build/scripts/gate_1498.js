// jsdom gate for build 1498: Street View covers for leads. Boots the REAL file.
// Made-up names and addresses only. Usage: NODE_PATH=<jsdom> node gate_1498.js <index.html>  (1497 must go RED, not crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
function builder() {
  const b = { select() { return b; }, order() { return b; }, limit() { return b; }, eq() { return b; }, single() { return b; },
    then(res, rej) { return Promise.resolve({ data: [], error: null }).then(res, rej); } };
  return b;
}
const supa = { from: builder, storage: { from: () => ({}) }, auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } };
const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://app.cardinalroster.com/', virtualConsole: vc, pretendToBeVisual: true,
  beforeParse(w) {
    Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { return this.parentNode; } });
    Object.defineProperty(w, 'supa', { value: supa, writable: false });
    Object.defineProperty(w, 'sb', { value: supa, writable: false });
    w.scrollTo = () => {};
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    w.fetch = async (u) => String(u).indexOf('/api/config') !== -1
      ? { ok: true, json: async () => ({ googleMapsKey: 'TESTKEY' }) }
      : { ok: false, json: async () => ({}) };
  }
});
const w = dom.window;
let fails = 0, passes = 0;
const check = (l, ok, d) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 300) : '')); ok ? passes++ : fails++; };
const tick = ms => new Promise(r => setTimeout(r, ms));
setTimeout(async () => {
  try {
    const SV = w.CardinalStreetView;
    check('S0 CardinalStreetView exists', SV && typeof SV.hydrate === 'function' && typeof SV.hero === 'function');
    if (!SV) throw new Error('module missing');
    const NEW = { id: 'p1', name: 'Pat Sample', address: '100 Example St, Dayton, OH 45400', created_at: '2026-10-01T09:00:00-04:00', stage: 'Lead' };
    const OLD = { id: 'p2', name: 'Old Lead', address: '200 Example St, Dayton, OH 45400', created_at: '2026-09-30T20:00:00-04:00', stage: 'Lead' };
    const NOADDR = { id: 'p3', name: 'No Address', address: '', created_at: '2026-11-20T10:00:00-05:00', stage: 'Lead' };
    const BAD = { id: 'p4', name: 'X', address: '1 "><img src=x onerror=window.__pw=1> Rd', created_at: '2026-11-21T10:00:00-05:00' };
    // S1-S3 the one rule
    check('S1 a lead from 1 Oct on, with an address, gets Street View', SV.eligible(NEW) === true);
    check('S2 a lead from before 1 Oct keeps its letter', SV.eligible(OLD) === false);
    check('S3 a lead with no address gets nothing', SV.eligible(NOADDR) === false);
    // S4 escaping
    const t = SV.thumb(BAD);
    const box = w.document.createElement('div'); box.innerHTML = t;
    check('S4 a hostile address is an attribute, never markup', box.querySelectorAll('img').length === 1 && !box.querySelector('img[onerror]') && w.__pw !== 1, t);
    check('S5 no <img> before the key: nothing is fetched in markup', /data-cr-sv=/.test(SV.thumb(NEW)) && !/ src=/.test(SV.thumb(NEW)));
    // S6-S10 hydrate: Street View first, then satellite once, then the letter
    const host = w.document.createElement('div'); host.className = 'pcini cr-sv-host';
    host.innerHTML = 'P' + SV.thumb(NEW); w.document.body.appendChild(host);
    SV.hydrate(host); await tick(60);
    const img = host.querySelector('img');
    const src1 = img.getAttribute('src') || '';
    check('S6 Street View URL: the address, outdoor only, 404 when there is none, the key', /^https:\/\/maps\.googleapis\.com\/maps\/api\/streetview\?/.test(src1) &&
      src1.indexOf('location=' + encodeURIComponent(NEW.address)) !== -1 && /source=outdoor/.test(src1) && /return_error_code=true/.test(src1) && /key=TESTKEY/.test(src1), src1);
    check('S7 the photo is hidden until it arrives', !img.classList.contains('on') && !host.classList.contains('cr-sv-has'));
    img.dispatchEvent(new w.Event('error')); await tick(5);
    const src2 = img.getAttribute('src') || '';
    check('S8 no Street View: falls back to the satellite view once', /maps\/api\/staticmap\?/.test(src2) && /maptype=satellite/.test(src2) && img.getAttribute('data-sv-state') === 'sat', src2);
    img.dispatchEvent(new w.Event('error')); await tick(5);
    check('S9 no satellite either: the letter stays, nothing else is tried', img.getAttribute('data-sv-state') === 'none' && img.getAttribute('src') === src2 && !img.classList.contains('on'));
    const host2 = w.document.createElement('div'); host2.className = 'pcini cr-sv-host'; host2.innerHTML = 'P' + SV.thumb(NEW); w.document.body.appendChild(host2);
    SV.hydrate(host2); await tick(30);
    const img2 = host2.querySelector('img'); img2.dispatchEvent(new w.Event('load')); await tick(5);
    check('S10 when it arrives, the photo shows over the letter', img2.classList.contains('on') && host2.classList.contains('cr-sv-has'));
    SV.hydrate(host2); await tick(30);
    check('S11 hydrate twice does not refetch', host2.querySelector('img').getAttribute('data-sv-state') === 'sv');
    // S12-S14 the client card
    const card = typeof w.projCardHtml === 'function' ? w.projCardHtml(NEW) : '';
    const oldCard = typeof w.projCardHtml === 'function' ? w.projCardHtml(OLD) : '';
    check('S12 client card: a new lead carries the photo in the letter tile', /class="pcini cr-sv-host">P<img class="cr-sv-img" data-cr-sv="/.test(card), card.slice(0, 300));
    check('S13 client card: an older lead keeps just the letter', /class="pcini">O<\/div>/.test(oldCard), oldCard.slice(0, 200));
    // S14-S16 the lead's page banner
    const head = w.document.querySelector('#projectView .projhead');
    check('S14 the lead page header exists', !!head);
    SV.hero(NEW); await tick(30);
    const hero = w.document.getElementById('crSvHero');
    check('S15 banner: first thing in the header, an anchor to Google Maps, opens outside the PWA', hero && head.firstElementChild === hero && hero.tagName === 'A' &&
      /^https:\/\/www\.google\.com\/maps\//.test(hero.getAttribute('href')) && hero.getAttribute('target') === '_blank' && hero.getAttribute('rel') === 'noopener', hero && hero.outerHTML.slice(0, 300));
    check('S16 banner photo wired to Street View', hero && /maps\/api\/streetview\?/.test(hero.querySelector('img').getAttribute('src') || ''));
    hero.querySelector('img').dispatchEvent(new w.Event('error')); await tick(5);
    hero.querySelector('img').dispatchEvent(new w.Event('load')); await tick(5);
    check('S17 banner on satellite says "Satellite", not "Street View"', hero.querySelector('.cr-sv-tag').textContent === 'Satellite' && hero.classList.contains('cr-sv-has'));
    SV.hero(OLD); await tick(10);
    check('S18 opening an older lead removes the banner', !w.document.getElementById('crSvHero'));
    // S19-S22 the hooks are wired where the lists paint (source, scoped to each line)
    check('S19 openProject() calls hero(pr)', /_cvBtn\.title = pr\.cover_image[^\n]*\n[^\n]*\n  if\(window\.CardinalStreetView\)\{ try\{ window\.CardinalStreetView\.hero\(pr\); \}/.test(html));
    check('S20 the board hydrates after it paints', /  mount\.innerHTML = out;\n  if\(window\.CardinalStreetView\) window\.CardinalStreetView\.hydrate\(mount\);/.test(html));
    check('S21 Recent leads: a photo square ahead of the name, then hydrate', /<span class="kpsv cr-sv-host" aria-hidden="true">/.test(html) && /No retail clients yet\.<\/div>';\n  if\(window\.CardinalStreetView\) window\.CardinalStreetView\.hydrate\(lm\);/.test(html));
    check('S22 insurance list: the mini avatar carries it, then hydrate', /'<span class="mini' \+ \(_isv \? ' cr-sv-host' : ''\) \+ '">'/.test(html) && /\}\)\.join\(''\);\n  if\(window\.CardinalStreetView\) window\.CardinalStreetView\.hydrate\(mount\);[^\n]*\n\n  \/\* wire once/.test(html));
    check('S23 nothing is written to cover_image by the module', !/cover_image/.test((w.document.getElementById('cr-sv-script') || {}).textContent.replace(/\/\*[\s\S]*?\*\//g, '')));
  } catch (e) { check('harness ran without throwing', false, e && e.stack); }
  const allOk = fails === 0;
  console.log((allOk ? 'GREEN' : 'RED') + ' gate_1498: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(allOk ? 0 : 1);
}, 900);
