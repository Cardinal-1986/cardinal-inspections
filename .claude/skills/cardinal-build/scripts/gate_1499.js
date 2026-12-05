// jsdom gate for build 1499: Team Chat. Boots the REAL file and drives the real CardinalTeamChat
// against a recording mock. Made-up names only (the app's own TEAM_ROSTER answers the @tags).
// Usage: NODE_PATH=<jsdom> node gate_1499.js <index.html>   (point it at 1497 for the negative control: RED, not a crash)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const vc = new VirtualConsole();
const ME = 'theo@cardinalrenovations.net', OTHER = 'rep@cardinalrenovations.net';
const now = Date.now(), ago = m => new Date(now - m * 60000).toISOString();
const T = {
  team_profiles: [{ email: ME, name: 'Test Owner' }, { email: OTHER, name: 'Pat Sample' }],
  team_messages: [
    { id: 'm1', channel: 'team', body: 'Morning all, thanks @pat.', created_by: OTHER, created_at: ago(90), deleted: false },
    { id: 'm2', channel: 'team', body: '<img src=x onerror=window.__pwned=1> hi @curtis', created_by: OTHER, created_at: ago(60), deleted: false },
    { id: 'm3', channel: 'team', body: 'Mine, from me', created_by: ME, created_at: ago(30), deleted: false },
    { id: 'm4', channel: 'help', body: 'How do I add a photo?', created_by: OTHER, created_at: ago(20), deleted: false },
    { id: 'm5', channel: 'help', body: 'Second question', created_by: OTHER, created_at: ago(10), deleted: false },
    { id: 'm6', channel: 'ideas', body: 'Gone', created_by: OTHER, created_at: ago(5), deleted: true }]
};
const OPS = [];
let MODE = 'ok';           // 'ok' | 'missing'
function builder(name) {
  const q = { name, f: [], gt: [], op: 'select', single: false, order: null, limit: null };
  const b = {
    select() { return b; }, limit(n) { q.limit = n; return b; }, not() { return b; }, in() { return b; },
    order(k, o) { q.order = [k, !(o && o.ascending === false)]; return b; },
    single() { q.single = true; return b; }, maybeSingle() { q.single = true; return b; },
    eq(k, v) { q.f.push([k, v]); return b; }, gt(k, v) { q.gt.push([k, v]); return b; },
    insert(row) { q.op = 'insert'; q.row = row; return b; }, update(row) { q.op = 'update'; q.row = row; return b; },
    delete() { q.op = 'delete'; return b; }, upsert(row) { q.op = 'upsert'; q.row = row; return b; },
    then(res, rej) {
      let payload;
      if (name === 'team_messages') OPS.push({ op: q.op, f: q.f.slice(), gt: q.gt.slice(), row: q.row });
      if (name === 'team_messages' && MODE === 'missing') {
        payload = { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.team_messages' in the schema cache" } };
      } else if (q.op === 'select') {
        let rows = (T[name] || []).slice();
        q.f.forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
        q.gt.forEach(([k, v]) => { rows = rows.filter(r => r[k] > v); });
        if (q.order) rows.sort((a, c) => (a[q.order[0]] < c[q.order[0]] ? -1 : 1) * (q.order[1] ? 1 : -1));
        if (q.limit) rows = rows.slice(0, q.limit);
        payload = { data: q.single ? rows[0] || null : rows, error: null };
      } else if (name === 'team_messages' && q.op === 'insert') {
        const row = Object.assign({ id: 'new' + OPS.length, created_by: ME, created_at: new Date().toISOString(), deleted: false }, q.row);
        T.team_messages.push(row); payload = { data: row, error: null };
      } else if (name === 'team_messages' && q.op === 'update') {
        const r = T.team_messages.find(x => q.f.every(([k, v]) => x[k] === v));
        if (r) Object.assign(r, q.row);
        payload = { data: r || null, error: r ? null : { code: 'PGRST116' } };
      } else payload = { data: [], error: null };
      return Promise.resolve(payload).then(res, rej);
    }
  };
  return b;
}
const supa = { from: builder, storage: { from: () => ({}) }, auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } };
const INTERVALS = [];
const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://app.cardinalroster.com/', virtualConsole: vc, pretendToBeVisual: true,
  beforeParse(w) {
    Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { return this.parentNode; } });
    Object.defineProperty(w, 'supa', { value: supa, writable: false });
    Object.defineProperty(w, 'sb', { value: supa, writable: false });
    w.scrollTo = () => {};
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    w.fetch = async () => ({ ok: false, json: async () => ({}) });
    /* record every 25s interval so the poll can be driven and its clearing seen */
    const si = w.setInterval.bind(w), ci = w.clearInterval.bind(w);
    w.setInterval = (fn, ms, ...a) => { const id = si(fn, ms, ...a); if (ms === 25000) INTERVALS.push({ id, fn, cleared: false }); return id; };
    w.clearInterval = id => { INTERVALS.forEach(x => { if (x.id === id) x.cleared = true; }); return ci(id); };
  }
});
const w = dom.window;
let fails = 0, passes = 0;
const check = (l, ok, d) => { ok = !!ok; console.log((ok ? 'PASS ' : 'FAIL ') + l + (!ok && d ? '  -> ' + String(d).slice(0, 300) : '')); ok ? passes++ : fails++; };
const tick = ms => new Promise(r => setTimeout(r, ms));
const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const typeInto = (el, v) => { if (!el) return; el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
setTimeout(async () => {
  try {
    w.currentUser = { email: ME };
    const doc = w.document;
    const NOTIFY = [];
    w.notifyTeam = async (to, subj, body, url) => { NOTIFY.push({ to, subj, body, url }); return { ok: true, sent: 1 }; };
    // M1 the menu row, right after the Rolodex, with its glyph name
    const row = doc.querySelector('#navMenu .navopt[data-nav="teamchat"]');
    check('M1 menu row "Team Chat" exists', row && txt(row) === 'Team Chat', row && row.outerHTML);
    const prev = row && row.previousElementSibling;
    check('M2 it sits right after the Rolodex row', prev && prev.getAttribute('data-nav') === 'rolodex', prev && prev.outerHTML);
    check('M3 the module exports CardinalTeamChat', w.CardinalTeamChat && typeof w.CardinalTeamChat.open === 'function');
    // U1 unread before opening: 4 messages from others in the last week (team m1,m2; help m4,m5); m6 is deleted
    await w.CardinalTeamChat.unread(); await tick(30);
    check('U1 the menu row shows the unread count from others (4)', row && row.getAttribute('data-tc-unread') === '4', row && row.getAttribute('data-tc-unread'));
    // O1 open through the menu row (the nav dispatcher)
    click(row); await tick(120);
    const host = doc.getElementById('cr-tchat');
    check('O1 tapping the row opens the chat', host && host.classList.contains('open'));
    const tabs = host ? Array.from(host.querySelectorAll('.tctab')).map(t => t.getAttribute('data-ch') + ':' + txt(t).replace(/\d+$/, '')) : [];
    check('O2 three tabs: Team, Questions & help, Make the app better', tabs.join('|') === 'team:Team|help:Questions & help|ideas:Make the app better', tabs.join('|'));
    check('O3 Team is the open tab', host.querySelector('.tctab.on') && host.querySelector('.tctab.on').getAttribute('data-ch') === 'team');
    const firstSel = OPS.find(o => o.op === 'select' && o.f.some(([k, v]) => k === 'channel' && v === 'team'));
    check('O4 it reads only the open tab, not deleted rows', firstSel && firstSel.f.some(([k, v]) => k === 'deleted' && v === false), JSON.stringify(firstSel));
    // R1 messages render, escaped
    const msgs = Array.from(host.querySelectorAll('.tcmsg'));
    check('R1 the Team tab shows its 3 messages', msgs.length === 3, msgs.length);
    check('R2 a message body is text, never markup (no <img> made, nothing ran)', !host.querySelector('.tcthread img') && !w.__pwned && txt(host).indexOf('<img src=x') !== -1);
    check('R3 a tag is marked in the message', !!host.querySelector('.tcmsg[data-id="m2"] .tcat') && txt(host.querySelector('.tcmsg[data-id="m2"] .tcat')) === '@curtis');
    check('R3b a full stop after a tag is not bolded with it', txt(host.querySelector('.tcmsg[data-id="m1"] .tcat')) === '@pat', txt(host.querySelector('.tcmsg[data-id="m1"] .tcat')));
    check('R4 your own message sits on the right (.mine) and others\' do not', host.querySelector('.tcmsg[data-id="m3"]').classList.contains('mine') && !host.querySelector('.tcmsg[data-id="m1"]').classList.contains('mine'));
    check('R5 the sender is named from team_profiles', txt(host.querySelector('.tcmsg[data-id="m1"] .tcwho')).indexOf('Pat Sample') === 0, txt(host.querySelector('.tcmsg[data-id="m1"] .tcwho')));
    check('R6 opening Team clears its count but not Help\'s', !host.querySelector('.tctab[data-ch="team"] .tcn') && txt(host.querySelector('.tctab[data-ch="help"] .tcn')) === '2',
      host.querySelector('.tctabs').innerHTML.slice(0, 400));
    // W1 the Will-notify line, from CardinalMentions
    const box = host.querySelector('[data-box]');
    typeInto(box, 'hello @curtis'); await tick(10);
    const will = txt(host.querySelector('[data-will]'));
    check('W1 a tag shows "Will notify: ..." under the box', /^Will notify: /.test(will), will);
    typeInto(box, 'hello everyone'); await tick(10);
    check('W2 no tag says nobody is buzzed', /Add @name to buzz someone/.test(txt(host.querySelector('[data-will]'))), txt(host.querySelector('[data-will]')));
    typeInto(box, 'hi @jerry'); await tick(10);
    check('W3 "@jerry" reaches nobody (two Jerrys) and the line says so', /fits 2 people|matches nobody|type more/.test(txt(host.querySelector('[data-will]'))) && host.querySelector('[data-will]').classList.contains('warn'), txt(host.querySelector('[data-will]')));
    // S1 send: right channel, no forged author, the buzz goes to the tagged person only
    typeInto(box, 'Truck is back @curtis'); await tick(10);
    click(host.querySelector('[data-act="send"]')); await tick(80);
    const ins = OPS.filter(o => o.op === 'insert');
    check('S1 Send inserts one row in the Team channel', ins.length === 1 && ins[0].row.channel === 'team' && ins[0].row.body === 'Truck is back @curtis', JSON.stringify(ins));
    check('S2 the row carries no created_by (the database fills it, the policy checks it)', ins.length === 1 && !('created_by' in ins[0].row), JSON.stringify(ins[0] && ins[0].row));
    check('S3 the box is empty and the message is on screen', box.value === '' && txt(host).indexOf('Truck is back') !== -1);
    check('S4 the tagged person is buzzed, through notifyTeam, once', NOTIFY.length === 1 && NOTIFY[0].to.length === 1 && /curtis@/.test(NOTIFY[0].to[0]) && NOTIFY[0].url === '#teamchat/team', JSON.stringify(NOTIFY));
    typeInto(box, 'no tags here'); click(host.querySelector('[data-act="send"]')); await tick(60);
    check('S5 a message with no tag buzzes nobody', NOTIFY.length === 1, NOTIFY.length);
    // T1 switch tab: reads Help, sends to Help
    click(host.querySelector('.tctab[data-ch="help"]')); await tick(60);
    check('T1 the Help tab is open and shows its 2 messages', host.querySelector('.tctab.on').getAttribute('data-ch') === 'help' && host.querySelectorAll('.tcmsg').length === 2, host.querySelectorAll('.tcmsg').length);
    typeInto(host.querySelector('[data-box]'), 'Ask away'); click(host.querySelector('[data-act="send"]')); await tick(60);
    const ins2 = OPS.filter(o => o.op === 'insert');
    check('T2 a message sent on Help goes to the help channel', ins2.length === 3 && ins2[2].row.channel === 'help', JSON.stringify(ins2.map(x => x.row)));
    // I1 the ideas tab points to Team Feedback
    let fbOpened = 0;
    const realFb = w.CardinalFeedback;
    w.CardinalFeedback = { open: () => { fbOpened++; } };
    click(host.querySelector('.tctab[data-ch="ideas"]')); await tick(60);
    check('I1 the ideas tab hides the deleted message', host.querySelectorAll('.tcmsg').length === 0);
    const fbBtn = host.querySelector('[data-act="feedback"]');
    check('I2 the ideas tab offers Team Feedback for private reports', fbBtn && /Team Feedback/.test(txt(fbBtn)));
    click(fbBtn); await tick(30);
    check('I3 that button closes the chat and opens Team Feedback', fbOpened === 1 && !host.classList.contains('open'), fbOpened);
    w.CardinalFeedback = realFb;
    // D1 delete your own message (soft)
    w.CardinalTeamChat.open('team'); await tick(80);
    click(host.querySelector('.tcmsg[data-id="m3"] [data-mine]')); await tick(10);
    const delBtn = host.querySelector('.tcmsg[data-id="m3"] [data-del]');
    check('D1 tapping your own message offers Delete', !!delBtn);
    click(delBtn); await tick(60);
    const upd = OPS.filter(o => o.op === 'update');
    check('D2 Delete is a soft delete of that one row', upd.length === 1 && upd[0].row.deleted === true && upd[0].f.some(([k, v]) => k === 'id' && v === 'm3'), JSON.stringify(upd));
    check('D3 and it leaves the screen', !host.querySelector('.tcmsg[data-id="m3"]'));
    check('D4 someone else\'s message has no Delete', !host.querySelector('.tcmsg[data-id="m1"] [data-mine]'));
    // P1 the poll: only while open and in front
    const live = INTERVALS.filter(x => !x.cleared);
    check('P1 exactly one 25s poll runs while the chat is open', live.length === 1, INTERVALS.length + ' made, ' + live.length + ' live');
    const before = OPS.filter(o => o.op === 'select').length;
    Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
    live[0] && live[0].fn(); await tick(30);
    check('P2 with the app in the background a tick reads nothing', OPS.filter(o => o.op === 'select').length === before);
    Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => 'visible' });
    live[0] && live[0].fn(); await tick(30);
    check('P3 in front, a tick re-reads the open tab', OPS.filter(o => o.op === 'select').length > before);
    w.hideAllViews(); await tick(30);
    check('P4 navigating away (hideAllViews) closes it and stops the poll', !host.classList.contains('open') && INTERVALS.every(x => x.cleared), INTERVALS.map(x => x.cleared).join(','));
    const after = OPS.filter(o => o.op === 'select').length;
    live[0] && live[0].fn(); await tick(30);
    check('P5 a stray tick after closing reads nothing', OPS.filter(o => o.op === 'select').length === after);
    // X1 the table not created yet: says so, cannot send
    MODE = 'missing';
    w.CardinalTeamChat.open('team'); await tick(80);
    check('X1 a missing table says "Team Chat isn\'t switched on yet"', !!host.querySelector('[data-tc-missing]') && /switched on yet/.test(txt(host.querySelector('[data-tc-missing]'))));
    check('X2 and Send is off', host.querySelector('[data-act="send"]') && host.querySelector('[data-act="send"]').disabled);
    w.CardinalTeamChat.close(false); MODE = 'ok';
    // F1 wiring that only shows for Scottie, Back, and the buzz link (source checks on the real file)
    /* 1504: membership, not end-of-list - 1504 appended Inventory to both lists after teamchat */
    check('F1 a field user keeps the Team Chat row (the 1317 rule)', /:not\(\[data-nav="feedback"\]\):not\(\[data-nav="teamchat"\]\)[^{]*\{\s*--cr-stack:"1317 field user/.test(html));
    check('F2 Back can land a field user on it', /\['production', 'dispatch', 'punchcard', 'route', 'punch', 'teamchat'[^\]]*\]\.indexOf\(state\.view\)/.test(html));
    check('F3 navRestore has the teamchat case', /case 'teamchat':\s+if\(window\.CardinalTeamChat\) window\.CardinalTeamChat\.open\(\); break;/.test(html));
    check('F4 the #teamchat buzz link survives the boot #h rewrite', html.indexOf("window.__crTcLink = location.hash") !== -1);
    check('F5 no new body observer and no scroll lock in the module', (() => {
      const m = html.slice(html.indexOf('<script id="cr-tchat-script">'), html.indexOf('</script>', html.indexOf('<script id="cr-tchat-script">')));
      return m.length > 1000 && !/\.observe\(document\.body/.test(m) && !/body\.style\.overflow/.test(m) && !/\.channel\(/.test(m);
    })());
  } catch (e) { check('harness ran without throwing', false, e && e.stack); }
  const allOk = fails === 0;
  console.log((allOk ? 'GREEN' : 'RED') + ' gate_1499: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(allOk ? 0 : 1);
}, 900);
