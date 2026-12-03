// Gate for api/web-lead.js (the website's inspection form texts the office).
//   node .claude/skills/cardinal-build/scripts/test_weblead.mjs [path-to-api/web-lead.js]
// Drives the SHIPPED handler with a recording fetch: nothing is sent anywhere.
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const target = process.argv[2] || path.join(here, '..', '..', '..', '..', 'api', 'web-lead.js');
const mod = await import(pathToFileURL(path.resolve(target)).href);
const handler = mod.default;

let fails = 0, n = 0;
function ok(cond, what){ n++; if(!cond){ fails++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); }

const SECRET = 'test-secret-not-a-real-one';
function signed(lead, opts){
  opts = opts || {};
  const ts = String(opts.ts != null ? opts.ts : Math.floor(Date.now() / 1000));
  const d = Buffer.from(JSON.stringify(lead), 'utf8').toString('base64');
  const sig = crypto.createHmac('sha256', opts.secret || SECRET).update(ts + '.' + d).digest('hex');
  return { ts: ts, d: d, sig: sig };
}
function res(){
  return { code: 0, body: null, status(c){ this.code = c; return this; }, json(b){ this.body = b; return this; } };
}
const calls = [];
let twilioStatus = 201;
globalThis.fetch = async function(url, init){
  calls.push({ url: String(url), init: init });
  return { ok: twilioStatus >= 200 && twilioStatus < 300, status: twilioStatus,
    json: async () => (twilioStatus === 201 ? { sid: 'SMx' } : { code: 21211, message: 'bad number' }) };
};
function env(over){
  for(const k of ['WEB_LEAD_SECRET','WEB_LEAD_SMS_TO','TWILIO_ACCOUNT_SID','TWILIO_AUTH_TOKEN','TWILIO_MESSAGING_SERVICE_SID','TWILIO_FROM']) delete process.env[k];
  Object.assign(process.env, { WEB_LEAD_SECRET: SECRET, WEB_LEAD_SMS_TO: '(937) 555-0100, 937-555-0101',
    TWILIO_ACCOUNT_SID: 'ACtest', TWILIO_AUTH_TOKEN: 'tok', TWILIO_MESSAGING_SERVICE_SID: 'MGtest' }, over || {});
  for(const k of Object.keys(over || {})) if(over[k] === null) delete process.env[k];
}
const LEAD = { page: 'Home page', service: 'Roof replacement', name: 'Pat Example', phone: '937-555-0142',
  address: '100 Example Ave', zip: '45400', email: '', message: 'Please call me today about my roof.' };

/* 1. the happy path: one text per office number, through the Messaging Service */
env(); calls.length = 0;
let r = res(); await handler({ method: 'POST', body: signed(LEAD) }, r);
ok(r.code === 200 && r.body.ok === true && r.body.texted === 2, 'verified request texts both office numbers');
ok(calls.length === 2 && calls.every(c => c.url.indexOf('https://api.twilio.com/2010-04-01/Accounts/ACtest/Messages.json') === 0), 'both sends go to Twilio and nowhere else');
const sent = calls.map(c => new URLSearchParams(c.init.body));
ok(sent.map(p => p.get('To')).sort().join() === '+19375550100,+19375550101', 'numbers come from WEB_LEAD_SMS_TO, normalised');
ok(sent[0].get('MessagingServiceSid') === 'MGtest' && !sent[0].get('From'), 'rides the Messaging Service');
const text = sent[0].get('Body');
ok(text.indexOf('Website inspection request (Home page)') === 0, 'text opens by saying what it is');
ok(text.indexOf('Pat Example, 937-555-0142') > 0 && text.indexOf('Roof replacement') > 0 && text.indexOf('100 Example Ave, 45400') > 0, 'name, phone, service and address are in the text');
ok(text.indexOf('"Please call me today about my roof."') > 0 && text.length <= 320, 'the message is quoted and the text fits 320 characters');

/* 2. a request cannot choose its own recipient */
env(); calls.length = 0;
r = res(); await handler({ method: 'POST', body: signed(Object.assign({ to: '+15005550006', sms_to: '+15005550006' }, LEAD, { name: 'Other Person' })) }, r);
ok(calls.length === 2 && calls.every(c => new URLSearchParams(c.init.body).get('To').indexOf('+1937555010') === 0), 'a "to" inside the request is ignored');

/* 3. refusals: nothing is sent */
async function refused(what, body, method){
  env(); calls.length = 0;
  const rr = res(); await handler({ method: method || 'POST', body: body }, rr);
  ok(calls.length === 0 && rr.body.ok === false && (rr.code === 401 || rr.code === 405), what + ' -> refused (' + rr.code + '), nothing sent');
}
await refused('no body', undefined);
await refused('unsigned body', { ts: String(Math.floor(Date.now() / 1000)), d: signed(LEAD).d });
await refused('wrong secret', signed(LEAD, { secret: 'someone-elses' }));
await refused('stamp 11 minutes old', signed(LEAD, { ts: Math.floor(Date.now() / 1000) - 660 }));
await refused('stamp 11 minutes ahead', signed(LEAD, { ts: Math.floor(Date.now() / 1000) + 660 }));
const tampered = signed(LEAD); tampered.d = Buffer.from(JSON.stringify(Object.assign({}, LEAD, { phone: '937-555-0199' }))).toString('base64');
await refused('payload changed after signing', tampered);
await refused('GET', signed(LEAD), 'GET');

/* 4. the same signed request twice sends once */
env(); calls.length = 0;
const once = signed(Object.assign({}, LEAD, { name: 'Repeat Person' }));
r = res(); await handler({ method: 'POST', body: once }, r);
const r2 = res(); await handler({ method: 'POST', body: once }, r2);
ok(calls.length === 2 && r2.body.ok === true && r2.body.texted === 0 && r2.body.repeat === true, 'a replayed request sends nothing the second time');

/* 5. missing settings answer plainly and never crash */
env({ WEB_LEAD_SMS_TO: null }); calls.length = 0;
r = res(); await handler({ method: 'POST', body: signed(Object.assign({}, LEAD, { name: 'No Number' })) }, r);
ok(calls.length === 0 && r.code === 200 && r.body.reason === 'not_configured' && r.body.missing === 'number', 'no office number set -> not_configured, nothing sent');
env({ WEB_LEAD_SECRET: null }); calls.length = 0;
r = res(); await handler({ method: 'POST', body: signed(LEAD) }, r);
ok(calls.length === 0 && r.body.reason === 'not_configured' && r.body.missing === 'secret', 'no secret set -> not_configured, nothing sent');
env({ TWILIO_AUTH_TOKEN: null }); calls.length = 0;
r = res(); await handler({ method: 'POST', body: signed(Object.assign({}, LEAD, { name: 'No Twilio' })) }, r);
ok(calls.length === 0 && r.body.reason === 'sms_not_configured', 'no Twilio keys -> sms_not_configured, nothing sent');

/* 6. a Twilio refusal is reported, without the person's details */
env(); calls.length = 0; twilioStatus = 400;
const logged = []; const realErr = console.error; console.error = (...a) => logged.push(a.join(' '));
r = res(); await handler({ method: 'POST', body: signed(Object.assign({}, LEAD, { name: 'Refused Person' })) }, r);
console.error = realErr; twilioStatus = 201;
ok(r.body.ok === false && r.body.texted === 0 && /twilio 400 code 21211/.test(r.body.error), 'a Twilio refusal comes back as an error with its code');
ok(logged.length === 1 && !/Refused Person|937-555-0142|Example Ave/.test(logged.join(' ') + JSON.stringify(r.body)), 'neither the log line nor the answer carries the person\'s details');

/* 7. the text builder on awkward input */
const long = mod.smsText({ page: 'Roofing page', name: 'A'.repeat(90), phone: '9375550142', service: 'Roof repair', address: '1 Long Rd', zip: '45400', email: 'a@example.com', message: 'x '.repeat(400) });
ok(long.length <= 320 && /\.\.\."$/.test(long), 'a very long message is cut with an ellipsis and still fits');
const bare = mod.smsText({});
ok(bare === 'Website inspection request\nNo name given, no phone given', 'an empty request still makes a readable text');
ok(mod.smsText({ name: 'Line\nBreak\u0007', phone: '1' }).indexOf('Line Break, 1') > 0, 'control characters and line breaks inside a field are flattened');
ok(mod.recipients(' 9375550100;+1 937 555 0100, bogus, 19375550101 ').join() === '+19375550100,+19375550101', 'recipient list is normalised and de-duplicated');

console.log('\n' + (n - fails) + ' of ' + n + ' passed');
process.exit(fails ? 1 : 0);
