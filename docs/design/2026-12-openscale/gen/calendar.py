#!/usr/bin/env python3
"""calendar.svg — month grid, 1440x900."""
from svgkit import *

W, HGT = 1440, 900
s = shell(W, HGT)

# ---- header ----
s.append(hairline(0, 56, W, 56))
s.append(t(24, 37, "December 2026", fill=FG, size=18, weight=300,
           family=DISPLAY))
s.append(mono_label(190, 36, "week 50 · 3 events", fill=MUTED, size=10))
# view switcher + today
views = [("month", True), ("week", False), ("agenda", False)]
vx = W - 24 - 320
for name, active in views:
    wch = chip_w(name, 11) + 4
    if active:
        s.append(rect(vx, 14, wch, 28, fill="#ffffff0a", stroke=BORDER_STRONG))
        s.append(rect(vx, 40, wch, 2, fill=MINT))
    else:
        s.append(rect(vx, 14, wch, 28, fill="none", stroke=BORDER))
    s.append(t(vx + wch / 2, 33, name, fill=FG if active else MUTED, size=11,
               family=MONO, anchor="middle"))
    vx += wch + 8
s.append(btn(W - 24 - 72, 12, 72, 32, "Today", primary=True))

# ---- month grid ----
GX, GY = 24, 80
GW, GH = W - 48, HGT - 80 - 24
COLS, ROWS = 7, 6
cw, ch = GW / COLS, (GH - 28) / ROWS

day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
# day-name strip
s.append(rect(GX, GY, GW, 28, fill="#ffffff05", stroke=BORDER))
for c, dn in enumerate(day_names):
    s.append(t(GX + c * cw + 12, GY + 19, dn.upper(), fill=MUTED, size=10,
               family=MONO, weight=500, ls=0.6))

# December 2026: Dec 1 = Tuesday. 31 days.
first_offset = 1  # Tuesday
days = 31
today = 9          # Dec 9 (mock date)
events = {
    9: [("10:00", "Design review — openscale mocks", MINT)],
    11: [("09:30", "Weekly sync", AMBER)],
    15: [("14:00", "Release v0.32 cut", MINT)],
    18: [("16:00", "Retro", FAINT)],
    24: [("08:00", "Deploy freeze", AMBER)],
}
for d in range(1, days + 1):
    idx = first_offset + d - 1
    r, c = divmod(idx, COLS)
    x, y = GX + c * cw, GY + 28 + r * ch
    is_today = d == today
    s.append(rect(x, y, cw, ch,
                  fill="#ffffff08" if is_today else "#ffffff03",
                  stroke=BORDER))
    if is_today:
        s.append(rect(x, y, 3, ch, fill=MINT))
        s.append(crosshair(x, y, arm=3))
    s.append(t(x + 10, y + 20, str(d),
               fill=FG if is_today else (LABEL if d else FAINT),
               size=12, family=MONO, weight=500 if is_today else 400,
               style='font-feature-settings:"tnum" 1'))
    for i, (time, title, col) in enumerate(events.get(d, [])):
        ey = y + 38 + i * 20
        s.append(rect(x + 8, ey - 10, cw - 16, 17, fill="#ffffff0a",
                      stroke=BORDER))
        s.append(t(x + 13, ey + 2, time, fill=col, size=9, family=MONO,
                   style='font-feature-settings:"tnum" 1'))
        s.append(t(x + 44, ey + 2, title, fill=LABEL, size=9.5))

# ---- wafer: one, behind the grid top-right ----
s.append(wafer_ellipse_unique(W - 200, 180, 220, 100, rot=-6, opacity=0.1,
                              blur=64, gid="wCal"))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../calendar.svg", "w").write(svg)
print("calendar.svg", len(svg), "bytes")
