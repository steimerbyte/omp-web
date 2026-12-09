#!/usr/bin/env python3
"""<screen-id>.svg — <one-line purpose>.

<width>x<height>. <Layout note: which surfaces, which breakpoints, which
decision this screen demonstrates (A-F).>
"""
from svgkit import *

W, HGT = <WIDTH>, <HEIGHT>
<CONSTANTS>

s = shell(W, HGT)

# ---- surfaces ----------------------------------------------------------
# <ground zones, hairlines>

# ---- content -----------------------------------------------------------
# <the screen's subject>

# ---- write -------------------------------------------------------------
with open("<screen-id>.svg", "w") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
            f'viewBox="0 0 {W} {HGT}">\n')
    f.write("\n".join(s))
    f.write("\n</svg>\n")
print("wrote <screen-id>.svg")