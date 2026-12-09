#!/usr/bin/env python3
"""sidebar-drawer-mobile.svg — M4: Sidebar als Drawer am Handy.

390x844. Entscheidung F (Sidebar als Overlay): 300-px-Drawer von links mit
Kopf (Workspace + globale Suche), Sektionen BOTS/PROJECTS/EXPLORER, aktive
Zeile mit Mint-Kante. Rechts daneben der angedeutete Chat unter Scrim.
"""
from svgkit import *

W, HGT = 390, 844
HEAD = 44
BAR_Y = 754
TITLE = "Topleiste & Sidebars …"
DRAWER_W = 300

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


def drawer_head():
    out = [eyebrow(16, 30, "WORKSPACE", size=11),
           t(16, 56, "omp-web", fill=FG, size=16, weight=500, family=SANS),
           rect(12, 68, 276, 44, fill=WELL, stroke=BORDER_STRONG),
           glyph_search(32, 90, col=FAINT),
           t(46, 94, "Projekte, Sessions, Dateien", fill=FAINT, size=11.5,
             family=SANS),
           hairline(0, 124, DRAWER_W, 124)]
    return "".join(out)


def footer_row(y, label, glyph_fn):
    return (hairline(0, y, DRAWER_W, y) + glyph_fn(22, y + 22, col=LABEL)
            + t(46, y + 27, label, fill=FG, size=13, weight=500, family=SANS))


# ---- M1 base ------------------------------------------------------------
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
s.append(bubble(356, ["Und der Drawer?"], w=129))
s.append(composer())
s.append(bottom_bar(0, BAR_Y, W, 56, [
    ("Chat", glyph_chat),
    ("Projects", glyph_projects),
    ("Kalender", glyph_calendar),
    ("Bots", glyph_bot),
    ("Mehr", glyph_more),
], active_index=0, safe_bottom=34))

# ---- scrim + Drawer -----------------------------------------------------
s.append(scrim(W, HGT))
s.append(drawer(0, 0, DRAWER_W, HGT))
s.append(drawer_head())

s.append(sidebar_section(0, 132, DRAWER_W, "Bots", count=2))
s.append(sidebar_row(0, 156, DRAWER_W, 44, label="Atlas", meta="IDLE"))
s.append(sidebar_row(0, 200, DRAWER_W, 44, label="Nova", meta="BUSY"))

s.append(sidebar_section(0, 244, DRAWER_W, "Projects", count=12))
s.append(sidebar_row(0, 268, DRAWER_W, 44, label="omp-web", meta="12"))
s.append(sidebar_row(0, 312, DRAWER_W, 44, label="Topleiste", meta="3",
                     depth=1))
s.append(sidebar_row(0, 356, DRAWER_W, 44, label="Transkript-Redesign",
                     meta="4", depth=1, active=True))
s.append(sidebar_row(0, 400, DRAWER_W, 44, label="Status-Sheet", meta="1",
                     depth=1))

s.append(sidebar_section(0, 444, DRAWER_W, "Explorer", count=5))
s.append(sidebar_row(0, 468, DRAWER_W, 44, label="components/", meta="24"))
s.append(sidebar_row(0, 512, DRAWER_W, 44, label="AppShell.tsx", depth=1))
s.append(sidebar_row(0, 556, DRAWER_W, 44, label="globals.css", depth=1))
s.append(sidebar_row(0, 600, DRAWER_W, 44, label="docs/", meta="8"))
s.append(sidebar_row(0, 644, DRAWER_W, 44, label="2026-12-nav", depth=1))

s.append(footer_row(788, "Einstellungen", glyph_settings))

# ---- write -------------------------------------------------------------
with open("../sidebar-drawer-mobile.svg", "w") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
            f'viewBox="0 0 {W} {HGT}">\n')
    f.write("\n".join(s))
    f.write("\n</svg>\n")
print("wrote sidebar-drawer-mobile.svg")
