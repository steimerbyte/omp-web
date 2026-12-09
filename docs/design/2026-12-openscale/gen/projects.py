#!/usr/bin/env python3
"""projects.svg — dashboard: header, priority chips, card grid, create dialog."""
from svgkit import *

W, HGT = 1440, 900
RAIL = 48
s = shell(W, HGT)
CX = RAIL + 32           # content margin
CW = W - RAIL - 64

# ---- header band ----
s.append(hairline(RAIL, 76, W, 76))
s.append(t(CX, 40, "Projects", fill=FG, size=22, weight=300, family=DISPLAY))
s.append(rect(W - 32 - 300, 22, 220, 34, fill=WELL, stroke=BORDER))
s.append(t(W - 32 - 286, 44, "Search…", fill=FAINT, size=12))
s.append(mono_label(W - 32 - 300 - 20, 44, "12 · 4 RUNNING", fill=MUTED,
                    size=10, anchor="end"))
GAP = 16
GW = (CW - 3 * GAP) / 4  # card width: 4 per row inside the frame
s.append(btn(W - 32 - 68, 22, 68, 34, "+ New", primary=True))

# ---- priority chips ----
chips = [("now", 3, True), ("important", 2, False), ("later", 4, False),
         ("done", 2, False), ("parked", 1, False)]
cx = CX
cy = 100
for name, count, active in chips:
    wch = chip_w(name, 11) + 24
    if active:
        s.append(rect(cx, cy, wch, 30, fill="#ffffff0f", stroke=BORDER_STRONG))
        s.append(rect(cx, cy, wch, 2, fill=MINT))
        s.append(t(cx + 12, cy + 20, name.upper(), fill=FG, size=11,
                   weight=500, family=MONO, ls=0.6))
    else:
        s.append(rect(cx, cy, wch, 30, fill="none", stroke=BORDER))
        s.append(t(cx + 12, cy + 20, name.upper(), fill=MUTED, size=11,
                   weight=500, family=MONO, ls=0.6))
    s.append(t(cx + wch - 12, cy + 20, str(count), fill=MINT if active else FAINT,
               size=11, anchor="end", family=MONO,
               style='font-feature-settings:"tnum" 1'))
    cx += wch + 10

# ---- card grid ----
grid_top = 160
gw, gh, gap = GW, 168, GAP
cards = [
    ("omp-web", "feat/transcript-redesign", "now", 14, "2.1 GB", "14:32", True),
    ("omp-companion", "main", "now", 3, "410 MB", "yesterday", True),
    ("zgx-infra", "k3s-manifests", "important", 7, "88 MB", "mon", False),
    ("pkm-vault", "—", "later", 2, "1.4 GB", "dec 2", False),
    ("starsearch", "main", "later", 0, "62 MB", "nov 28", False),
    ("dotfiles", "main", "done", 5, "12 MB", "dec 1", False),
]

cards.append(("omp-web — backup", "backup/2026-12", "parked", 0, "2.1 GB",
              "dec 5", False))
cards.append(("omp-web — archive", "archive/pre-transcript", "done", 9,
              "1.9 GB", "nov 30", False))
for i, (name, branch, prio, chats, size, when, running) in enumerate(cards):
    gx = CX + (i % 4) * (gw + gap)
    gy = grid_top + (i // 4) * (gh + gap)
    s.append(rect(gx, gy, gw, gh, fill=SURFACE, stroke=BORDER))
    s.append(corner_ticks(gx, gy, gw, gh, ink=WHITE, arm=4))
    # plate strip
    s.append(rect(gx, gy, gw, 32, fill="#ffffff05", stroke=BORDER))
    s.append(hairline(gx, gy + 32, gx + gw, gy + 32))
    s.append(mono_label(gx + 12, gy + 21, prio.upper(), fill=MUTED, size=10))
    if running:
        s.append(live_dot(gx + gw - 18, gy + 16, MINT))
    # name
    s.append(t(gx + 16, gy + 62, name, fill=FG, size=15, weight=500))
    s.append(mono_label(gx + 16, gy + 82, branch, fill=FAINT, size=10, ls=0.6))
    # metrics row
    my = gy + 112
    metrics = [("chats", str(chats)), ("size", size)]
    mx = gx + 16
    for lbl, val in metrics:
        s.append(mono_label(mx, my, lbl, fill=FAINT, size=10))
        s.append(t(mx, my + 20, val, fill=FG, size=15, weight=300,
                   family=DISPLAY, style='font-feature-settings:"tnum" 1'))
        mx += 96
    s.append(t(gx + gw - 16, my + 20, when, fill=FAINT, size=10.5,
               anchor="end", family=MONO))
    s.append(hairline(gx + 16, gy + gh - 34, gx + gw - 16, gy + gh - 34))
    s.append(mono_label(gx + 16, gy + gh - 14, "last activity", fill=FAINT,
                        size=10))
    s.append(t(gx + gw - 16, gy + gh - 14, "open →", fill=MUTED, size=11,
               anchor="end", family=MONO))

# ---- create dialog (overlay state shown in a corner) ----
DX, DY, DW, DH = W - 32 - 380, 560, 380, 300
s.append(rect(RAIL, 0, W - RAIL, HGT, fill="#000000b3"))
s.append(rect(DX, DY, DW, DH, fill=SURFACE, stroke=BORDER_STRONG))
s.append(corner_ticks(DX, DY, DW, DH, ink=WHITE, arm=5))
s.append(rect(DX, DY, DW, 36, fill="#ffffff05", stroke=BORDER))
s.append(mono_label(DX + 16, DY + 23, "// new project //", fill=MUTED, size=10))
s.append(t(DX + DW - 16, DY + 23, "✕", fill=MUTED, size=13, anchor="end"))

s.append(mono_label(DX + 20, DY + 72, "folder path", fill=MUTED, size=10))
s.append(rect(DX + 20, DY + 80, DW - 40, 38, fill=WELL, stroke=BORDER))
s.append(t(DX + 32, DY + 104, "~/workspace/", fill=FG, size=13, family=MONO))
s.append(rect(DX + 118, DY + 88, 1.5, 22, fill=MINT))

s.append(mono_label(DX + 20, DY + 142, "priority", fill=MUTED, size=10))
pri = ["now", "important", "later", "done", "parked"]
px = DX + 20
for i, p in enumerate(pri):
    wch = chip_w(p, 11) + 4
    sel = i == 0
    s.append(rect(px, DY + 150, wch, 28,
                  fill="#ffffff0f" if sel else "none",
                  stroke=BORDER_STRONG if sel else BORDER))
    s.append(t(px + wch / 2, DY + 168, p, fill=FG if sel else MUTED, size=11,
               anchor="middle", family=MONO))
    px += wch + 8

s.append(btn(DX + 20, DY + DH - 58, 120, 40, "Create", primary=True))
s.append(btn(DX + 152, DY + DH - 58, 90, 40, "Cancel"))

# ---- wafer behind the dialog, bottom-right ----
s.append(wafer_ellipse_unique(W - 220, 720, 240, 130, rot=12, opacity=0.14,
                              blur=70, gid="wProj"))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../projects.svg", "w").write(svg)
print("projects.svg", len(svg), "bytes")
