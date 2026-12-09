#!/usr/bin/env python3
"""mobile-top-grid.svg — Draft: Handy-Navigation als 3×3-Grid OBEN.

390×844. Entscheidung A (Owner-Änderung): keine Bottom-Bar; die Navigation
liegt oben als 3×3-Grid grosser Icons (8 Ziele + 1 Belegung). Zwei Zustände
in einem Screen: geschlossen (nur Header) und offen (Grid unter dem Header).
Animations-Spec als Mono-Block im Screen dokumentiert.
"""
from svgkit import *

W, HGT = 390, 844
HEAD = 44
GRID_COLS, GRID_ROWS = 3, 3
CELL = 96          # Touch-Zelle (gross, Owner: "grosse Icons")
GAP = 8
GRID_W = GRID_COLS * CELL + (GRID_COLS - 1) * GAP   # 304
GRID_X = (W - GRID_W) / 2                           # 43
GRID_Y = HEAD + 12                                  # 56
GRID_H = GRID_ROWS * CELL + (GRID_ROWS - 1) * GAP   # 304

s = shell(W, HGT)

# ---- Header (geschlossen: Titel + Grid-Trigger) -------------------------
s.append(rect(0, 0, W, HEAD, fill=BG, stroke="none"))
s.append(hairline(0, HEAD, W, HEAD))
s.append(glyph_back(22, 22, col=LABEL))
s.append(hairline(44, 12, 44, 32))
s.append(mono_label(52, 26.5, "OMP", fill=FAINT, size=9))
s.append(t(78, 27, "Topleiste & Sidebars …", fill=FG, size=13, weight=500,
           family=SANS))
# Grid-Trigger rechts (3×3-Punkte-Raster)
s.append(rect(338, 6, 34, 32, fill=MINT_SOFT, stroke=MINT_BORDER))
for gx in (348, 355, 362):
    for gy in (14, 22, 30):
        s.append(f'<circle cx="{gx}" cy="{gy}" r="1.6" fill="{MINT}"/>')

# ---- Offener Zustand: 3×3-Grid grosser Icons ----------------------------
targets = [
    ("CHAT", glyph_chat, True),
    ("PROJEKTE", glyph_projects, False),
    ("KALENDER", glyph_calendar, False),
    ("SCHEDULED", glyph_clock, False),
    ("SKILLS", glyph_spark, False),
    ("NEWSLETTER", glyph_bot, False),
    ("STATS", glyph_stats, False),
    ("SETTINGS", glyph_settings, False),
    ("NEU", glyph_plus, False),
]
for i, (label, fn, active) in enumerate(targets):
    r, c = divmod(i, GRID_COLS)
    x = GRID_X + c * (CELL + GAP)
    y = GRID_Y + r * (CELL + GAP)
    # Zelle: Plate mit Hairline; aktiv = Mint-Kante + weiche Fläche
    if active:
        s.append(rect(x, y, CELL, CELL, fill=MINT_SOFT, stroke=MINT_BORDER))
        s.append(rect(x, y, 3, CELL, fill=MINT, stroke="none"))
    else:
        s.append(rect(x, y, CELL, CELL, fill=SURFACE, stroke=BORDER))
    # Icon gross (24 px Glyph, skaliert via Transform um die Zellmitte)
    cx, cy = x + CELL / 2, y + CELL / 2 - 10
    col = MINT if active else LABEL
    s.append(f'<g transform="translate({cx} {cy}) scale(1.5) translate({-cx} {-cy})">'
             f'{fn(cx, cy, col=col)}</g>')
    # Label unter dem Icon
    s.append(t(cx, y + CELL - 14, label, fill=col, size=9, weight=500,
               family=MONO, anchor="middle", ls=0.5))
    # Stagger-Andeutung: opake Zellen bekommt leicht höhere Deckkraft
    # (im SVG statisch angedeutet, Spec unten)
    if i in (0, 4, 8):
        s.append(rect(x + CELL - 10, y + 6, 4, 4, fill=BORDER_STRONG,
                      stroke="none"))

# ---- Chat andeutet darunter (offener Zustand ueberlagert) ---------------
s.append(rect(0, GRID_Y + GRID_H + 16, W, HGT - (GRID_Y + GRID_H + 16),
              fill=BG, stroke="none"))
s.append(hairline(0, GRID_Y + GRID_H + 16, W, GRID_Y + GRID_H + 16))
s.append(t(16, GRID_Y + GRID_H + 44, "Chat läuft darunter …", fill=FAINT,
           size=12, family=SANS))

# ---- Animations-Spec (Mono-Block unten) ---------------------------------
sy = HGT - 172
s.append(rect(12, sy, W - 24, 160, fill=SURFACE, stroke=BORDER))
s.append(mono_label(24, sy + 20, "// ANIMATIONS-SPEC //", fill=LABEL, size=10))
spec = [
    "Öffnen:  Stagger 40 ms/Zelle (0→8),",
    "          220 ms, opacity 0→1, translateY 8→0,",
    "          ease cubic-bezier(.16,1,.3,1).",
    "Schliessen: umgekehrt (8→0), 160 ms, ohne Y.",
    "Hover:   Zelle #ffffff0a, Icon 1.0→1.06, 160 ms.",
    "Press:   Icon 0.96, 90 ms, Release springt zurueck.",
    "Aktiv:   3 px Mint-Kante links + Mint-soft (kein Puls).",
    "Reduced-motion: alles entfaellt, Grid sofort.",
]
for i, line in enumerate(spec):
    s.append(t(24, sy + 40 + i * 15, line, fill=MUTED, size=10, family=MONO))

# ---- Messung / Legende --------------------------------------------------
s.append(mono_label(16, sy - 12, "DRAFT · ENTSCHEIDUNG A (GEAENDERT) · 3×3-GRID OBEN",
                    fill=FAINT, size=9))

# ---- write ---------------------------------------------------------------
with open("../mobile-top-grid.svg", "w", encoding="utf-8") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
            f'viewBox="0 0 {W} {HGT}">\n')
    f.write("\n".join(s))
    f.write("\n</svg>\n")
print("wrote ../mobile-top-grid.svg")