// gate_1538: a second contact on every client (checklist.contact2 = {name, phone, email}).
// Runs the SHIPPED helpers and the SHIPPED profile-card snippet, extracted from the file.
// Run: node gate_1538.mjs [path-to-index.html]   (the 1537 file is the negative control)
import fs from 'node:fs';
const IDX = process.argv[2] || new URL('../../../../index.html', import.meta.url);
const src = fs.readFileSync(IDX, 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const count = (s) => src.split(s).length - 1;

// 1. the six inputs exist exactly once each
for (const id of ['pfC2Name', 'pfC2Phone', 'pfC2Email', 'ldC2Name', 'ldC2Phone', 'ldC2Email'])
  ok(count('id="' + id + '"') === 1, 'input #' + id + ' exists once');

// 2. the helpers, defined once, run for real against a stub DOM
ok(count('function crC2Read(') === 1 && count('function crC2Fill(') === 1, 'crC2Read / crC2Fill defined once each');
const grab = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) return '';
  let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  return src.slice(i, j + 1); };
const els = {}; const document = { getElementById: (id) => els[id] || null };
let crC2Read = null, crC2Fill = null;
try { ({ crC2Read, crC2Fill } = new Function('document', grab('crC2Read') + grab('crC2Fill') + 'return {crC2Read, crC2Fill};')(document)); } catch (e) {}
ok(typeof crC2Read === 'function' && typeof crC2Fill === 'function', 'helpers extract and compile');
if (crC2Read && crC2Fill) {
  for (const k of ['Name', 'Phone', 'Email']) els['pfC2' + k] = { value: '   ' };
  ok(crC2Read('pfC2') === null, 'all blank -> null (nothing stored)');
  els.pfC2Name.value = ' Jane Doe '; els.pfC2Phone.value = '(937) 555-0100';
  const r = crC2Read('pfC2');
  ok(r && r.name === 'Jane Doe' && r.phone === '(937) 555-0100' && r.email === '', 'partial -> trimmed object');
  crC2Fill('pfC2', { name: 'A', phone: 'B', email: 'C' });
  ok(els.pfC2Name.value === 'A' && els.pfC2Phone.value === 'B' && els.pfC2Email.value === 'C', 'fill writes all three');
  crC2Fill('pfC2', undefined);
  ok(els.pfC2Name.value === '' && els.pfC2Phone.value === '' && els.pfC2Email.value === '', 'fill(undefined) clears (no carry-over between clients)');
}

// 3. every writer and reader is wired
ok(count("crC2Fill('pfC2', _ck.contact2);") === 1, 'Edit client info loads the saved second contact');
ok(count("crC2Fill('pfC2', parseCkAll(pr).contact2);") === 1, 'New job for this client carries it over');
ok(count('contact2: _c2v });') === 1, 'Edit save patches checklist.contact2 (null clears it)');
ok(count('if(_c2v) _newCk.contact2 = _c2v;') === 1, 'Add project save writes it');
ok(count("contact2: crC2Read('ldC2') || undefined") === 1, 'New Lead save writes it');
ok(/\['ldFirst','ldLast','ldCompany','ldC2Name','ldC2Phone','ldC2Email',/.test(src), 'New Lead form clears it on open');

// 4. the profile card: real snippet, real output
const a = src.indexOf("var _c2 = ck.contact2 || {};"), b = a < 0 ? -1 : src.indexOf("'</div></div>';", a);
const ro = src.indexOf('function renderAcxOverview('), loc = src.indexOf("+ 'Location' +", ro), jm = src.indexOf('<div class="ja-menu" role="region"', ro);
ok(a > loc && a < jm && loc > ro, 'card sits in renderAcxOverview, after Location and before the Job Menu');
if (a > 0 && b > a) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const run = (ck) => new Function('ck', 'esc', 'ICO', 'var html = "";' + src.slice(a, b + 15) + 'return html;')(ck, esc, () => '');
  const full = run({ contact2: { name: 'Jane <b>', phone: '(937) 555-0100', email: 'j@x.co' } });
  ok(full.includes('Second Contact') && full.includes('Jane &lt;b&gt;'), 'shows the name, escaped');
  ok(full.includes('href="tel:9375550100"') && full.includes('href="mailto:j@x.co"'), 'phone dials, email opens mail');
  ok(full.includes('data-c2edit="1"'), 'pencil present');
  const none = run({});
  ok(none.includes('No second contact') && !none.includes('tel:'), 'empty client says so, no dead links');
} else ok(false, 'profile snippet found');
ok(count('function(e){' + '\n') >= 0 && /closest\('\[data-c2edit\]'\)[\s\S]{0,60}openProjModal\(currentProject\)/.test(src), 'pencil opens Edit client info');
ok(/#acxMount > \.acxc2h, #projectView #acxMount > \.acxc2sec\{ order:4; \}/.test(src), 'phone layout keeps it with Location');
{ // Community: adoptLocation() moves Location onto the community card; the second contact must go with it
  const i = src.indexOf('function adoptLocation('), j = i < 0 ? -1 : src.indexOf('\nfunction ', i + 10);
  const body = i < 0 ? '' : src.slice(i, j);
  ok(/loc\.appendChild\(sec\);[\s\S]{0,400}loc\.appendChild\(c2h\);\s*loc\.appendChild\(c2\);/.test(body), 'Community page carries the card with Location');
}

console.log(fails ? 'RED ' + fails : 'GREEN'); process.exit(fails ? 1 : 0);
