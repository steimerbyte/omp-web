#!/usr/bin/env python3
"""chat-mobile.svg — 390x844. Drawer rail at top, transcript, composer."""
from svgkit import *

W, HGT = 390, 844
RAIL_H = 44
TOP = 44
s = shell(W, HGT)

# ---- drawer rail (horizontal) ----
s.append(f'<rect x="0" y="0" width="{W}" height="{RAIL_H}" fill="{SURFACE}"/>')
s.append(hairline(0, RAIL_H, W, RAIL_H))
rail_items = ["chat", "projects", "calendar", "skills", "bots", "tasks",
              "files", "settings"]
ix = 16
for i, name in enumerate(rail_items):
    active = i == 0
    col = MINT if active else LABEL
    cx = ix + 8
    y = RAIL_H / 2
    if i == 0:
        s.append(rect(ix, 0, 30, RAIL_H, fill="#ffffff0a"))
        s.append(rect(ix, RAIL_H - 2, 30, 2, fill=MINT))
    if i == 0:
        s.append(rect(cx - 6, y - 5, 12, 9, fill="none", stroke=col))
    elif i == 1:
        for gx in (cx - 5, cx + 1):
            for gy in (y - 5, y + 1):
                s.append(rect(gx, gy, 4, 4, fill="none", stroke=col))
    elif i == 2:
        s.append(rect(cx - 6, y - 4, 12, 10, fill="none", stroke=col))
        s.append(hairline(cx - 6, y - 1, cx + 6, y - 1, col))
    elif i == 3:
        s.append(f'<path d="M {cx} {y-6} L {cx+1.5} {y-1.5} L {cx+6} {y} '
                 f'L {cx+1.5} {y+1.5} L {cx} {y+6} L {cx-1.5} {y+1.5} '
                 f'L {cx-6} {y} L {cx-1.5} {y-1.5} Z" fill="none" stroke="{col}"/>')
    elif i == 4:
        s.append(f'<circle cx="{cx}" cy="{y-1}" r="4.5" fill="none" stroke="{col}"/>')
    elif i == 5:
        s.append(f'<circle cx="{cx}" cy="{y}" r="5.5" fill="none" stroke="{col}"/>')
        s.append(hairline(cx, y, cx, y - 3.5, col))
    elif i == 6:
        s.append(f'<path d="M {cx-5} {y-6} h 6 l 4 4 v 8 h -10 Z" '
                 f'fill="none" stroke="{col}"/>')
    else:
        s.append(crosshair(cx, y, ink=col, arm=4.5))
    ix += 38

# ---- top bar: session title + menu ----
s.append(f'<rect x="0" y="{RAIL_H}" width="{W}" height="{TOP}" fill="{BG}"/>')
s.append(hairline(0, RAIL_H + TOP, W, RAIL_H + TOP))
s.append(t(16, RAIL_H + 20, "Redesign: transcript density", fill=FG, size=13,
           weight=500))
s.append(t(16, RAIL_H + 36, "omp-web · sonnet-4.5", fill=FAINT, size=10,
           family=MONO))
s.append(t(W - 16, RAIL_H + 28, "☰", fill=MUTED, size=16, anchor="end"))

# ---- transcript ----
MX = 16
MW = W - 32
y = RAIL_H + TOP + 28

def user_msg(y, lines, time="14:32"):
    out = [eyebrow(MX, y, "user", size=9)]
    yy = y + 20
    for line in lines:
        out.append(t(MX, yy, line, fill=FG, size=13))
        yy += 18
    out.append(t(MX + MW, y, time, fill=FAINT, size=9.5, anchor="end",
                 family=MONO))
    return out, yy + 10

def agent_msg(y, blocks, time="14:33"):
    out = [eyebrow(MX, y, "agent", size=9)]
    yy = y + 20
    for kind, *rest in blocks:
        if kind == "text":
            for line in rest[0]:
                out.append(t(MX, yy, line, fill=FG, size=13))
                yy += 18
            yy += 4
        elif kind == "code":
            header, lines = rest
            hgt = 22 + len(lines) * 16
            out.append(rect(MX, yy - 12, MW, hgt, fill=WELL, stroke=BORDER))
            out.append(t(MX + 10, yy + 2, header, fill=MUTED, size=9,
                         family=MONO, ls=0.5))
            yy += 18
            for ln in lines:
                out.append(t(MX + 10, yy, ln, fill="#9fd6c9", size=11.5,
                             family=MONO))
                yy += 16
            yy += 12
        elif kind == "tool":
            name, status, _ = rest
            out.append(rect(MX, yy - 12, MW, 28, fill="#ffffff05",
                            stroke=BORDER))
            out.append(t(MX + 10, yy + 6, f"⚙ {name}", fill=LABEL, size=11,
                         family=MONO))
            col = MINT if status == "ok" else AMBER
            out.append(t(MX + MW - 10, yy + 6, status.upper(), fill=col,
                         size=9, anchor="end", family=MONO, ls=0.6))
            yy += 40
    out.append(t(MX + MW, y, time, fill=FAINT, size=9.5, anchor="end",
                 family=MONO))
    return out, yy

lines, y = user_msg(y, [
    "Dichter machen. 12–14px Body,",
    "Mono für Werkzeugzeilen.",
])
agent_lines, y = agent_msg(y, [
    ("text", [
        "Verstanden. Ich messe die",
        "aktuelle Dichte zuerst.",
    ]),
    ("code", "MessageView.tsx", [
        "  const body = '13.5px/1.55';",
    ]),
    ("text", [
        "Werkzeugzeile: 13px → 11px Mono.",
        "Drei Dateien betroffen.",
    ]),
])
s += lines + agent_lines
y += 12

# streaming caret
s.append(eyebrow(MX, y, "agent", size=9))
y += 20
s.append(t(MX, y, "Committe jetzt — Verify läuft.", fill=FG, size=13))
s.append(rect(MX + 218, y - 11, 7, 15, fill=MINT))
s.append(t(MX, y + 20, "STREAMING · 2.1 S", fill=MUTED, size=9,
           family=MONO, weight=500, ls=0.6))

# running strip
sy2 = HGT - 150
s.append(rect(MX, sy2, MW, 26, fill="#ffffff05", stroke=BORDER))
s.append(t(MX + 10, sy2 + 17, "RUNNING · BUN TEST", fill=MUTED, size=9,
           family=MONO, ls=0.6))
s.append(live_dot(MX + MW - 16, sy2 + 13, MINT))

# ---- composer ----
CY = HGT - 96
s.append(f'<rect x="0" y="{CY}" width="{W}" height="{HGT - CY}" fill="{BG}"/>')
s.append(hairline(0, CY, W, CY))
s.append(rect(MX, CY + 10, MW, 48, fill=SURFACE, stroke=BORDER_STRONG))
s.append(corner_ticks(MX, CY + 10, MW, 48, ink=WHITE, arm=4))
s.append(t(MX + 12, CY + 39, "Message…  (/ · @ · ↑)", fill=FAINT, size=12.5))
send_x, send_y = MX + MW - 76, CY + 20
c = 3
path = (f"M {send_x + c} {send_y} H {send_x + 76 - c} V {send_y + c} "
        f"H {send_x + 76} V {send_y + 28 - c} H {send_x + 76 - c} "
        f"V {send_y + 28} H {send_x + c} V {send_y + 28 - c} H {send_x} "
        f"V {send_y + c} Z")
s.append(f'<path d="{path}" fill="{FG}"/>')
s.append(t(send_x + 30, send_y + 19, "Send", fill=INK, size=12, weight=500,
           anchor="middle"))

# wafer: one, at the composer edge
s.append(wafer_ellipse_unique(W / 2, HGT - 30, 200, 70, rot=0, opacity=0.14,
                              blur=50, gid="wMob"))

# frame marks
s.append(crosshair(0, RAIL_H + TOP, arm=3))
s.append(crosshair(W, RAIL_H + TOP, arm=3))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../chat-mobile.svg", "w").write(svg)
print("chat-mobile.svg", len(svg), "bytes")
