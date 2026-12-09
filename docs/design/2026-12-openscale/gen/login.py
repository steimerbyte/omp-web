#!/usr/bin/env python3
"""login.svg — 1440x900. One centered plate, wafer behind it, mono labels."""
from svgkit import *

W, HGT = 1440, 900
s = shell(W, HGT)

# frame rails like openscale: two side rails + centered body
rail = 160
s.append(hairline(rail, 0, rail, HGT))
s.append(hairline(W - rail, 0, W - rail, HGT))

# corner ticks on the frame
for x in (rail, W - rail):
    s.append(crosshair(x, 60, arm=3.5))
    s.append(crosshair(x, HGT - 60, arm=3.5))

# top hairline band with product mark
s.append(hairline(rail, 72, W - rail, 72))
s.append(t(rail + 24, 46, "OMP·WEB", fill=FG, size=16, weight=300,
           family=DISPLAY, ls=2))
s.append(mono_label(W - rail - 24, 46, "v0.31.0 · agent-pc", fill=FAINT,
                    size=10, anchor="end"))

# ---- the wafer: one per screen, behind the login plate ----
s.append(wafer_ellipse_unique(W / 2, HGT / 2 - 20, 300, 150, rot=-10,
                              opacity=0.22, blur=80, gid="wLogin"))

s.append(eyebrow(W / 2, 160, "single operator instance", anchor="middle", size=11))
s.append(t(W / 2, 216, "Welcome back", fill=FG, size=40, weight=300,
           family=DISPLAY, anchor="middle"))

# ---- login plate ----
PW, PH = 420, 340
PX, PY = (W - PW) / 2, (HGT - PH) / 2 + 10
s.append(rect(PX, PY, PW, PH, fill=SURFACE, stroke=BORDER_STRONG))
s.append(corner_ticks(PX, PY, PW, PH, ink=WHITE, arm=5))
# plate strip
s.append(rect(PX, PY, PW, 36, fill="#ffffff05", stroke=BORDER))
s.append(hairline(PX, PY + 36, PX + PW, PY + 36))
s.append(mono_label(PX + 16, PY + 23, "// secure access //", fill=MUTED,
                    size=10))
s.append(live_dot(PX + PW - 20, PY + 18, MINT))

iy = PY + 76
s.append(mono_label(PX + 24, iy, "username", fill=MUTED, size=10))
s.append(rect(PX + 24, iy + 8, PW - 48, 38, fill=WELL, stroke=BORDER))
s.append(t(PX + 38, iy + 32, "omp", fill=FG, size=13.5, family=MONO))

iy += 66
s.append(mono_label(PX + 24, iy, "password", fill=MUTED, size=10))
s.append(rect(PX + 24, iy + 8, PW - 48, 38, fill=WELL, stroke=BORDER))
s.append(t(PX + 38, iy + 32, "••••••••••••", fill=MUTED, size=13.5,
           family=MONO))
s.append(mono_label(PX + PW - 38, iy + 32, "show", fill=FAINT, size=10,
                    anchor="end"))

s.append(btn(PX + 24, iy + 66, PW - 48, 42, "Sign in", primary=True))

s.append(t(PX + PW / 2, iy + 132, "Forgot password?", fill=MUTED, size=12.5,
           anchor="middle"))

# ---- footer strip ----
s.append(hairline(rail, HGT - 56, W - rail, HGT - 56))
s.append(mono_label(rail + 24, HGT - 30, "single operator instance",
                    fill=FAINT, size=10))
s.append(mono_label(W - rail - 24, HGT - 30, "no telemetry · local sessions only",
                    fill=FAINT, size=10, anchor="end"))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../login.svg", "w").write(svg)
print("login.svg", len(svg), "bytes")
