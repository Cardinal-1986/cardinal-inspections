# -*- coding: utf-8 -*-
"""Wincore Window Construction Agreement master, built FROM the ProVia master (docs/Cardinal_ProVia_Window_Contract.pdf).

Page 1: header, client block and footer kept; the ProVia options area (y 188-766) is redacted (text and line art
        removed, not masked) and the Wincore 5400 options drawn in the same styles.
Page 2: Project Terms, Notes, Contract Price, cancel line and Signatures kept; the ProVia specialty-glass / grid
        area (y 30-212) is redacted and the Wincore glass / grid / screen / hardware options drawn in its place.
Page 3: Terms & Conditions kept; ONLY the five lines that name ProVia are redacted and redrawn naming Wincore
        (scope, the manufacturer-warranty sentence, order-with, lead time left blank). Section 3 (Cardinal's own
        workmanship warranty) and every other line are untouched.
Pages 4-6: the ProVia master's own pages, unchanged (rest of T&C and both ORC 1345.23 notices).
Wincore facts: only what wincorewindows.com's 5400 Series pages say (see the report)."""
import sys
import pymupdf as F

SRC, OUT = sys.argv[1], sys.argv[2]
NAVY = (0.0, 0.188235, 0.341176)
INK = (0x1B / 255, 0x27 / 255, 0x33 / 255)      # 1779507 = #1B2733, body ink of the master
MUTE = (0x5A / 255, 0x64 / 255, 0x70 / 255)     # 5923952 = #5A6470, notes
HEAD = (0.0, 0x30 / 255, 0x57 / 255)            # 12375 = #003057, section headings
PANEL = (0.945, 0.957, 0.973)
RULE = (0.788, 0.824, 0.863)
L, R = 39.6, 572.4

d = F.open(SRC)
assert d.page_count == 6


def redact(pg, rect, line_art):
    pg.add_redact_annot(F.Rect(*rect), fill=False)
    pg.apply_redactions(images=F.PDF_REDACT_IMAGE_NONE, graphics=line_art, text=F.PDF_REDACT_TEXT_REMOVE)


def T(pg, x, y, s, size=9.0, font='helv', color=INK):
    pg.insert_text((x, y), s, fontname=font, fontsize=size, color=color)
    return x + F.get_text_length(s, fontname=font, fontsize=size)


def head(pg, y, s):            # section heading, baseline y (Helvetica-Bold 10, heading navy)
    T(pg, 46, y, s, 10.0, 'hebo', HEAD)


def panel(pg, y0, y1, rows=(), cols=()):
    sh = pg.new_shape()
    sh.draw_rect(F.Rect(L, y0, R, y1)); sh.finish(fill=PANEL, color=RULE, width=0.5)
    for y in rows:
        sh.draw_line((L, y), (R, y))
    for x in cols:
        sh.draw_line((x, y0), (x, y1))
    if rows or cols:
        sh.finish(color=RULE, width=0.25)
    sh.commit()


def boxes(pg, x, y, items, size=8.5, gap=12):
    """'[ ] item' runs on one line, like the master's selector rows"""
    for it in items:
        x = T(pg, x, y, '[ ] ' + it, size) + gap
    return x


# ---------------------------------------------------------------- page 1
p1 = d[0]
redact(p1, (38, 188, 575, 766), F.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED)
sh = p1.new_shape(); sh.draw_rect(F.Rect(L, 190.8, R, 211.8)); sh.finish(fill=NAVY, color=None); sh.commit()
x = T(p1, 48, 205, 'OPTIONS & UPGRADES ', 10.5, 'hebo', (1, 1, 1))
sh = p1.new_shape(); sh.draw_line((x - 0.5, 201.8), (x + 9.4, 201.8)); sh.finish(color=(1, 1, 1), width=0.8925); sh.commit()   # the em dash, drawn as the ProVia bar draws it
T(p1, x + 10, 205, ' WINCORE® WINDOWS', 10.5, 'hebo', (1, 1, 1))
x = T(p1, 46, 229.6, 'Replacement:', 9, 'hebo'); T(p1, x, 229.6, '  [ ] Yes   [ ] No', 9)
x = T(p1, 312, 229.6, 'New Construction:', 9, 'hebo'); T(p1, x, 229.6, '  [ ] Yes   [ ] No', 9)

head(p1, 254, 'Wincore Window Series')
panel(p1, 259.3, 300.8)
x = T(p1, 46, 272, '[ ] ', 9); T(p1, x, 272, '5400 Series', 9, 'hebo')
T(p1, 46, 284, 'Designed for remodeling applications. Replacement frame (no nailing fin), contoured exterior frame; frame and sash', 7.5, color=MUTE)
T(p1, 46, 294, 'welded at the corners; chambered vinyl profiles; 3-1/4" jamb.', 7.5, color=MUTE)

head(p1, 323, 'Wincore Vinyl Color (interior / exterior)')
chips = [((1, 1, 1), 'White', INK), ((0.906, 0.871, 0.788), 'Tan', INK), ((0.851, 0.788, 0.69), 'Clay', INK)]
cx = 38.6
for fill, name, ink in chips:
    sh = p1.new_shape(); sh.draw_rect(F.Rect(cx, 330, cx + 135.2, 347)); sh.finish(fill=fill, color=RULE if fill == (1, 1, 1) else None, width=0.5); sh.commit()
    T(p1, cx + 4.4, 341.6, ' [ ]  ' + name + ' ', 8.5, 'hebo', ink)
    cx += 133.2
T(p1, 46, 359, 'White vinyl is standard; Tan and Clay vinyl are options.', 7.5, color=MUTE)

head(p1, 380, 'Wincore Exterior Laminate Colors (optional)')
boxes(p1, 46, 396, ['Brown', 'Bronze', 'Black'], 8.5, 18)
T(p1, 46, 409, 'Chips are approximate. Confirm on Wincore samples. Not all interior finishes are available with all exterior', 7.5, 'heit', MUTE)
T(p1, 46, 418.5, "finishes; Wincore's limitations apply.", 7.5, 'heit', MUTE)

head(p1, 442, 'Window Styles & Quantities')
STY = [('Double-Hung', 'Single-Hung'), ('Casement', 'Awning'), ('Double Slider', 'Picture'), ('Bay', 'Bow'),
       ('Geometric / Shapes', None)]
y = 458
sh = p1.new_shape()
for a, b in STY:
    T(p1, 50, y, a, 9)
    sh.draw_line((169.2, y + 2.5), (306.0, y + 2.5))
    if b:
        T(p1, 309, y, b, 9)
        sh.draw_line((428.4, y + 2.5), (565.2, y + 2.5))
    y += 16
sh.finish(color=RULE, width=0.5); sh.commit()
T(p1, 46, y - 2, 'Bay: 3-lite. Bow: 3, 4 or 5 lites. Geometric shapes are custom-sized.', 7.5, 'heit', MUTE)

head(p1, 560, 'Wincore Glass (3/4" dual-pane insulating glass unit)')
panel(p1, 566, 636, rows=(601,), cols=(306,))
x = T(p1, 46, 578, '[ ] ', 9); T(p1, x, 578, 'Low E / Argon', 9, 'hebo')
T(p1, 46, 590, "Listed as standard on Wincore's 5400 spec tables.", 7.5, color=MUTE)
x = T(p1, 312, 578, '[ ] ', 9); T(p1, x, 578, 'Double Strength', 9, 'hebo')
T(p1, 312, 590, 'Optional (geometric and casement units list it as standard).', 7.5, color=MUTE)
x = T(p1, 46, 613, '[ ] ', 9); T(p1, x, 613, 'Tempered', 9, 'hebo')
T(p1, 46, 625, 'Optional safety glass.', 7.5, color=MUTE)
x = T(p1, 312, 613, 'Casement / Awning only:', 9, 'hebo')
T(p1, 312, 625, '[ ] Double Low E   [ ] Triple Glazed   [ ] Laminated', 8.5)
head(p1, 660, 'Privacy & Tinted Glass')
panel(p1, 666, 685)
x = T(p1, 48, 678.5, 'Privacy glass:', 8.5, 'hebo'); boxes(p1, x + 8, 678.5, ['Obscure', 'Rain Glass', 'Tinted Bronze', 'Tinted Grey'], 8.5)
T(p1, 46, 700, "Options vary by window style. Confirm every selection on Wincore's current order sheet.", 7.5, 'heit', MUTE)

# ---------------------------------------------------------------- page 2
p2 = d[1]
redact(p2, (38, 28, 575, 212), F.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED)
head(p2, 48, 'Grid Patterns & Construction')
panel(p2, 55, 139, rows=(86, 113))
x = T(p2, 48, 68, 'Pattern:', 9, 'hebo'); boxes(p2, x + 8, 68, ['Colonial', 'Prairie', 'Perimeter'], 9)
x = T(p2, 48, 80.5, 'Geometric (half round / eyebrow):', 8.5, 'hebo')
boxes(p2, x + 8, 80.5, ['Starburst', 'Sunburst', 'Sunray', 'Sun Starburst'], 8.5)
x = T(p2, 48, 102.5, 'Grid Type:', 9, 'hebo')
boxes(p2, x + 8, 102.5, ['Internal (between the glass, contoured)', 'Simulated Divided Lite (SDL), Casement / Awning only'], 9)
x = T(p2, 48, 129.5, 'Grid Color:', 9, 'hebo'); boxes(p2, x + 8, 129.5, ['White', 'Tan', 'Clay', 'Brass'], 9)

head(p2, 162, 'Screens & Hardware')
panel(p2, 169, 213, rows=(191,))
x = T(p2, 48, 183, 'Screen:', 9, 'hebo'); x = boxes(p2, x + 8, 183, ['Half fiberglass', 'Full fiberglass', 'Full aluminum', 'Half aluminum'], 9)
x = T(p2, 48, 205, 'Lock / handle color:', 9, 'hebo'); boxes(p2, x + 8, 205, ['White', 'Tan', 'Clay'], 9)
T(p2, 330, 205, 'Screens and options vary by window style.', 7.5, 'heit', MUTE)

# ---------------------------------------------------------------- page 3: only the lines that name ProVia
p3 = d[2]
OLD = ['the ProVia® windows and related products specified on the face of this agreement at the install address shown above. Any work not',
       "All windows are manufactured by ProVia and are covered by ProVia's published limited warranty, which is provided to",
       'the Buyer at completion. Contractor passes through, but does not extend or modify, the ProVia manufacturer warranty. Glass breakage',
       'order with ProVia, all selections are final and non-cancellable. Buyer is responsible for obtaining HOA, architectural review, and any',
       'ProVia products typically ship within 6']
NEW = ['the Wincore® windows and related products specified on the face of this agreement at the install address shown above. Any work not',
       "All windows are manufactured by Wincore and are covered by Wincore's published limited warranty, which is provided to",
       'the Buyer at completion. Contractor passes through, but does not extend or modify, the Wincore manufacturer warranty. Glass breakage',
       'order with Wincore, all selections are final and non-cancellable. Buyer is responsible for obtaining HOA, architectural review, and any',
       'Wincore products typically ship within 6-8 weeks; custom colors, sizes, and specialty glass may take longer.']
spans = {}
for b in p3.get_text('dict')['blocks']:
    for ln in b.get('lines', []):
        t = ''.join(s['text'] for s in ln['spans'])
        for i, o in enumerate(OLD):
            if t.startswith(o):
                spans[i] = (ln['spans'][0]['origin'], F.Rect(ln['bbox']))
assert sorted(spans) == [0, 1, 2, 3, 4], spans
for i in range(5):
    (ox, oy), bb = spans[i]
    r = F.Rect(bb.x0 - 1, oy - 6.0, (566 if i == 4 else bb.x1 + 1), oy + 1.6)   # 7.6 pt band around the baseline only
    p3.add_redact_annot(r, fill=False)
p3.apply_redactions(images=F.PDF_REDACT_IMAGE_NONE, graphics=F.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED, text=F.PDF_REDACT_TEXT_REMOVE)
for i in range(5):
    (ox, oy), bb = spans[i]
    fs = 8.5   # "Wincore" is wider than "ProVia": a line that would run past the margin is set a touch smaller, never re-wrapped
    while ox + F.get_text_length(NEW[i], fontname='helv', fontsize=fs) > 556: fs -= 0.05
    assert fs >= 8.2, (i, fs)
    T(p3, ox, oy, NEW[i], fs)

d.set_metadata({'title': 'Cardinal Roofing & Renovations - Wincore Window Construction Agreement',
                'author': 'Cardinal Roofing & Renovations, LLC', 'subject': 'Wincore Window Construction Agreement',
                'creator': '', 'producer': ''})
d.save(OUT, garbage=3, deflate=True)
print('wrote', OUT)
