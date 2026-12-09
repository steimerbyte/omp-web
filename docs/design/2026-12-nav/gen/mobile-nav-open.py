#!/usr/bin/env python3
"""mobile-nav-open.svg — M2: Chat am Handy, „Mehr" getippt, Bottom-Sheet offen.

390x844. Entscheidung A: „Mehr" öffnet ein Sheet mit den restlichen Rail-
Zielen (Scheduled, Skills, Newsletters, Stats, Settings) als 44-px-Zeilen.
Scrim über Header, Chat und Bottom-Bar; Sheet mit Grabber 304 px hoch.
"""
from svgkit import *

W, HGT = 390, 844
HEAD = 44
BAR_Y = 754
TITLE = "Topleiste & Sidebars …"

s = shell(W, HGT)


def m_header():
    out = [rect(0, 0, W, HEAD, fill=BG, stroke="none"),
           hairline(0, HEAD, W, HEAD)]
    out.append(glyph_back(22, 22, col=LABEL))
    out.append(hairline(44, 12, 44, 32))
    out.append(mono_label(52, 26.5, "OMP", fill=FAINT, size=9))
    out.append(t(78, 27, TITLE, fill=FG, size=13, weight=500, family=SANS))
    out.append(status_chip(338, 22, "CPU 12%", color=MINT))
    out.append(glyph_more(368, 22, col=LABEL))
    return "".join(out)


def bubble(y, lines, w=290):
    x = W - 16 - w
    out = [rect(x, y, w, 18 + 17 * len(lines), fill=SURFACE_2, stroke=BORDER)]
    for i, line in enumerate(lines):
        out.append(t(x + 12, y + 24 + i * 17, line, fill=FG, size=12.5,
                     family=SANS))
    return "".join(out)


def body(y, text, size=12.5, fill=FG):
    return t(16, y, text, fill=fill, size=size, family=SANS)


def tool_card(y, cmd, note):
    out = [panel(16, y, 358, 74, title="BASH", strip_h=28, cross=False)]
    out.append(t(28, y + 52, cmd, fill=MUTED, size=10.5, family=MONO))
    out.append(live_dot(24, y + 65, MINT))
    out.append(mono_label(34, y + 68, note, fill=FAINT, size=9))
    return "".join(out)


def composer():
    out = [rect(16, 688, 358, 52, fill=WELL, stroke=BORDER_STRONG),
           t(30, 719, "Nachricht an omp …", fill=FAINT, size=12.5,
             family=SANS),
           rect(326, 694, 40, 40, fill=MINT, stroke="none")]
    out.append(
        f'<path d="M 338 714 H 354 M 348 708 L 354 714 L 348 720" '
        f'fill="none" stroke="{MINT_INK}" stroke-width="1.6" '
        f'stroke-linecap="round" stroke-linejoin="round"/>')
    return "".join(out)


def sheet_row(y, label, glyph_fn, meta=None):
    out = [hairline(0, y, W, y), glyph_fn(22, y + 22, col=LABEL),
           t(46, y + 27, label, fill=FG, size=13, weight=500, family=SANS)]
    if meta:
        out.append(t(350, y + 26, meta, fill=FAINT, size=9, family=MONO,
                     anchor="end", ls=0.6))
    out.append(
        f'<path d="M 366 {y + 18} L 370 {y + 22} L 366 {y + 26}" '
        f'fill="none" stroke="{FAINT}" stroke-width="1.4" '
        f'stroke-linecap="round" stroke-linejoin="round"/>')
    return "".join(out)


# ---- M1 base (chat, header, bottom bar) ---------------------------------
s.append(m_header())
s.append(mono_label(W / 2, 60, "HEUTE · 14:32", fill=FAINT, size=9,
                    anchor="middle"))
s.append(bubble(72, ["Die Topleiste scrollt auf dem Handy",
                     "waagerecht — bitte einzeilig."]))
s.append(mono_label(16, 148, "OMP", fill=LABEL, size=10))
for i, line in enumerate([
    "Header auf drei Slots: Zurück, Titel, Status.",
    "Alle Werkzeuge liegen im ⋯-Menü.",
    "Die Bottom-Bar trägt die fünf Ziele.",
]):
    s.append(body(168 + i * 18, line))
s.append(tool_card(222, "$ bun run test:gate", "142 TESTS · GATE BESTANDEN"))
s.append(body(318, "Oben rechts bleibt nur der Status-Chip."))
s.append(body(336, "Ein Tipp öffnet das Status-Sheet."))
s.append(bubble(356, ["Und der Drawer?"], w=129))
s.append(mono_label(16, 414, "OMP", fill=LABEL, size=10))
for i, line in enumerate([
    "Der Drawer trägt Bots, Projects, Explorer.",
    "Suche liegt global im Drawer-Kopf.",
    "Aktive Zeile: 3-px-Mint-Kante, kein Lärm.",
]):
    s.append(body(434 + i * 18, line))
s.append(bubble(488, ["Und der Status im Header?"], w=204))
s.append(composer())
s.append(bottom_bar(0, BAR_Y, W, 56, [
    ("Chat", glyph_chat),
    ("Projects", glyph_projects),
    ("Kalender", glyph_calendar),
    ("Bots", glyph_bot),
    ("Mehr", glyph_more),
], active_index=4, safe_bottom=34))

# ---- scrim + „Mehr"-Sheet ----------------------------------------------
s.append(scrim(W, HGT))
s.append(sheet(0, 540, W, 304))
s.append(eyebrow(16, 570, "MEHR", size=12))
s.append(hairline(0, 582, W, 582))
for i, (label, fn, meta) in enumerate([
    ("Scheduled", glyph_clock, "3"),
    ("Skills", glyph_spark, "12"),
    ("Newsletters", glyph_files, "4"),
    ("Stats", glyph_stats, "ADMIN"),
    ("Settings", glyph_settings, None),
]):
    s.append(sheet_row(590 + i * 44, label, fn, meta))

# ---- write -------------------------------------------------------------
with open("../mobile-nav-open.svg", "w") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
            f'viewBox="0 0 {W} {HGT}">\n')
    f.write("\n".join(s))
    f.write("\n</svg>\n")
print("wrote mobile-nav-open.svg")
