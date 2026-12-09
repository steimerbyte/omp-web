#!/usr/bin/env python3
"""chat-mobile-nav.svg — M1: Chat am Handy, kompakter Header + Bottom-Bar.

390x844. Entscheidungen A (Bottom-Bar, 5 Ziele + Mehr), B (⋯-Menü) und
E (Status-Chip) in einer Ansicht. Kein Rail, keine Sidebar, keine
horizontale Scroll-Zone. Bottom-Bar 56 px + 34 px Safe-Area, Slots 78 px.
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


# ---- header + transcript ------------------------------------------------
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

s.append(bubble(516, ["Und der Status im Header?"], w=204))

s.append(mono_label(16, 575, "OMP", fill=LABEL, size=10))
s.append(body(595, "Chip + Sheet, wie im Mock rechts."))
s.append(body(613, "System oben, Session darunter."))
s.append(live_dot(22, 648, MINT))
s.append(mono_label(32, 651, "OMP SCHREIBT …", fill=FAINT, size=9))

# ---- composer + bottom bar ---------------------------------------------
s.append(composer())
s.append(bottom_bar(0, BAR_Y, W, 56, [
    ("Chat", glyph_chat),
    ("Projects", glyph_projects),
    ("Kalender", glyph_calendar),
    ("Bots", glyph_bot),
    ("Mehr", glyph_more),
], active_index=0, safe_bottom=34))

# ---- write -------------------------------------------------------------
with open("../chat-mobile-nav.svg", "w") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
            f'viewBox="0 0 {W} {HGT}">\n')
    f.write("\n".join(s))
    f.write("\n</svg>\n")
print("wrote chat-mobile-nav.svg")
