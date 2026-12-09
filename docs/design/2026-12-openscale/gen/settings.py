#!/usr/bin/env python3
"""settings.svg — settings dialog: left section nav, right Models section."""
from svgkit import *

W, HGT = 1440, 900
s = shell(W, HGT)

# scrim over the app
s.append(f'<rect width="{W}" height="{HGT}" fill="#000000b3"/>')

# ---- dialog frame ----
DX, DY, DW, DH = 180, 90, 1080, 720
s.append(rect(DX, DY, DW, DH, fill=BG, stroke=BORDER_STRONG))
s.append(corner_ticks(DX, DY, DW, DH, ink=WHITE, arm=5))
# title bar
s.append(rect(DX, DY, DW, 44, fill=SURFACE, stroke=BORDER))
s.append(hairline(DX, DY + 44, DX + DW, DY + 44))
s.append(eyebrow(DX + 20, DY + 28, "settings", size=11))
s.append(t(DX + DW - 20, DY + 28, "✕", fill=MUTED, size=14, anchor="end"))

# ---- section nav (left) ----
NAV_W = 220
s.append(f'<rect x="{DX}" y="{DY + 44}" width="{NAV_W}" height="{DH - 44}" fill="{PAGE}"/>')
s.append(hairline(DX + NAV_W, DY + 44, DX + NAV_W, DY + DH))
sections = [
    ("Models", True), ("Themes", False), ("Skills", False), ("Plugins", False),
    ("MCP", False), ("Access", False), ("Accounts", False),
    ("Quick phrases", False), ("Scheduled tasks", False), ("Chat", False),
    ("Animations", False),
]
ny = DY + 68
for name, active in sections:
    if active:
        s.append(rect(DX + 8, ny - 16, NAV_W - 16, 32, fill="#ffffff0a"))
        s.append(rect(DX + 8, ny - 16, 2, 32, fill=MINT))
    s.append(t(DX + 24, ny + 4, name, fill=FG if active else LABEL, size=13,
               weight=500 if active else 400))
    ny += 40
s.append(mono_label(DX + 24, DY + DH - 20, "admin · full access",
                    fill=FAINT, size=10))

# ---- Models section (right) ----
RX = DX + NAV_W + 32
RW = DW - NAV_W - 64

s.append(t(RX, DY + 92, "Models & providers", fill=FG, size=22, weight=300,
           family=DISPLAY))
s.append(t(RX, DY + 116, "Providers, API keys and the model role assignment.",
           fill=MUTED, size=13))

# provider rows
py = DY + 148
providers = [
    ("anthropic", "api key", "connected", "claude-sonnet-4.5 · claude-opus-4.1", True),
    ("openai", "api key", "connected", "gpt-5.2 · o4-mini", True),
    ("openrouter", "api key", "not set", "—", False),
    ("local (ollama)", "base url", "disconnected", "http://127.0.0.1:11434", False),
]
for name, kind, state, models, ok in providers:
    s.append(rect(RX, py, RW, 56, fill=SURFACE, stroke=BORDER))
    s.append(corner_ticks(RX, py, RW, 56, ink=WHITE, arm=3))
    s.append(t(RX + 16, py + 24, name, fill=FG, size=13.5, weight=500))
    s.append(t(RX + 16, py + 42, models, fill=FAINT, size=11, family=MONO))
    col = MINT if ok else FAINT
    s.append(t(RX + RW - 16, py + 24, state.upper(), fill=col, size=10,
               anchor="end", family=MONO, weight=500, ls=0.6))
    s.append(t(RX + RW - 16, py + 42, kind, fill=FAINT, size=10,
               anchor="end", family=MONO, ls=0.6))
    py += 66

# model role table
ry = py + 24
s.append(eyebrow(RX, ry, "model roles", size=11))
ry += 18
roles = [
    ("default", "claude-sonnet-4.5"),
    ("reasoning", "claude-opus-4.1"),
    ("fast", "gpt-5.2-mini"),
    ("title", "local/qwen3-8b"),
]
s.append(rect(RX, ry, RW, 30, fill="#ffffff05", stroke=BORDER))
s.append(mono_label(RX + 16, ry + 20, "role", fill=MUTED, size=10))
s.append(mono_label(RX + 220, ry + 20, "model", fill=MUTED, size=10))
s.append(mono_label(RX + RW - 16, ry + 20, "test", fill=MUTED, size=10,
                    anchor="end"))
ry += 30
for role, model in roles:
    s.append(rect(RX, ry, RW, 36, fill="#ffffff03", stroke=BORDER))
    s.append(t(RX + 16, ry + 23, role, fill=LABEL, size=12.5, family=MONO))
    s.append(t(RX + 220, ry + 23, model, fill=FG, size=12.5))
    s.append(t(RX + RW - 16, ry + 23, "OK · 340 MS", fill=MINT, size=10,
               anchor="end", family=MONO,
               style='font-feature-settings:"tnum" 1'))
    ry += 36

# footer actions
s.append(btn(RX + RW - 216, DY + DH - 60, 100, 40, "Cancel"))
s.append(btn(RX + RW - 104, DY + DH - 60, 104, 40, "Save", primary=True))

# wafer behind the dialog, top-left corner
s.append(wafer_ellipse_unique(DX + 60, DY + 40, 220, 110, rot=14,
                              opacity=0.13, blur=70, gid="wSet"))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../settings.svg", "w").write(svg)
print("settings.svg", len(svg), "bytes")
