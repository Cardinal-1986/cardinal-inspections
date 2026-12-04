import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('perch/index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:80]); s = s.replace(a, b)

# perch 10: the job chat. Theo, 4 Dec: "On the clients page, how about similar to company cam with like a
# chat or something" / "Go on chat on right side". Team notes per client in job_messages; a customer never
# sees them. At a desk it is a fixed panel on the right of a client's page; on a phone it is its own page.
CSS = r"""
.chatrow{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;margin:12px 0 0;padding:0 14px;border:1px solid var(--line);border-radius:14px;background:var(--card);font-weight:600;font-size:15px;text-align:left}
.chatrow b{flex:1}
.chatrow span{font:600 12.5px var(--body);color:var(--muted);background:var(--bg);border-radius:10px;padding:2px 8px}
.chatrow svg{width:18px;height:18px}
.chatp{display:flex;flex-direction:column;min-height:0}
.chathead{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:14px 14px 8px}
.chathead b{font:700 16px var(--body)}
.chathead span{font-size:12.5px;color:var(--muted)}
.chatlist{display:flex;flex-direction:column;gap:10px;padding:4px 14px 14px;min-height:46vh}
.chatlist .empty{padding:24px 4px}
.cmsg{align-self:flex-start;max-width:92%;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px}
.cmsg.me{align-self:flex-end;background:#EAF0F6;border-color:#D5DFEA}
.cmsg .mh{display:flex;gap:8px;align-items:baseline;font-size:12.5px;color:var(--muted)}
.cmsg .mh b{color:var(--ink);font-size:13.5px}
.cmsg .mtx{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;margin-top:2px}
.cmsg .mph{display:block;width:132px;height:132px;margin:6px 0 4px;padding:0;border:0;border-radius:10px;overflow:hidden;background:var(--bg)}
.cmsg .mph img{width:100%;height:100%;object-fit:cover;display:block}
.cmsg .mold{font-size:13px;color:var(--muted);margin:4px 0}
.cmsg .mrm{display:block;min-height:44px;margin:2px 0 -8px auto;padding:0 2px;border:0;background:transparent;color:var(--muted);font-weight:600;font-size:13px}
.chatphoto{display:flex;align-items:center;gap:10px;padding:8px 12px 0;font-size:13.5px;font-weight:600}
.chatphoto img{width:44px;height:44px;object-fit:cover;border-radius:8px}
.chatphoto span{flex:1}
.chatphoto button{min-width:44px;min-height:44px;border:0;background:transparent;display:grid;place-items:center}
.chatphoto svg{width:18px;height:18px}
.chatsend{display:flex;gap:8px;align-items:flex-end;padding:10px 12px;margin:0}
.chatsend textarea{flex:1;min-width:0;min-height:48px;max-height:140px;resize:none;border:1px solid var(--line);border-radius:14px;padding:12px;font:inherit;font-size:16px;color:inherit;background:var(--card)}
.chatsend button{min-width:68px;min-height:48px;border:0;border-radius:14px;background:var(--slate);color:#fff;font-weight:700}
.chatsend button:disabled{opacity:.5}
.chatfoot{position:sticky;bottom:calc(74px + env(safe-area-inset-bottom,0px));background:var(--page);border-top:1px solid var(--line);margin:0 -16px}
@media (min-width:1100px){
  body.has-chat{padding-right:400px}
  body.has-chat .tabbar{right:400px}
  #chat{position:fixed;top:0;right:0;bottom:0;width:400px;background:var(--page);border-left:1px solid var(--line);z-index:5}
  #chat .chatlist{flex:1;overflow-y:auto;overscroll-behavior:contain}
  #chat .chatfoot{position:static;margin:0}
}
"""
sub(".field{display:block", CSS.lstrip("\n") + ".field{display:block")
sub("button,input{font:inherit;color:inherit}", "button,input,textarea{font:inherit;color:inherit}")

JS = r"""/* perch 10: the job chat. Team notes per client (job_messages). Staff only: nothing here is ever shown
   or sent to a homeowner. The database decides who may read a client's chat (the same people who can
   see the client). */
S.chat = []; S.chatErr = ''; S.chatPhoto = null; S.chatSig = '';
async function loadChat(pid){
  var r = await sb.from('job_messages').select('id,project_id,body,photo_id,created_by,created_at').eq('project_id', pid).eq('deleted', false).order('created_at', { ascending: true }).limit(300);
  if(pid !== S.pid) return;
  if(r.error){ S.chat = []; S.chatErr = 'Chat is not switched on yet.'; return; }
  S.chat = r.data || []; S.chatErr = '';
}
function chatMine(m){ return !!(S.user && String(m.created_by || '').toLowerCase() === String(S.user.email || '').toLowerCase()); }
function chatPhotoOf(id){ var f = function(x){ return String(x.id) === String(id); }; return S.photos.find(f) || S.shotRows.find(f) || null; }
function chatListHtml(){
  if(S.chatErr) return '<div class="empty">' + esc(S.chatErr) + '</div>';
  if(!S.chat.length) return '<div class="empty">No messages yet. Notes here stay with the team. The homeowner never sees them.</div>';
  return S.chat.map(function(m){
    var ph = m.photo_id ? chatPhotoOf(m.photo_id) : null;
    return '<div class="cmsg' + (chatMine(m) ? ' me' : '') + '"><div class="mh"><b>' + esc(whoOf(m)) + '</b><span>' + esc(ago(m.created_at)) + '</span></div>' +
      (m.photo_id ? (ph ? '<button class="mph" data-ph="' + esc(ph.id) + '" aria-label="Open the photo"><img src="' + esc(ph._thumb || ph._src) + '" alt=""></button>' : '<div class="mold">An earlier photo. Open the gallery to find it.</div>') : '') +
      '<div class="mtx">' + esc(m.body) + '</div>' +
      (chatMine(m) ? '<button class="mrm" data-mrm="' + esc(m.id) + '">Remove</button>' : '') + '</div>';
  }).join('');
}
function chatPhotoHtml(){
  var ph = S.chatPhoto ? chatPhotoOf(S.chatPhoto) : null; if(!ph) return '';
  return '<img src="' + esc(ph._thumb || ph._src) + '" alt=""><span>Photo attached</span><button type="button" data-chatx="1" aria-label="Take the photo off">' + ICON.x + '</button>';
}
function chatBoxHtml(){
  return '<div class="chathead"><b>Chat</b><span>Team only</span></div><div class="chatlist" id="chatlist" aria-live="polite"></div>' +
    '<div class="chatfoot" id="chatfoot"><div class="chatphoto" id="chatphoto" hidden></div>' +
    '<form class="chatsend" id="chatsend"><textarea id="chatmsg" rows="1" maxlength="4000" placeholder="Message the team" aria-label="Message the team"></textarea><button type="submit" id="chatgo">Send</button></form></div>';
}
function chatRepaint(){
  var l = document.getElementById('chatlist'); if(!l) return;
  var sig = String(S.pid) + '|' + S.chatErr + '|' + S.chat.map(function(m){ return m.id; }).join(',') + '|' + S.photos.length;
  if(sig !== S.chatSig || !l.firstChild){ S.chatSig = sig; l.innerHTML = chatListHtml();
    if(l.closest('#chat')) l.scrollTop = l.scrollHeight; else if(S.view === 'chat') window.scrollTo(0, document.documentElement.scrollHeight); }
  var f = document.getElementById('chatfoot'); if(f) f.hidden = !!S.chatErr;
  var c = document.getElementById('chatphoto'); if(c){ var h = chatPhotoHtml(); if(c.innerHTML !== h && (h || c.firstChild)) c.innerHTML = h; c.hidden = !h; }
  var n = document.getElementById('chatcount'); if(n) n.textContent = String(S.chat.length);
}
async function sendChat(){
  var ta = document.getElementById('chatmsg'), body = ta ? ta.value.trim() : '';
  if(!body && S.chatPhoto) body = 'Photo';
  if(!body) return;
  var btn = document.getElementById('chatgo'), pid = S.pid, row = { project_id: pid, body: body.slice(0, 4000) };
  if(S.chatPhoto) row.photo_id = String(S.chatPhoto);
  if(btn) btn.disabled = true;
  var r; try{ r = await sb.from('job_messages').insert(row); }catch(e){ r = { error: e }; }
  if(btn) btn.disabled = false;
  if(r && r.error){ toast('Could not send. Your message is still in the box.'); return; }
  if(ta) ta.value = ''; S.chatPhoto = null;
  try{ await loadChat(pid); }catch(e){}
  chatRepaint();
}
async function removeChat(id){
  var r; try{ r = await sb.from('job_messages').update({ deleted: true, edited_at: new Date().toISOString() }).eq('id', id); }catch(e){ r = { error: e }; }
  if(r && r.error){ toast('Could not remove that message.'); return; }
  try{ await loadChat(S.pid); }catch(e){}
  chatRepaint();
}
function wireChat(root){
  root.addEventListener('submit', function(e){ e.preventDefault(); sendChat(); });
  root.addEventListener('keydown', function(e){ if(e.target.id === 'chatmsg' && e.key === 'Enter' && !e.shiftKey && isDesk()){ e.preventDefault(); sendChat(); } });
  root.addEventListener('click', function(e){
    var t = e.target.closest('[data-mrm],[data-chatx],[data-ph]'); if(!t) return;
    if(t.dataset.chatx){ S.chatPhoto = null; return chatRepaint(); }
    /* the first tap asks, the second removes, so a stray tap never deletes a note */
    if(t.dataset.mrm){ if(t.dataset.armed) return removeChat(t.dataset.mrm); t.dataset.armed = '1'; t.textContent = 'Tap again to remove'; return; }
    if(t.dataset.ph && root.id === 'chat') return renderViewer(t.dataset.ph);
  });
}
function chatWanted(){ return isDesk() && !!S.user && !!S.pid && (S.view === 'profile' || S.view === 'gallery'); }
function paintChat(){
  var want = chatWanted(), d = document.getElementById('chat');
  document.body.classList.toggle('has-chat', want);
  if(!want){ if(d) d.remove(); return; }
  if(!d){ d = document.createElement('aside'); d.id = 'chat'; d.className = 'chatp'; d.setAttribute('aria-label', 'Team chat'); document.body.appendChild(d); wireChat(d); }
  if(d.dataset.pid !== String(S.pid)){ d.dataset.pid = String(S.pid); d.innerHTML = chatBoxHtml(); S.chatSig = ''; }
  chatRepaint();
}
function renderChat(){
  var p = S.clients.find(function(x){ return x.id === S.pid; }); if(!p) return renderList();
  if(isDesk()) return renderProfile();
  S.view = 'chat'; S.chatSig = '';
  app.innerHTML = '<main class="wrap"><div class="top back"><button class="iconbtn" data-go="profile" aria-label="Back">' + ICON.back + '</button><h1>' + esc(p.name || 'No name') + '</h1></div>' +
    '<div class="chatp" id="chatpage">' + chatBoxHtml() + '</div></main>' + tabbar();
  wireChat(document.getElementById('chatpage')); chatRepaint();
}
function chatAbout(id){
  S.chatPhoto = id;
  if(isDesk()){ chatRepaint(); var ta = document.getElementById('chatmsg'); if(ta) ta.focus(); return; }
  renderChat(); window.scrollTo(0, document.documentElement.scrollHeight);
}
/* new notes from the rest of the team show up without a reload; nothing is fetched while the tab is hidden */
setInterval(function(){
  if(document.visibilityState !== 'visible' || !S.pid || S.chatErr || !(chatWanted() || S.view === 'chat')) return;
  var pid = S.pid; loadChat(pid).then(function(){ if(pid === S.pid) chatRepaint(); }, function(){});
}, 30000);
"""
sub("app.addEventListener('click', async function(e){", JS + "app.addEventListener('click', async function(e){")

# the client page: a row to the chat on a phone (the desk has the panel instead)
sub("    shotBar(p) +\n    '<div class=\"ghead\"><h2>Photos <span>' + S.total",
    "    (isDesk() ? '' : '<button class=\"chatrow\" data-go=\"chat\">' + ICON.text + '<b>Team chat</b><span id=\"chatcount\">' + S.chat.length + '</span>' + ICON.chev + '</button>') +\n"
    "    shotBar(p) +\n    '<div class=\"ghead\"><h2>Photos <span>' + S.total")
sub("  S.pid = pid; S.photos = []; S.total = 0; S.filt = 'all'; S.gmode = 'day'; S.shot = null; S.shotRows = [];\n",
    "  S.pid = pid; S.photos = []; S.total = 0; S.filt = 'all'; S.gmode = 'day'; S.shot = null; S.shotRows = [];\n"
    "  S.chat = []; S.chatErr = ''; S.chatPhoto = null;\n")
sub("  try{ await loadShots(pid); }catch(e){}\n  renderProfile(); window.scrollTo(0, 0);",
    "  try{ await loadShots(pid); }catch(e){}\n  try{ await loadChat(pid); }catch(e){ S.chatErr = 'Chat is not switched on yet.'; }\n  renderProfile(); window.scrollTo(0, 0);")
sub("  else if(where === 'profile'){ renderProfile(); }", "  else if(where === 'profile'){ renderProfile(); }\n  else if(where === 'chat'){ renderChat(); }")
# a photo can be taken into the chat from the viewer
sub("'<div class=\"vacts\"><button class=\"vact\" id=\"vShare\">' + ICON.share + 'Share clean</button>",
    "'<div class=\"vacts\"><button class=\"vact\" id=\"vShare\">' + ICON.share + 'Share clean</button><button class=\"vact\" id=\"vChat\">' + ICON.text + 'Chat</button>")
sub("  document.getElementById('vShare').onclick = function(){ shareClean(ph); };",
    "  document.getElementById('vShare').onclick = function(){ shareClean(ph); };\n  document.getElementById('vChat').onclick = function(){ el.remove(); chatAbout(ph.id); };")
sub("try{ new MutationObserver(function(){ paintSide(); }).observe(app, { childList: true }); }catch(_o){}",
    "try{ new MutationObserver(function(){ paintSide(); paintChat(); }).observe(app, { childList: true }); }catch(_o){}\n"
    "if(DESK_MQ){ var _chatMq = function(){ if(S.view === 'chat' || S.view === 'profile') renderProfile(); else paintChat(); }; try{ DESK_MQ.addEventListener('change', _chatMq); }catch(_c){ try{ DESK_MQ.addListener(_chatMq); }catch(_c2){} } }")
sub("var PERCH_BUILD = 'perch 9 · 2026-12-04';", "var PERCH_BUILD = 'perch 10 · 2026-12-04';")
save('perch/index.html', s)

g = load('.claude/skills/cardinal-build/scripts/gate_perch1.mjs')
def gsub(a, b):
    global g
    assert g.count(a) == 1, (g.count(a), a[:80]); g = g.replace(a, b)
gsub("  const calls = { inserts: [], uploads: [], removed: [] };",
     "  const calls = { inserts: [], uploads: [], removed: [], updates: [] };\n"
     "  const msgs = [\n"
     "    { id: 'm1', project_id: 'a1', body: 'Flashing at the chimney looks <b>rough</b>', photo_id: null, created_by: 'crew@cardinal.test', created_at: iso(0.2), deleted: false },\n"
     "    { id: 'm2', project_id: 'a1', body: 'See this one', photo_id: 'p0', created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false },\n"
     "    { id: 'm3', project_id: 'c3', body: 'Other client', photo_id: null, created_by: 'rep@cardinal.test', created_at: iso(0.1), deleted: false }\n"
     "  ];")
gsub("      limit(n) { st.lim = n; return q; },",
     "      limit(n) { st.lim = n; return q; },\n"
     "      update(patch) { st.patch = patch; return q; },")
gsub("      insert(row) { calls.inserts.push({ table: name, row });",
     "      insert(row) { calls.inserts.push({ table: name, row }); if (name === 'job_messages') { if (window.__noSend) return Promise.resolve({ error: { message: 'no' } }); msgs.push(Object.assign({ id: 'm' + (msgs.length + 1), created_by: 'rep@cardinal.test', created_at: new Date().toISOString(), deleted: false, photo_id: null }, row)); }")
gsub("      then(res) {\n",
     "      then(res) {\n"
     "        if (name === 'job_messages' && window.__noChat) return Promise.resolve({ data: null, error: { message: 'relation does not exist' } }).then(res);\n"
     "        if (name === 'job_messages' && st.patch) { calls.updates.push({ table: name, patch: st.patch, filters: st.filters }); msgs.forEach(m => { if (st.filters.every(([k, v]) => m[k] === v)) Object.assign(m, st.patch); }); return Promise.resolve({ error: null }).then(res); }\n")
gsub("let rows = name === 'projects' ? projects.slice() :", "let rows = name === 'job_messages' ? msgs.slice() : name === 'projects' ? projects.slice() :")
a = "/* perch 9: the desk layout */"
assert g.count(a) == 1
g = g.replace(a, r"""/* perch 10: the job chat */
try { const pg = await ctx.newPage(); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('chat: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard');
  await pg.evaluate(() => window.Perch.state.view); await pg.evaluate(() => document.querySelector('[data-go="list"]') && document.querySelector('[data-go="list"]').click()); await pg.waitForSelector('[data-pid="a1"]');
  await pg.click('[data-pid="a1"]'); await pg.waitForSelector('.chatrow');
  ok(await pg.locator('#chatcount').textContent() === '2' && await pg.locator('#chat').count() === 0, 'on a phone the client page has a Team chat row with the count, and no side panel');
  await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .cmsg');
  const c1 = await pg.evaluate(() => { const m = [...document.querySelectorAll('#chatlist .cmsg')]; const foot = document.getElementById('chatfoot').getBoundingClientRect(), tab = document.querySelector('.tabbar').getBoundingClientRect();
    return { n: m.length, me: m.filter(x => x.classList.contains('me')).length, rm: document.querySelectorAll('#chatlist .mrm').length, html: m[0].querySelector('.mtx').innerHTML, tags: m[0].querySelectorAll('.mtx b').length, photo: m[1].querySelectorAll('.mph img').length, who: m[0].querySelector('.mh b').textContent, clear: foot.bottom <= tab.top + 1, wide: document.documentElement.scrollWidth <= innerWidth, other: document.body.textContent.includes('Other client') }; });
  ok(c1.n === 2 && c1.me === 1 && c1.rm === 1 && c1.photo === 1 && !c1.other, 'the chat shows this client\'s notes only, mine marked, with Remove on mine and the tagged photo', c1);
  ok(c1.tags === 0 && c1.html.includes('&lt;b&gt;'), 'a note is shown as plain text, never as markup', c1.html);
  ok(c1.clear && c1.wide, 'the message box sits above the tab bar and the page does not scroll sideways', c1);
  await pg.fill('#chatmsg', 'Drip edge is on the truck'); await pg.click('#chatgo'); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 3);
  const c2 = await pg.evaluate(() => ({ ins: window.__calls.inserts.filter(i => i.table === 'job_messages').map(i => i.row), box: document.getElementById('chatmsg').value, last: [...document.querySelectorAll('#chatlist .mtx')].pop().textContent }));
  ok(c2.ins.length === 1 && c2.ins[0].project_id === 'a1' && c2.ins[0].body === 'Drip edge is on the truck' && !('created_by' in c2.ins[0]) && c2.box === '' && c2.last === 'Drip edge is on the truck', 'Send writes one note for this client (the database stamps who), clears the box and shows it', c2);
  await pg.evaluate(() => { window.__noSend = true; }); await pg.fill('#chatmsg', 'keep me'); await pg.click('#chatgo'); await pg.waitForTimeout(150);
  ok(await pg.inputValue('#chatmsg') === 'keep me' && await pg.locator('#chatlist .cmsg').count() === 3, 'a failed send keeps the words in the box');
  await pg.evaluate(() => { window.__noSend = false; }); await pg.fill('#chatmsg', '');
  await pg.locator('#chatlist .mrm').last().click(); await pg.waitForTimeout(80);
  ok(await pg.locator('#chatlist .cmsg').count() === 3 && (await pg.locator('#chatlist .mrm').last().textContent()) === 'Tap again to remove', 'the first tap on Remove only asks');
  await pg.locator('#chatlist .mrm').last().click(); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 2);
  const c3 = await pg.evaluate(() => window.__calls.updates);
  ok(c3.length === 1 && c3[0].patch.deleted === true && c3[0].filters[0][0] === 'id', 'the second tap marks that one note removed (nothing is hard-deleted)', c3);
  const c4 = await pg.evaluate(() => { const bad = [], tiny = []; document.querySelectorAll('#chatpage button, #chatpage textarea').forEach(b => { const r = b.getBoundingClientRect(); if (r.width && (r.height < 44 || r.width < 44)) bad.push(b.className || b.id); });
    document.querySelectorAll('#chatpage *').forEach(e => { if (e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11) tiny.push(e.className); }); return { bad, tiny }; });
  ok(c4.bad.length === 0 && c4.tiny.length === 0, 'every chat control is at least 44px and no text is under 11px', c4);
  await pg.click('[data-go="profile"]'); await pg.waitForSelector('.ph[data-ph]'); await pg.locator('.ph[data-ph]').nth(2).click(); await pg.waitForSelector('#vChat');
  const vfit = await pg.evaluate(() => { const v = document.querySelector('.vacts'); return v.scrollWidth <= v.clientWidth + 1; });
  await pg.click('#vChat'); await pg.waitForSelector('#chatphoto:not([hidden]) img');
  await pg.fill('#chatmsg', 'Look at this'); await pg.click('#chatgo'); await pg.waitForFunction(() => document.querySelectorAll('#chatlist .cmsg').length === 3);
  const c5 = await pg.evaluate(() => ({ row: window.__calls.inserts.filter(i => i.table === 'job_messages').pop().row, chip: document.getElementById('chatphoto').hidden, pics: document.querySelectorAll('#chatlist .mph').length, view: window.Perch.state.view }));
  ok(vfit && c5.view === 'chat' && c5.row.photo_id === 'p2' && c5.chip && c5.pics === 2, 'Chat on a photo opens the chat with that photo attached, and the note carries it', { vfit, c5 });
  await pg.evaluate(() => { window.__noChat = true; }); await pg.click('[data-go="profile"]'); await pg.click('[data-go="list"]'); await pg.click('[data-pid="c3"]'); await pg.waitForSelector('.chatrow'); await pg.click('.chatrow'); await pg.waitForSelector('#chatlist .empty');
  ok((await pg.locator('#chatlist').textContent()).includes('not switched on') && await pg.locator('#chatfoot').isHidden(), 'with no chat table yet the page says so and offers no box to type in');
  await pg.close(); } catch (e) { ok(false, 'the chat checks could not run on this build: ' + String(e).slice(0, 140)); }
try { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1720, height: 1000 }); await pg.addInitScript(FAKE); pg.on('pageerror', e => errs.push('chat desk: ' + String(e)));
  await pg.goto(pathToFileURL(file).href); await pg.waitForSelector('#home .pcard'); await pg.waitForSelector('#side .drow');
  const d0 = await pg.locator('#chat').count();
  await pg.click('#side .drow[data-dpid="a1"]'); await pg.waitForSelector('#chat .cmsg');
  const d1 = await pg.evaluate(() => { const c = document.getElementById('chat').getBoundingClientRect(), w = document.querySelector('.wrap').getBoundingClientRect(), t = document.querySelector('.tabbar').getBoundingClientRect(); return { cw: Math.round(c.width), right: Math.round(innerWidth - c.right), wrapClear: w.right <= c.left + 1, tabClear: t.right <= c.left + 1, row: document.querySelectorAll('.chatrow').length, n: document.querySelectorAll('#chat .cmsg').length, wide: document.documentElement.scrollWidth <= innerWidth }; });
  ok(d0 === 0 && d1.cw === 400 && d1.right === 0 && d1.wrapClear && d1.tabClear && d1.row === 0 && d1.n === 2 && d1.wide, 'at a desk a client page has the chat as a panel on the right, and the page and tab bar stop short of it', { d0, d1 });
  await pg.fill('#chatmsg', 'From the desk'); await pg.press('#chatmsg', 'Enter'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 3);
  await pg.click('#side .drow[data-dpid="c3"]'); await pg.waitForFunction(() => document.querySelectorAll('#chat .cmsg').length === 1);
  ok((await pg.locator('#chat .mtx').textContent()) === 'Other client', 'Enter sends at a desk, and opening another client swaps the panel to that client\'s notes');
  await pg.click('[data-go="home"]'); await pg.waitForSelector('#home .pcard');
  ok(await pg.locator('#chat').count() === 0 && !(await pg.evaluate(() => document.body.classList.contains('has-chat'))), 'away from a client the panel is gone');
  await pg.close(); } catch (e) { ok(false, 'the chat checks could not run on this build: ' + String(e).slice(0, 140)); }
""" + a)
save('.claude/skills/cardinal-build/scripts/gate_perch1.mjs', g)
print('ok')
