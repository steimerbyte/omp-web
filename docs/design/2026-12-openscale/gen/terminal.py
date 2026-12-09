#!/usr/bin/env python3
"""terminal.svg — terminal panel as the main surface, 1440x900."""
from svgkit import *

W, HGT = 1440, 900
s = shell(W, HGT)

# ---- header band ----
s.append(hairline(0, 56, W, 56))
s.append(t(24, 36, "Terminal", fill=FG, size=18, weight=300, family=DISPLAY))
s.append(mono_label(110, 35, "3 sessions · 1 running", fill=MUTED, size=10))
# tabs
tabs = [("agent-1", True), ("agent-2", False), ("build", False)]
tx = 300
for name, active in tabs:
    wch = chip_w(name, 12) + 12
    if active:
        s.append(rect(tx, 14, wch, 30, fill="#ffffff0a", stroke=BORDER_STRONG))
        s.append(rect(tx, 42, wch, 2, fill=MINT))
    else:
        s.append(rect(tx, 14, wch, 30, fill="none", stroke=BORDER))
    s.append(t(tx + wch / 2, 34, name, fill=FG if active else MUTED, size=12,
               family=MONO, anchor="middle"))
    tx += wch + 8
s.append(btn(W - 24 - 96, 12, 96, 32, "+ New", primary=True))

# ---- terminal panel ----
PX, PY, PW, PH = 24, 80, W - 48, HGT - 104
s.append(rect(PX, PY, PW, PH, fill=WELL, stroke=BORDER_STRONG))
s.append(corner_ticks(PX, PY, PW, PH, ink=WHITE, arm=5))
# plate strip
s.append(rect(PX, PY, PW, 32, fill="#ffffff05", stroke=BORDER))
s.append(hairline(PX, PY + 32, PX + PW, PY + 32))
s.append(t(PX + 14, PY + 21, "agent-1 · bash · 80×24", fill=MUTED, size=10,
           family=MONO, ls=0.6))
s.append(live_dot(PX + PW - 20, PY + 16, MINT))

# ---- terminal content ----
CY = PY + 60
LH = 20
lines = [
    ("$", "cd ~/workspace/omp-web && bun run verify", FG),
    ("", "typecheck ... 0 errors in 1.2s", MUTED),
    ("", "lint ... 0 warnings", MUTED),
    ("", "test ... 214 pass · 0 fail · 3 skip", MINT),
    ("", "", FG),
    ("$", "git status --short", FG),
    ("", " M docs/design/2026-12-openscale/chat.svg", MUTED),
    ("", " M docs/design/2026-12-openscale/login.svg", MUTED),
    ("", "?? docs/design/2026-12-openscale/", MUTED),
    ("", "", FG),
    ("$", "bun test components/chat", FG),
    ("", "chat.test.mjs:", MUTED),
    ("", "  ✓ renders tool call row (12ms)", MINT),
    ("", "  ✓ streams partial text with caret (8ms)", MINT),
    ("", "  ✓ collapse/expand process header (5ms)", MINT),
    ("", "", FG),
    ("$", "sudo -n systemctl restart omp-web-live", FG),
    ("", "● omp-web-live.service — restarting…", AMBER),
]
for i, (prompt, text, col) in enumerate(lines):
    yy = CY + i * LH
    if prompt:
        s.append(t(PX + 20, yy, prompt, fill=MINT, size=13, family=MONO,
                   weight=500))
        s.append(t(PX + 40, yy, text, fill=col, size=13, family=MONO))
    else:
        s.append(t(PX + 20, yy, text, fill=col, size=13, family=MONO))

# caret on the last prompt line
cy_last = CY + (len(lines) - 1) * LH
s.append(t(PX + 40 + len("sudo -n systemctl restart omp-web-live") * 7.8 + 8,
           cy_last, "▌", fill=MINT, size=13, family=MONO))

# ---- status bar at panel bottom ----
s.append(hairline(PX, PY + PH - 28, PX + PW, PY + PH - 28))
s.append(mono_label(PX + 14, PY + PH - 10, "exit 0 · 0.8s", fill=FAINT,
                    size=10))
s.append(mono_label(PX + PW - 14, PY + PH - 10, "utf-8 · 80×24", fill=FAINT,
                    size=10, anchor="end"))

# wafer behind the header right
s.append(wafer_ellipse_unique(W - 160, 120, 200, 90, rot=8, opacity=0.12,
                              blur=60, gid="wTerm"))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../terminal.svg", "w").write(svg)
print("terminal.svg", len(svg), "bytes")
