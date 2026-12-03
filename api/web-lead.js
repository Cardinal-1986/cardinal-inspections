// api/web-lead.js — a "Book my free inspection" request on the public website
// texts the office, so a request never waits on someone opening an inbox.
//
// POST from the website's own plugin. JSON body:
//   { ts: <unix seconds>, d: <base64 of the request, JSON>, sig: <hex HMAC-SHA256(WEB_LEAD_SECRET, ts + '.' + d)> }
// The request is verified BEFORE anything is sent: a missing or wrong signature,
// or a stamp more than ten minutes off, answers 401 and sends nothing. The
// signature covers the two strings exactly as they arrive, so Vercel's body
// parsing can stay on (no raw-body read).
//
// One text goes out through the CRM's Twilio, the same gate as notify.js
// (a Messaging Service, or a bare From number), to every number in
// WEB_LEAD_SMS_TO (comma separated). The numbers live HERE, not in the request,
// so the website can never point a text anywhere else.
//
// Needs WEB_LEAD_SECRET + WEB_LEAD_SMS_TO + TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN
// + (TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM). Missing keys answer
// { ok:false, reason:'not_configured' }, never a crash. Nothing about the
// person who filled the form in is written to the logs.
import crypto from 'node:crypto';

const MAX_SKEW = 600;          // seconds either side of now
const seen = new Map();        // signatures already used on this instance: a replayed request sends nothing

export function normPhone(p){
  if(!p) return '';
  var s = String(p).trim();
  if(s.charAt(0) === '+'){ var t = s.slice(1).replace(/[^\d]/g, ''); return t ? '+' + t : ''; }
  var d = s.replace(/[^\d]/g, '');
  if(d.length === 10) return '+1' + d;
  if(d.length === 11 && d.charAt(0) === '1') return '+' + d;
  return '';
}

export function recipients(raw){
  var out = String(raw || '').split(/[,;\n]+/).map(normPhone).filter(Boolean);   /* not on spaces: "(937) 555-0100" is one number */
  return out.filter(function(v, i){ return out.indexOf(v) === i; });
}

/* Returns { ok:true, lead } or { ok:false, why }. nowSec is passed in so a test can fix the clock. */
export function verify(body, secret, nowSec){
  if(!secret) return { ok:false, why:'no secret' };
  if(!body || typeof body !== 'object') return { ok:false, why:'no body' };
  var ts = String(body.ts == null ? '' : body.ts), d = String(body.d || ''), sig = String(body.sig || '').toLowerCase();
  if(!/^\d{9,11}$/.test(ts) || !d || d.length > 8000 || !/^[a-f0-9]{64}$/.test(sig)) return { ok:false, why:'bad shape' };
  if(Math.abs(Number(nowSec) - Number(ts)) > MAX_SKEW) return { ok:false, why:'stale' };
  var want = crypto.createHmac('sha256', String(secret)).update(ts + '.' + d).digest('hex');
  if(!crypto.timingSafeEqual(Buffer.from(want, 'hex'), Buffer.from(sig, 'hex'))) return { ok:false, why:'bad signature' };
  var lead;
  try{ lead = JSON.parse(Buffer.from(d, 'base64').toString('utf8')); }catch(_e){ return { ok:false, why:'bad payload' }; }
  if(!lead || typeof lead !== 'object' || Array.isArray(lead)) return { ok:false, why:'bad payload' };
  return { ok:true, lead:lead, sig:sig };
}

function clean(v, max){
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/* The text itself. Short lines, the phone number early: it has to be tappable on a lock screen. */
export function smsText(lead){
  var page = clean(lead.page, 30), name = clean(lead.name, 60), phone = clean(lead.phone, 30);
  var service = clean(lead.service, 50), address = clean(lead.address, 80), zip = clean(lead.zip, 12);
  var email = clean(lead.email, 80), message = clean(lead.message, 400);
  var where = [address, (zip && address.indexOf(zip) < 0) ? zip : ''].filter(Boolean).join(', ');
  var lines = ['Website inspection request' + (page ? ' (' + page + ')' : '')];
  lines.push([name || 'No name given', phone || 'no phone given'].join(', '));
  if(service) lines.push(service);
  if(where) lines.push(where);
  if(email) lines.push(email);
  var head = lines.join('\n');
  var room = 318 - head.length - 3;                       /* newline + two quote marks */
  if(message && room > 12) head += '\n"' + (message.length > room ? message.slice(0, room - 3).trim() + '...' : message) + '"';
  return head.slice(0, 320);
}

export default async function handler(req, res){
  if(req.method !== 'POST'){ res.status(405).json({ ok:false, error:'POST only' }); return; }

  var secret = String(process.env.WEB_LEAD_SECRET || '').trim();
  var to = recipients(process.env.WEB_LEAD_SMS_TO);
  var twSid = String(process.env.TWILIO_ACCOUNT_SID || '').trim(), twTok = String(process.env.TWILIO_AUTH_TOKEN || '').trim();
  var twMsgSvc = String(process.env.TWILIO_MESSAGING_SERVICE_SID || '').trim(), twFrom = String(process.env.TWILIO_FROM || '').trim();
  if(!secret){ res.status(200).json({ ok:false, reason:'not_configured', missing:'secret' }); return; }

  var body = req.body;
  if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(_e){ body = null; } }
  var v = verify(body, secret, Math.floor(Date.now() / 1000));
  if(!v.ok){ res.status(401).json({ ok:false, reason:'not_verified' }); return; }

  /* a request that is verified but already used: answer ok, send nothing */
  var nowMs = Date.now();
  seen.forEach(function(at, k){ if(nowMs - at > MAX_SKEW * 2000) seen.delete(k); });
  if(seen.has(v.sig)){ res.status(200).json({ ok:true, texted:0, repeat:true }); return; }
  seen.set(v.sig, nowMs);

  if(!to.length){ res.status(200).json({ ok:false, reason:'not_configured', missing:'number' }); return; }
  if(!(twSid && twTok && (twMsgSvc || twFrom))){ res.status(200).json({ ok:false, reason:'sms_not_configured' }); return; }

  var text = smsText(v.lead);
  var twUrl = 'https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(twSid) + '/Messages.json';
  var twAuth = 'Basic ' + Buffer.from(twSid + ':' + twTok).toString('base64');
  var texted = 0, err = '';
  await Promise.all(to.map(async function(num){
    try{
      var params = { To: num, Body: text };
      if(twMsgSvc) params.MessagingServiceSid = twMsgSvc; else params.From = twFrom;
      var sr = await fetch(twUrl, { method:'POST',
        headers: { Authorization: twAuth, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(params).toString() });
      if(sr.ok){ texted++; return; }
      var code = 0;
      try{ code = Number((await sr.json()).code) || 0; }catch(_p){}
      if(!err) err = 'twilio ' + sr.status + (code ? ' code ' + code : '');
    }catch(_e){ if(!err) err = 'twilio unreachable'; }
  }));
  if(err) console.error('[web-lead] ' + err + ' (' + texted + ' of ' + to.length + ' sent)');
  res.status(200).json(err ? { ok: texted > 0, texted: texted, of: to.length, error: err } : { ok:true, texted: texted, of: to.length });
}
