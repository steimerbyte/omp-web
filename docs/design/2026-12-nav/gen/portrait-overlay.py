#!/usr/bin/env python3
"""portrait-overlay.svg — P1: Portrait/Vertikal 1080x1920, Sidebar als Overlay.

1080x1920. Entscheidung F: Rail 48 px fix links (C), Header 48 px einzeilig
ohne Scroll (B), Sidebar 300 px als Overlay von links mit Scrim 0,45 und
markiertem Toggle im Header. Chat-Bereich: 1080 - 48 - 300 = 732 px = 67,8 %.
"""
from svgkit import *

W, HGT = 1080, 1920
RAIL, HEAD, SB = 48, 48, 300
# Overlay, nicht Push: der Chat behält seine volle Breite (1032 px); die
# Sidebar liegt DARÜBER und verdeckt nur die linke Spalte.
CHAT_X, CHAT_W = RAIL, W - RAIL              # 48, 1032  (Chat bleibt voll)
COL_X = CHAT_X + 28                          # 76  (Transkript-Spalte)
COL_R = W - 28                               # 1052
COL_W = COL_R - COL_X                        # 976
VIS_X, VIS_W = RAIL + SB, W - RAIL - SB      # 348, 732 (sichtbar hinter Drawer)


def glyph_panel(cx, cy, col=MINT, sw=1.3):
    """Sidebar-toggle glyph: panel with a fixed left column."""
    return (rect(cx - 7, cy - 5, 14, 10, fill="none", stroke=col, sw=sw)
            + hairline(cx - 3, cy - 5, cx - 3, cy + 5, col, sw))


def user_msg(x, y, w, h, meta, lines):
    out = [rect(x, y, w, h, fill=SURFACE, stroke=BORDER),
           t(x + w - 16, y + 20, meta, fill=FAINT, size=9, family=MONO,
             anchor="end", ls=0.3)]
    for i, line in enumerate(lines):
        out.append(t(x + 16, y + 46 + i * 24, line, fill=FG, size=14))
    return "".join(out)


s = shell(W, HGT)

# ---- chat ground + transcript -------------------------------------------
s.append(rect(CHAT_X, HEAD, CHAT_W, HGT - HEAD, fill=BG, stroke="none"))

s.append(t(COL_X, 104, "Navigation-Redesign", size=26, weight=500))
s.append(mono_label(COL_X, 130, "Navigator · omp-web · 4F2A", fill=FAINT,
                    size=10))
s.append(mono_label(COL_R, 130, "14:22", fill=FAINT, size=10, anchor="end"))
s.append(hairline(COL_X, 152, COL_R, 152))
s.append(eyebrow(COL_X, 182, "SESSION 4F2A", size=10))
s.append(mono_label(COL_R, 182, "LIVE · NAVIGATOR", fill=FAINT, size=9,
                    anchor="end"))
s.append(hairline(COL_X, 196, COL_R, 196))

s.append(user_msg(COL_R - 432, 214, 432, 112, "DU · 14:22",
                  ["Die Topleiste scrollt auf vertikalen",
                   "Screens. Bitte Sidebar als Overlay,",
                   "Header einzeilig."]))

s.append(eyebrow(COL_X, 360, "NAVIGATOR", size=10))
s.append(t(COL_X, 396,
           "Verstanden. Drei feste Ebenen ersetzen die scrollende Topleiste:",
           size=15))
for i, (num, txt) in enumerate([
        ("01", "Rail 48 px — nur globale Ziele"),
        ("02", "Header 48 px — einzeilig, mit festen Slots"),
        ("03", "Sidebar 300 px — Overlay mit Toggle")]):
    s.append(t(COL_X, 432 + i * 28, num, fill=MINT, size=10, family=MONO,
               ls=0.6))
    s.append(t(COL_X + 38, 432 + i * 28, txt, fill=MUTED, size=14))
s.append(t(COL_X, 524,
           "Overlay offen: Chat 1032 px (95,6 %), sichtbar 732 px (67,8 %).",
           fill=MUTED, size=14))

s.append(panel(COL_X, 548, COL_W, 208,
               title="// EDIT  components/AppShell.tsx //"))
for y, line, col in [
        (588, "@@ —1512  topbar", FAINT),
        (614, "-  overflow-x: auto;", RED),
        (640, "+  overflow: hidden;", MINT),
        (666, "+  display: grid; grid-template-columns: 48px 1fr;", MINT),
        (692, "+  --sidebar: 300px; /* overlay */", MINT),
        (718, "+  border-bottom: 1px solid var(--border);", MUTED)]:
    s.append(t(COL_X + 18, y, line, fill=col, size=11, family=MONO))

s.append(t(COL_X, 792,
           "Kein horizontales Scrollen mehr — der Header bleibt in einer Zeile.",
           fill=MUTED, size=14))

s.append(user_msg(COL_R - 200, 818, 200, 88, "DU · 14:24", ["Und der Explorer?"]))

s.append(eyebrow(COL_X, 938, "NAVIGATOR", size=10))
s.append(t(COL_X, 974,
           "Er bleibt die dritte Sektion — ein Scroll, Sticky-Header, unter",
           fill=MUTED, size=14))
s.append(t(COL_X, 998, "PROJECTS statt am unteren Rand versteckt.",
           fill=MUTED, size=14))

s.append(panel(COL_X, 1022, COL_W, 160,
               title="// READ  globals.css  1725–1755 //"))
for y, line, col in [
        (1062, "@@  sidebar · mobile", FAINT),
        (1086, "-  width: 280px; max-width: 85vw;", RED),
        (1110, "+  width: 300px; top: 48px; bottom: 0;", MINT),
        (1134, "+  backdrop: scrim(0.45); /* overlay */", MINT),
        (1158, "@@  toggle → header slot, mint edge @@", FAINT)]:
    s.append(t(COL_X + 18, y, line, fill=col, size=11, family=MONO))

s.append(t(COL_X, 1218,
           "Der Toggle sitzt im Header und trägt die Mint-Kante, solange die",
           fill=MUTED, size=14))
s.append(t(COL_X, 1242, "Sidebar offen ist.", fill=MUTED, size=14))

s.append(user_msg(COL_R - 456, 1272, 456, 88, "DU · 14:26",
                  ["Und die Rail auf Touch? Acht Icons sind zu viel."]))

s.append(eyebrow(COL_X, 1392, "NAVIGATOR", size=10))
s.append(t(COL_X, 1428,
           "Unter 640 px verschwindet sie; die Bottom-Bar übernimmt mit fünf",
           fill=MUTED, size=14))
s.append(t(COL_X, 1452,
           'Zielen und „Mehr“ für den Rest — 56-px-Touch-Ziele, Safe-Area unten.',
           fill=MUTED, size=14))
for i, (num, txt) in enumerate([
        ("01", "Bottom-Bar — 5 Ziele + Mehr"),
        ("02", "Touch-Ziele 56 × 56 px, Safe-Area unten")]):
    s.append(t(COL_X, 1488 + i * 28, num, fill=MINT, size=10, family=MONO,
               ls=0.6))
    s.append(t(COL_X + 38, 1488 + i * 28, txt, fill=MUTED, size=14))

s.append(hairline(COL_X, 1562, COL_R, 1562))
s.append(eyebrow(714, 1592, "BEREIT", size=10, anchor="middle"))

# composer
s.append(rect(COL_X, 1772, COL_W, 88, fill=SURFACE, stroke=BORDER))
s.append(t(COL_X + 18, 1810, "Nachricht an den Agenten …", fill=FAINT,
           size=14))
s.append(mono_label(COL_X + 18, 1844,
                    "Shift+Enter Zeilenumbruch · / Befehle", fill=FAINT,
                    size=9))
s.append(mono_label(COL_R - 68, 1844, "V4 · 128K", fill=FAINT, size=9,
                    anchor="end"))
s.append(rect(COL_R - 52, 1796, 40, 40, fill=MINT, stroke="none"))
s.append(glyph_chevron(COL_R - 32, 1816, col=INK, sw=1.6, direction="right"))

# ---- overlay state: scrim, wafer, chrome --------------------------------
s.append(f'<rect x="{CHAT_X}" y="{HEAD}" width="{CHAT_W}" height="{HGT - HEAD}" '
         f'fill="#000000" opacity="0.45"/>')
s.append(wafer(420, 1660, 180, 60, rot=90, opacity=0.14, blur=40))

# rail
s.append(rect(0, 0, RAIL, HGT, fill=WELL, stroke="none"))
s.append(hairline(RAIL, 0, RAIL, HGT))
s.append(rect(12, 12, 24, 24, fill="none", stroke=BORDER_STRONG))
s.append(crosshair(24, 24, ink=FG, arm=4))
s.append(hairline(8, 56, 40, 56))
for i, (fn, active) in enumerate([
        (glyph_plus, False), (glyph_projects, True), (glyph_calendar, False),
        (glyph_clock, False), (glyph_spark, False), (glyph_files, False),
        (glyph_stats, False), (glyph_settings, False)]):
    s.append(rail_item(0, 68 + i * 52, RAIL, fn, active=active))
s.append(hairline(8, 1816, 40, 1816))
s.append(f'<circle cx="24" cy="1850" r="12" fill="{SURFACE}" '
         f'stroke="{BORDER}"/>')
s.append(t(24, 1854, "O", size=11, family=MONO, anchor="middle", fill=LABEL))
s.append(live_dot(33, 1859))

# header (one line, no horizontal scroll)
s.append(header(RAIL, 0, W - RAIL, HEAD))
s.append(glyph_back(68, 24, col=LABEL))
s.append(mono_label(84, 28, "OMP-WEB / SESSIONS", fill=FAINT, size=10))
s.append(t(564, 29, "Navigation-Redesign", size=14, weight=500,
           anchor="middle"))
# action 1: sidebar toggle, marked (mint edge) = overlay is open
s.append(rect(878, 7, 34, 34, fill=MINT_SOFT, stroke=MINT_BORDER))
s.append(rect(878, 7, 2, 34, fill=MINT, stroke="none"))
s.append(glyph_panel(895, 24, col=MINT))
# action 2: full history
s.append(rect(918, 7, 34, 34, fill=SURFACE, stroke=BORDER))
s.append(glyph_clock(935, 24, col=LABEL))
# overflow menu + status chip
s.append(rect(958, 7, 34, 34, fill=SURFACE, stroke=BORDER))
s.append(glyph_more(975, 24, LABEL))
s.append(status_chip(1064, 24, "CPU 12%"))

# sidebar overlay (drawer over the chat, from the left edge of the chat)
s.append(drawer(RAIL, HEAD, SB, HGT - HEAD, title="WORKSPACE"))
s.append(hairline(RAIL + SB, HEAD, RAIL + SB, HGT, color=BORDER_STRONG))
s.append(hairline(325, 70, 339, 84, LABEL))
s.append(hairline(339, 70, 325, 84, LABEL))
s.append(t(64, 114, "omp-web", size=15, weight=500))
s.append(mono_label(332, 114, "12 Projekte", fill=FAINT, size=9,
                    anchor="end"))
s.append(rect(64, 140, 268, 36, fill=WELL, stroke=BORDER))
s.append(glyph_search(82, 158, col=FAINT))
s.append(t(98, 162, "Projekte, Sessions, Dateien", fill=FAINT, size=12))
s.append(mono_label(320, 162, "Strg K", fill=FAINT, size=9, anchor="end"))

s.append(sidebar_section(RAIL, 196, SB, "BOTS", count=3))
for i, (name, meta, active) in enumerate([
        ("Navigator", "LIVE", True),
        ("Reviewer", "IDLE", False),
        ("Scribe", "IDLE", False)]):
    s.append(sidebar_row(RAIL, 224 + i * 44, SB, 44, label=name, meta=meta,
                         active=active))

s.append(sidebar_section(RAIL, 372, SB, "PROJECTS", count=5))
for i, (name, meta, depth) in enumerate([
        ("omp-web", "12", 0),
        ("Navigation-Redesign", "4F2A", 1),
        ("Topleiste", "9", 1),
        ("Sidebar-Overlay", "7", 1),
        ("Kalender", "4", 1),
        ("openscale", "5", 0),
        ("kraftwerk", "2", 0),
        ("docs-site", "3", 0),
        ("grafana", "1", 0)]):
    s.append(sidebar_row(RAIL, 400 + i * 44, SB, 44, label=name, meta=meta,
                         depth=depth))

s.append(sidebar_section(RAIL, 812, SB, "EXPLORER"))
EXPLORER = [
    ("components/", 0, "18"), ("AppShell.tsx", 1, "+42"),
    ("AppRail.tsx", 1, "+8"), ("SessionSidebar.tsx", 1, "+126"),
    ("TopBar.tsx", 1, "NEU"), ("globals.css", 1, "+64"),
    ("lib/", 0, "31"), ("omp-theme.ts", 1, None),
    ("nav-layout.ts", 1, "+88"), ("theme-tokens.ts", 1, "+12"),
    ("app/", 0, "9"), ("layout.tsx", 1, None),
    ("page.tsx", 1, None), ("chat/", 0, "12"),
    ("ChatWindow.tsx", 1, "+31"), ("MessageView.tsx", 1, None),
    ("Composer.tsx", 1, "+19"), ("docs/", 0, "7"),
    ("design/", 1, "4"), ("2026-12-nav/", 2, "2"),
    ("BRIEF.md", 3, None), ("portrait-overlay.svg", 3, "NEU"),
]
for i, (name, depth, meta) in enumerate(EXPLORER):
    s.append(sidebar_row(RAIL, 840 + i * 44, SB, 44, label=name, meta=meta,
                         depth=depth))

s.append(hairline(RAIL, 1812, RAIL + SB, 1812))
s.append(f'<circle cx="68" cy="1846" r="11" fill="{SURFACE}" '
         f'stroke="{BORDER}"/>')
s.append(t(68, 1850, "O", size=10, family=MONO, anchor="middle", fill=LABEL))
s.append(t(88, 1851, "omp", size=13, weight=500))
s.append(mono_label(332, 1851, "Tenant", fill=FAINT, size=9, anchor="end"))
s.append(mono_label(64, 1886, "Sidebar 300 px · Overlay", fill=FAINT, size=9))

# ---- Messung: Overlay, nicht Push. Chat bleibt 1032 px (95,6 %), sichtbar
# hinter dem Drawer 732 px (67,8 %) — beide groesser als 60 % (648 px).
s.append(hairline(VIS_X, 1904, W, 1904, color=BORDER_STRONG))
s.append(hairline(VIS_X, 1899, VIS_X, 1909, color=BORDER_STRONG))
s.append(hairline(W - 1, 1899, W - 1, 1909, color=BORDER_STRONG))
s.append(mono_label(714, 1896, "OVERLAY OFFEN: CHAT 1032 PX (95,6 %), SICHTBAR 732 PX (67,8 %)",
                    fill=FAINT, size=9, anchor="middle"))
s.append(mono_label(COL_X, 1896, "P1 · 1080×1920 · Entscheidung F",
                    fill=FAINT, size=9))

# ---- write --------------------------------------------------------------
with open("../portrait-overlay.svg", "w", encoding="utf-8") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
            f'viewBox="0 0 {W} {HGT}">\n')
    f.write("\n".join(s))
    f.write("\n</svg>\n")
print("wrote ../portrait-overlay.svg")
