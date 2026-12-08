"""perch 30b gate: made-up cc_job_contacts / cc_job_records rows that only Theo and Joan get (the database's rule), and
checks that an admin sees the name, a tel: link, Completed, invoices and crew labor on the CompanyCam job, while a rep
sees none of it and Perch never even asks the two tables."""
import io

P = '.claude/skills/cardinal-build/scripts/gate_perch1.mjs'
s = io.open(P, encoding='utf-8', newline='').read()
assert '\r\n' not in s


def sub(t, old, new):
    assert t.count(old) == 1, (t.count(old), old[:80])
    return t.replace(old, new)


ANCH = "        if (name === 'past_installs_private') rows = who() === 'theo@cardinalrenovations.net' ? priv.slice() : [];   /* the database's rule: admins only */\n"
s = sub(s, ANCH, ANCH +
        "        /* perch 30b: a CompanyCam job's matched records (made-up), answered only to Theo and Joan, as the database's rule does */\n"
        "        { const ccAdm = /^(theo|joan)@cardinalrenovations\\.net$/.test(who());\n"
        "          if (name === 'cc_job_contacts') rows = ccAdm ? [{ cc_project_id: 'j1', name: 'Pat Sampleton', phones: ['(937) 555-0142', '937-555-0199'], email: 'pat@sample.test', source: 'CRM', grade: 'A' }] : [];\n"
        "          if (name === 'cc_job_records') rows = ccAdm ? [{ cc_project_id: 'j1', completed: true, completed_date: '2025-06', completed_evidence: 'CRM stage Closed; Past job (roof, installed 2025-06)', invoices: 'Invoice2go #12 2025-06-23 total 12345.00 | AccuLynx job value 12345.00, paid 0.00, balance 12345.00', crew_labor: 'Sample Crew: bill 1001 2025-06-20 2500.00 (CRM crew bill, auto) | Other: pay ? (Past job roof)' }] : [];\n"
        "          if (/^cc_job_/.test(name) && rows.length && st.inf) rows = rows.filter(r => st.inf[1].indexOf(String(r[st.inf[0]])) !== -1); }\n")

TEST = r"""
/* perch 30b: names, phones, completed, invoices and crew labor on a CompanyCam job, Theo and Joan only */
for (const [key, url] of [['perch 30b admin', P19 + '?wide'], ['perch 30b rep', P19]]) {
  await RUN20(key, { __ccTok: true }, [CCF20], async (pg, o) => {
    await pg.goto(url); await READY19(pg);
    await CLK15(pg, '#menuBtn'); await pg.waitForSelector('#drawer [data-go="ccjobs"]'); await CLK15(pg, '#drawer [data-go="ccjobs"]');
    await WAITF(pg, () => document.querySelectorAll('#cclist .prow[data-ccjob]').length === 2, null, 5000); await pg.waitForTimeout(500);
    o.l = await EV15(pg, () => ({ rows: [...document.querySelectorAll('#cclist .prow')].map(b => b.innerText.replace(/\s+/g, ' ').trim()) }));
    await CLK15(pg, '#cclist .prow[data-ccjob="j1"]'); await WAITF(pg, () => document.querySelectorAll('#ccsec [data-ccph]').length === 2, null, 5000); await pg.waitForTimeout(500);
    o.j = await EV15(pg, () => { const c = document.querySelector('#ccinfo .cci'); return { card: !!c, text: c ? c.innerText.replace(/\s+/g, ' ') : '', tel: [...document.querySelectorAll('#ccinfo a[href^="tel:"]')].map(a => a.getAttribute('href')), mail: [...document.querySelectorAll('#ccinfo a[href^="mailto:"]')].length, app: document.getElementById('app').innerText, asks: window.__calls.selects.filter(x => /^cc_job_/.test(x.table)).map(x => x.table) }; });
  }, PHONE19);
}
{ const a = LD['perch 30b admin'] || {}, r = LD['perch 30b rep'] || {}, al = a.l || {}, aj = a.j || {}, rl = r.l || {}, rj = r.j || {};
  ok(/Pat Sampleton · \(937\) 555-0142 · Completed Jun 2025/.test((al.rows || [])[0] || '') && !/Sampleton|Completed/.test((al.rows || [])[1] || ''), 'perch 30b: on the CompanyCam jobs list Theo sees the matched name, the first phone and the completed month under the job that has them, and nothing under the one that has none', al);
  ok(aj.card && /Pat Sampleton/.test(aj.text) && /pat@sample\.test/.test(aj.text) && aj.mail === 1 && (aj.tel || []).join() === 'tel:+19375550142,tel:+19375550199', 'perch 30b: the job page shows the customer, both phones as tap-to-call links and the email', aj);
  ok(/Completed Jun 2025/i.test(aj.text) && /CRM stage Closed/.test(aj.text) && /\$12,345\.00/.test(aj.text) && /Invoice2go #12/.test(aj.text) && /October export/.test(aj.text) && /\$2,500\.00/.test(aj.text) && /Sample Crew: bill 1001/.test(aj.text) && /CRM crew bill/.test(aj.text), 'perch 30b: Completed with its evidence, each invoice line with its source and money written as dollars, the AccuLynx note, and the crew labor lines with their source', aj.text);
  ok((aj.asks || []).filter(t => t === 'cc_job_contacts').length >= 1 && (aj.asks || []).filter(t => t === 'cc_job_records').length >= 1, 'perch 30b: for Theo, Perch reads the two tables straight with his own sign-in', aj.asks);
  ok(rl.rows && rl.rows.length === 2 && !/Sampleton|Completed|555-/.test(rl.rows.join(' ')) && rj.card === false && !/Sampleton|555-|\$|Crew labor|Invoices|Job records/.test(rj.app || '') && (rj.asks || []).length === 0, 'perch 30b: a rep sees none of it, and Perch never asks the two tables for anyone but Theo and Joan', { rows: rl.rows, card: rj.card, asks: rj.asks }); }
"""
ANCH2 = "\n/* the route itself (api/perch-cc.js next to this page), run here in node against a stand-in database and storage: made-up\n"
s = sub(s, ANCH2, TEST + ANCH2)
io.open(P, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
