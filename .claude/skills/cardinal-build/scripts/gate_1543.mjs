// gate_1543: one thread per insurance job (Theo, step 3 option 1).
// Executes the SHIPPED renderChat() and commsLoadClaimNotes() against stubs, and checks the
// claim page's Record tab points at the thread.
// Run: node gate_1543.mjs [path-to-index.html]   (the 1542 file is the negative control)
import fs from 'node:fs';
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const grab = (name) => {
  let i = src.indexOf('\nfunction ' + name + '(');
  if (i < 0) i = src.indexOf('\nasync function ' + name + '(');
  if (i < 0) return ''; i += 1;
  let d = 0, j = src.indexOf('{', src.indexOf(')', i)); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  return src.slice(i, j + 1); };

const parts = ['renderChat', 'commsLoadClaimNotes', 'commsClaimNotes', 'fmtChatText'].map(grab);
parts.forEach((p, k) => { try { new Function(p); } catch (e) { console.log('  part ' + k + ': ' + e.message + ' :: ' + p.slice(0, 60)); } });
const body = parts.join('\n');
ok(body.length > 500, 'thread functions extracted');
const thread = { innerHTML: '', scrollHeight: 0, scrollTop: 0, clientHeight: 0 };
const claims = [{ id: 'c1', notes: 'Roof + gutters.\nAdjuster wants photos', supplement_notes: 'Drip edge' }];
const db = { insurance_claims: claims, claim_notes: [] };
function q(table) { const o = { _t: table, select() { return o; }, eq() { return o; }, in() { return o; }, order() { return o; }, limit() { return o; },
  then(res) { res({ data: db[table], error: null }); } }; return o; }
let api = null;
try {
  api = new Function('esc', 'sb', 'TEAM', 'currentUser', 'projClaimType', 'parseCkAll', 'commsMessages', 'noteStamp', 'document', 'currentProject',
    'var __claimNotes = { pid: null, ids: null, rows: [] }; var __chatSig = "";\n' + body +
    '\nreturn { renderChat, commsLoadClaimNotes, get pin(){ return __claimNotes.pin; } };')(
    s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    { from: q }, true, { email: 'a@x' }, () => 'insurance', () => ({}),
    () => [{ name: 'Joan', by: 'j@x', at: '2026-12-01', text: 'Called the adjuster' }], () => '',
    { getElementById: () => thread }, { id: 'p1' });
} catch (e) { console.log('  extract: ' + e.message); }
ok(!!api, 'renderChat + commsLoadClaimNotes compile together');
if (api) {
  await api.commsLoadClaimNotes({ id: 'p1' });
  ok(/Roof \+ gutters/.test(api.pin || '') && /Supplement: Drip edge/.test(api.pin || ''), 'the pin carries the claim Notes box and supplement notes');
  api.renderChat();
  const h = thread.innerHTML;
  ok(h.indexOf('data-src="claim_pin"') > -1 && h.indexOf('data-src="claim_pin"') < h.indexOf('Called the adjuster'), 'the pinned note sits ABOVE the messages');
  ok(/About this claim/.test(h) && /Roof \+ gutters\.<br>Adjuster/.test(h), 'it is tagged and keeps its line breaks');
  ok(/Called the adjuster/.test(h), 'the job thread still shows its messages');
  claims[0].notes = '<img src=x onerror=1>'; await api.commsLoadClaimNotes({ id: 'p2' });
  api.renderChat(); /* currentProject is p1, pin belongs to p2: must not show */
  ok(!/onerror/.test(thread.innerHTML), 'a pin from another job never shows');
}
ok(/<button class="cr-c-h-btn" data-act="thread">Open job thread<\/button>/.test(src), 'Record tab: Open job thread button');
ok(/window\.openProject\(c\.project_id\);\s*if \(typeof window\.openCommunications === 'function'\) window\.openCommunications\(\);/.test(src), 'the button opens the client, then the thread');
ok(/function commsMessages\(pr\)\{[\s\S]{0,300}pr\.notes/.test(src), 'old job notes are still in the thread (649)');
console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
