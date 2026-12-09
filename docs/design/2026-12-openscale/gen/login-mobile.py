#!/usr/bin/env python3
"""login-mobile.svg — 390x844."""
from svgkit import *

W, HGT = 390, 844
s = shell(W, HGT)

# top strip
s.append(hairline(0, 56, W, 56))
s.append(t(16, 36, "OMP·WEB", fill=FG, size=13, weight=300, family=DISPLAY,
           ls=1.5))
s.append(mono_label(W - 16, 36, "v0.31.0", fill=FAINT, size=9, anchor="end"))

# heading
s.append(eyebrow(W / 2, 120, "single operator instance", anchor="middle", size=10))
s.append(t(W / 2, 168, "Welcome back", fill=FG, size=28, weight=300,
           family=DISPLAY, anchor="middle"))

# wafer behind the plate
s.append(wafer_ellipse_unique(W / 2, 330, 170, 110, rot=-12, opacity=0.2,
                              blur=56, gid="wMobLogin"))

# plate
PW, PH = 326, 300
PX, PY = (W - PW) / 2, 216
s.append(rect(PX, PY, PW, PH, fill=SURFACE, stroke=BORDER_STRONG))
s.append(corner_ticks(PX, PY, PW, PH, ink=WHITE, arm=4))
s.append(rect(PX, PY, PW, 32, fill="#ffffff05", stroke=BORDER))
s.append(hairline(PX, PY + 32, PX + PW, PY + 32))
s.append(t(PX + 14, PY + 21, "// SECURE ACCESS //", fill=MUTED, size=9,
           family=MONO, ls=0.6))
s.append(live_dot(PX + PW - 16, PY + 16, MINT))

iy = PY + 64
s.append(mono_label(PX + 20, iy, "username", fill=MUTED, size=9))
s.append(rect(PX + 20, iy + 8, PW - 40, 38, fill=WELL, stroke=BORDER))
s.append(t(PX + 32, iy + 32, "omp", fill=FG, size=13, family=MONO))

iy += 66
s.append(mono_label(PX + 20, iy, "password", fill=MUTED, size=9))
s.append(rect(PX + 20, iy + 8, PW - 40, 38, fill=WELL, stroke=BORDER))
s.append(t(PX + 32, iy + 32, "••••••••••", fill=MUTED, size=13,
           family=MONO))
s.append(mono_label(PX + PW - 32, iy + 32, "show", fill=FAINT, size=9,
                    anchor="end"))

s.append(btn(PX + 20, iy + 64, PW - 40, 42, "Sign in", primary=True))
s.append(t(PX + PW / 2, iy + 128, "Forgot password?", fill=MUTED, size=12,
           anchor="middle"))

# bottom strip
s.append(hairline(16, HGT - 44, W - 16, HGT - 44))
s.append(mono_label(16, HGT - 24, "no telemetry", fill=FAINT, size=9))
s.append(mono_label(W - 16, HGT - 24, "local sessions only", fill=FAINT,
                    size=9, anchor="end"))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../login-mobile.svg", "w").write(svg)
print("login-mobile.svg", len(svg), "bytes")
