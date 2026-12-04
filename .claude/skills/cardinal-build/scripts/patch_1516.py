"""Build 1516 - the Labor Rate Schedule and the client editor each print a blank page.

Two print rules each hid every top-level element but their own view, unconditionally:
  body>*:not(#cr-ce-view)      (client editor)
  body > *:not(#cr-lrs-view)   (labor rates)
Together they hide everything. Each is now scoped to a body class that is set only while
its own view is the thing being printed (the Print button, or the browser's own print with
that view open), and removed on afterprint. The rules are edited in place, not out-specified.
"""
import io
def load(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
s = load('index.html')
def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90]); s = s.replace(a, b)

sub("@media print{body>*:not(#cr-ce-view){display:none !important}#cr-ce-view{position:static !important}",
    "@media print{body.cr-ce-printing>*:not(#cr-ce-view){display:none !important}#cr-ce-view{position:static !important}")
sub("""  body > *:not(#cr-lrs-view){display:none !important;}
  #cr-lrs-view{
    position:static !important; overflow:visible !important; display:block !important;
    background:#fff !important; color:#23303f !important;
  }""",
"""  /* 1516: scoped to the sheet being printed. Unscoped, this rule and the client editor's twin
     each hid the other's view, and both printed a blank page. */
  body.cr-lrs-printing > *:not(#cr-lrs-view){display:none !important;}
  body.cr-lrs-printing > #cr-lrs-view{display:block !important;}
  #cr-lrs-view{
    position:static !important; overflow:visible !important;
    background:#fff !important; color:#23303f !important;
  }""")
sub("""function doPrint(){
try{ window.print(); }""", """function doPrint(){
try{ if(window.crPrintScope) window.crPrintScope(); }catch(_s){}
try{ window.print(); }""")
sub("""    if((t = e.target.closest('#lrs-print'))){ try{ window.print(); }catch(_){ } return; }""",
    """    if((t = e.target.closest('#lrs-print'))){ try{ if(window.crPrintScope) window.crPrintScope(); }catch(_s){} try{ window.print(); }catch(_){ } return; }
  });
  /* 1516: which full-screen view is being printed. Set by the two Print buttons and by the browser's own
     print (beforeprint); cleared on afterprint. The shared print host (#crPrintHost) prints by itself. */
  window.crPrintScope = function(){
    var b = document.body; if(!b) return;
    b.classList.remove('cr-ce-printing', 'cr-lrs-printing');
    if(document.getElementById('crPrintHost')) return;
    var ce = document.getElementById('cr-ce-view'), lr = q('cr-lrs-view');
    if(ce && ce.classList.contains('open')) b.classList.add('cr-ce-printing');
    else if(lr && lr.style.display === 'block' && sel) b.classList.add('cr-lrs-printing');
  };
  window.addEventListener('beforeprint', function(){ try{ window.crPrintScope(); }catch(_){} });
  window.addEventListener('afterprint', function(){ try{ document.body.classList.remove('cr-ce-printing', 'cr-lrs-printing'); }catch(_){} });
  document.addEventListener('click', function(e){
    var t;""")
sub("v2026-12-04 build 1515<button", "v2026-12-04 build 1516<button")
sub("  { b: 1515, d:'2026-12-04',", "  { b: 1516, d:'2026-12-04', t:'Labor rate sheet prints again', s:'<b>Print / PDF</b> on a crew\\u2019s Labor Rate Schedule was printing a blank page. It prints the sheet again. Printing from the contract screen had the same fault and is fixed with it.' },\n  { b: 1514, d:'2026-12-04',")
save('index.html', s)
print('patched 1516')
