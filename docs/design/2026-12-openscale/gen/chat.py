#!/usr/bin/env python3
"""chat.svg — the core screen: rail, sidebar, transcript, tool call, composer.

Desktop 1440x900. Layout mirrors the running app (AppRail 48px, SessionSidebar
~284px, chat center, right context panel 340px).
"""
from svgkit import *

W, HGT = 1440, 900
RAIL = 48
SIDE_X = RAIL
SIDE_W = 284
TOP = 48                      # top bar height
RIGHT_W = 340
RIGHT_X = W - RIGHT_W

s = shell(W, HGT)

# ---- ground zones -------------------------------------------------------
s.append(f'<rect x="{RAIL}" y="0" width="{W - RAIL - RIGHT_W}" height="{HGT}" fill="{BG}"/>')
s.append(f'<rect x="{SIDE_X}" y="0" width="{SIDE_W}" height="{HGT}" fill="{PAGE}"/>')
s.append(f'<rect x="{RIGHT_X}" y="0" width="{RIGHT_W}" height="{HGT}" fill="{PAGE}"/>')
for x in (RAIL, SIDE_X + SIDE_W, RIGHT_X):
    s.append(hairline(x, 0, x, HGT))

# ---- wafer: ONE per screen — light leaking at the frame edge ------------
s.append(wafer_ellipse_unique(RIGHT_X - 70, TOP + 300, 90, 240, rot=0,
                              opacity=0.13, blur=64, gid="wChat"))

# ---- top bar ------------------------------------------------------------
s.append(f'<rect x="{RAIL}" y="0" width="{W - RAIL}" height="{TOP}" fill="{BG}"/>')
s.append(hairline(RAIL, TOP, W, TOP))
s.append(t(RAIL + 24, 21, "omp-web — transcript redesign", fill=FG, size=14,
           weight=500))
s.append(t(RAIL + 24, 37, "~/workspace/omp-web · feat/transcript-redesign",
           fill=FAINT, size=10, family=MONO, ls=0.6))
# model + context tokens, tabular; dot left of the text
model_txt = "claude-sonnet-4.5 · ctx 84 210 / 200 000"
s.append(live_dot(W - RIGHT_W - 24 - len(model_txt) * 6.6 - 12, 24, MINT))
s.append(t(W - RIGHT_W - 24, 28, model_txt, fill=MUTED, size=12,
           anchor="end", style='font-feature-settings:"tnum" 1'))

# ---- AppRail (48px) -----------------------------------------------------
s.append(f'<rect x="0" y="0" width="{RAIL}" height="{HGT}" fill="{PAGE}"/>')
icons_y = [92, 140, 188, 236, 284, 332, 380, 850]
for i, y in enumerate(icons_y):
    active = i == 0
    if active:
        s.append(rect(0, y - 20, 3, 40, fill=MINT))
        s.append(rect(4, y - 20, RAIL - 4, 40, fill="#ffffff0a", stroke="none"))
    cx = RAIL / 2
    col = MINT if active else LABEL
    if i == 0:      # chat
        s.append(rect(cx - 7, y - 6, 14, 10, fill="none", stroke=col))
    elif i == 1:    # projects (grid)
        for gx in (cx - 6, cx + 1):
            for gy in (y - 6, y + 1):
                s.append(rect(gx, gy, 5, 5, fill="none", stroke=col))
    elif i == 2:    # calendar
        s.append(rect(cx - 7, y - 5, 14, 12, fill="none", stroke=col))
        s.append(hairline(cx - 7, y - 1, cx + 7, y - 1, col))
    elif i == 3:    # skills (spark)
        s.append(f'<path d="M {cx} {y-7} L {cx+2} {y-2} L {cx+7} {y} '
                 f'L {cx+2} {y+2} L {cx} {y+7} L {cx-2} {y+2} L {cx-7} {y} '
                 f'L {cx-2} {y-2} Z" fill="none" stroke="{col}"/>')
    elif i == 4:    # bots
        s.append(f'<circle cx="{cx}" cy="{y-2}" r="5" fill="none" stroke="{col}"/>')
        s.append(hairline(cx - 3, y + 7, cx + 3, y + 7, col))
    elif i == 5:    # scheduled tasks (clock)
        s.append(f'<circle cx="{cx}" cy="{y}" r="6" fill="none" stroke="{col}"/>')
        s.append(hairline(cx, y, cx, y - 4, col))
        s.append(hairline(cx, y, cx + 3, y + 1, col))
    elif i == 6:    # files
        s.append(f'<path d="M {cx-6} {y-7} h 7 l 5 5 v 9 h -12 Z" '
                 f'fill="none" stroke="{col}"/>')
    else:           # settings (crosshair + circle)
        s.append(crosshair(cx, y, ink=LABEL, arm=5))
        s.append(f'<circle cx="{cx}" cy="{y}" r="2.5" fill="none" stroke="{LABEL}"/>')

# ---- SessionSidebar -----------------------------------------------------
sy = TOP + 10
s.append(rect(SIDE_X + 16, sy, SIDE_W - 32, 36, fill=SURFACE, stroke=BORDER))
s.append(t(SIDE_X + 32, sy + 23, "+  New session", fill=FG, size=13, weight=500))
s.append(t(SIDE_X + SIDE_W - 32, sy + 23, "⌘N", fill=FAINT, size=11,
           anchor="end", family=MONO))

sy += 54
s.append(mono_label(SIDE_X + 16, sy + 4, "search projects", fill=FAINT, size=10))
s.append(rect(SIDE_X + 16, sy + 12, SIDE_W - 32, 30, fill=WELL, stroke=BORDER))
s.append(t(SIDE_X + 28, sy + 31, "Filter…", fill=FAINT, size=12))

sy += 66
s.append(eyebrow(SIDE_X + 16, sy, "projects"))
sy += 26
projects = [
    ("omp-web", "feat/transcript-redesign", "3", True),
    ("omp-companion", "main", "1", False),
    ("pkm-vault", "—", "", False),
    ("zgx-infra", "k3s-manifests", "7", False),
]
for name, branch, count, active in projects:
    if active:
        s.append(rect(SIDE_X + 8, sy - 14, SIDE_W - 16, 40, fill="#ffffff0a"))
        s.append(rect(SIDE_X + 8, sy - 14, 2, 40, fill=MINT))
    s.append(t(SIDE_X + 24, sy + 2, name, fill=FG if active else LABEL,
               size=13, weight=500))
    s.append(t(SIDE_X + 24, sy + 17, branch, fill=FAINT, size=10,
               family=MONO, ls=0.6))
    if count:
        s.append(t(SIDE_X + SIDE_W - 24, sy + 2, count, fill=MUTED,
                   size=11, anchor="end",
                   style='font-feature-settings:"tnum" 1'))
    s.append(hairline(SIDE_X + 16, sy + 26, SIDE_X + SIDE_W - 16, sy + 26))
    sy += 40

sy += 20
s.append(eyebrow(SIDE_X + 16, sy, "sessions"))
sy += 26
sessions = [
    ("Redesign: transcript density", "14:32", True),
    ("Tool-call rendering audit", "yest.", False),
    ("SSE stream reconnect fix", "mon", False),
    ("Export HTML — print CSS", "dec 2", False),
]
for title, when, active in sessions:
    if active:
        s.append(rect(SIDE_X + 8, sy - 14, SIDE_W - 16, 38, fill="#ffffff0a"))
        s.append(rect(SIDE_X + 8, sy - 14, 2, 38, fill=MINT))
    s.append(t(SIDE_X + 24, sy, title, fill=FG if active else LABEL, size=12.5))
    s.append(t(SIDE_X + SIDE_W - 24, sy, when, fill=FAINT, size=10.5,
               anchor="end", family=MONO,
               style='font-feature-settings:"tnum" 1'))
    sy += 38

# agent running badge at bottom of sidebar
s.append(live_dot(SIDE_X + 24, HGT - 28, MINT))
s.append(t(SIDE_X + 36, HGT - 24, "AGENT RUNNING · 2 SESSIONS", fill=MINT,
           size=10, family=MONO, weight=500, ls=0.6))

# ---- trust strip (chat column, under the top bar) -----------------------
TS = TOP
s.append(rect(TX0 := SIDE_X + SIDE_W, TS, RIGHT_X - TX0, 26,
              fill="#f5b14b0d", stroke="none"))
s.append(hairline(TX0, TS + 26, RIGHT_X, TS + 26, "#f5b14b29"))
s.append(t(TX0 + 20, TS + 17,
           "⚠  RESTRICTED MODE — WRITES LIMITED TO ~/WORKSPACE/OMP-WEB",
           fill=AMBER, size=10, family=MONO, weight=500, ls=0.6))

# ---- Transcript ---------------------------------------------------------
TX = SIDE_X + SIDE_W
CW = RIGHT_X - TX
MX = TX + 40
MW = CW - 80

def user_msg(y, lines, time="14:32"):
    out = [eyebrow(MX, y, "user", size=10)]
    yy = y + 24
    for line in lines:
        out.append(t(MX, yy, line, fill=FG, size=14))
        yy += 20
    out.append(t(MX + MW, y, time, fill=FAINT, size=10.5, anchor="end",
                 family=MONO, style='font-feature-settings:"tnum" 1'))
    return out, yy + 14

def agent_msg(y, blocks, time="14:33"):
    out = [eyebrow(MX, y, "agent", size=10)]
    yy = y + 24
    for kind, *rest in blocks:
        if kind == "text":
            for line in rest[0]:
                out.append(t(MX, yy, line, fill=FG, size=14))
                yy += 20
            yy += 6
        elif kind == "code":
            header, lines = rest
            hgt = 26 + len(lines) * 18
            out.append(rect(MX, yy - 14, MW, hgt, fill=WELL, stroke=BORDER))
            out.append(t(MX + 12, yy + 2, header, fill=MUTED, size=10,
                         family=MONO, ls=0.6))
            yy += 22
            for ln in lines:
                out.append(t(MX + 12, yy, ln, fill="#9fd6c9", size=12.5,
                             family=MONO))
                yy += 18
            out.append(crosshair(MX, yy - 14 + 13, arm=3))
            yy += 16
        elif kind == "tool":
            name, status, detail = rest
            out.append(rect(MX, yy - 14, MW, 30, fill="#ffffff05",
                            stroke=BORDER))
            out.append(t(MX + 12, yy + 6, f"⚙  {name}", fill=LABEL, size=12.5,
                         family=MONO))
            stat_col = MINT if status == "ok" else AMBER
            out.append(t(MX + MW - 12, yy + 6, status.upper(), fill=stat_col,
                         size=10, anchor="end", family=MONO, ls=0.8))
            if detail:
                out.append(t(MX + MW, yy - 20, detail, fill=FAINT, size=10.5,
                             anchor="end", family=MONO))
            yy += 44
    out.append(t(MX + MW, y, time, fill=FAINT, size=10.5, anchor="end",
                 family=MONO))
    return out, yy

y = TS + 26 + 36
user_lines, y = user_msg(y, [
    "Der Transkript-Redesign-Entwurf soll dichter werden —",
    "12–14px Body im Datenbereich, Mono-Labels für Werkzeugzeilen.",
])
s += user_lines
y += 10

agent_blocks = [
    ("text", [
        "Verstanden. Ich messe zuerst die aktuelle Dichte im Transkript,",
        "dann passe ich die Token an. Drei Dateien sind betroffen:",
    ]),
    ("code", "components/chat/MessageView.tsx", [
        "  const body = 'text-[13.5px] leading-[1.55]';",
        "  const toolRow = 'font-mono text-[11px] uppercase';",
    ]),
    ("text", [
        "Die Werkzeugzeile fällt von 13px auf 11px Mono, der Fließtext",
        "bleibt bei 13.5px. Das ist die Schwelle, ab der Code noch als",
        "Code und nicht als Text liest.",
    ]),
]
agent_lines, y = agent_msg(y, agent_blocks)
s += agent_lines
y += 16

agent_lines2, y = agent_msg(y, [
    ("text", ["Ich prüfe noch die callers, bevor ich committe."]),
    ("tool", "grep 'MessageView' components/ · app/", "ok", "9 treffer"),
    ("text", ["Neun Aufrufer, alle in components/chat/. Kein Änderungsbedarf."]),
])
s += agent_lines2
y += 16

# streaming state: last line + caret + phase label
s.append(eyebrow(MX, y, "agent", size=10))
y += 24
s.append(t(MX, y, "Committe jetzt. Die Verify-Stufe läuft schon im Hintergrund.",
           fill=FG, size=14))
caret_x = MX + 432
s.append(rect(caret_x, y - 12, 8, 16, fill=MINT))
s.append(t(MX, y + 24, "STREAMING · 2.1 S", fill=MUTED, size=10,
           family=MONO, weight=500, ls=0.6))

# shimmer strip (running command) above the composer
sy2 = HGT - 176
s.append(rect(MX, sy2, MW, 28, fill="#ffffff05", stroke=BORDER))
s.append(t(MX + 12, sy2 + 18, "RUNNING · BUN TEST COMPONENTS/CHAT",
           fill=MUTED, size=10, family=MONO, ls=0.6))
s.append(live_dot(MX + MW - 20, sy2 + 14, MINT))

# ---- Composer -----------------------------------------------------------
CY = HGT - 112
s.append(f'<rect x="{TX}" y="{CY}" width="{CW}" height="{HGT - CY}" fill="{BG}"/>')
s.append(hairline(TX, CY, RIGHT_X, CY))
s.append(rect(MX, CY + 8, MW, 52, fill=SURFACE, stroke=BORDER_STRONG))
s.append(corner_ticks(MX, CY + 8, MW, 52, ink=WHITE, arm=4))
s.append(t(MX + 16, CY + 39, "Message…  (/ commands · @ files · history ↑)",
           fill=FAINT, size=13.5))
# control row
ctrl_y = CY + 74
labels = [("sonnet-4.5", True), ("reasoning: high", False),
          ("tools: default", False)]
cx = MX
for lbl, active in labels:
    wch = chip_w(lbl, 10) + 4
    if active:
        s.append(rect(cx, ctrl_y, wch, 20, fill="#ffffff0f",
                      stroke=BORDER_STRONG))
        s.append(t(cx + 10, ctrl_y + 14, lbl.upper(), fill=FG, size=10,
                   family=MONO, weight=500, ls=0.6))
    else:
        s.append(t(cx, ctrl_y + 14, lbl.upper(), fill=MUTED, size=10,
                   family=MONO, weight=500, ls=0.6))
    cx += wch + 14
# send: stepped plate, 32px
send_x, send_y, send_w = MX + MW - 96, CY + 66, 96
c = 3
path = (f"M {send_x + c} {send_y} H {send_x + send_w - c} V {send_y + c} "
        f"H {send_x + send_w} V {send_y + 32 - c} H {send_x + send_w - c} "
        f"V {send_y + 32} H {send_x + c} V {send_y + 32 - c} H {send_x} "
        f"V {send_y + c} Z")
s.append(f'<path d="{path}" fill="{FG}"/>')
s.append(t(send_x + send_w / 2 - 8, send_y + 21, "Send", fill=INK, size=13,
           weight=500, anchor="middle"))
s.append(t(send_x + send_w / 2 + 26, send_y + 21, "⏎", fill=INK, size=11,
           anchor="middle", family=MONO))

# ---- Right context panel ------------------------------------------------
RX = RIGHT_X + 24
RW = RIGHT_W - 48
s.append(eyebrow(RX, TOP + 36, "context", size=10))
s.append(rect(RX, TOP + 48, RW, 118, fill=SURFACE, stroke=BORDER))
s.append(t(RX + 14, TOP + 72, "TOKENS USED", fill=MUTED, size=10,
           family=MONO, ls=0.6))
s.append(t(RX + 14, TOP + 108, "84 210", fill=FG, size=28, weight=300,
           family=DISPLAY, style='font-feature-settings:"tnum" 1'))
s.append(t(RX + RW - 14, TOP + 108, "/ 200 000", fill=FAINT, size=13,
           anchor="end", style='font-feature-settings:"tnum" 1'))
bar_w = RW - 28
s.append(rect(RX + 14, TOP + 124, bar_w, 4, fill="#ffffff14"))
s.append(rect(RX + 14, TOP + 124, bar_w * 0.42, 4, fill=MINT))
s.append(t(RX + 14, TOP + 150, "42 % · COMPACTION AT 85 %", fill=FAINT,
           size=10, family=MONO, ls=0.6))

s.append(eyebrow(RX, TOP + 200, "files in cwd", size=10))
files = [
    ("docs/design/2026-12-openscale/", "", ""),
    ("components/ChatWindow.tsx", "mod", "14:31"),
    ("docs/spec.md", "mod", "13:58"),
    ("lib/session-reader.ts", "", ""),
]
fy = TOP + 218
for name, tag, when in files:
    s.append(rect(RX, fy, RW, 34, fill="#ffffff03", stroke=BORDER))
    s.append(t(RX + 12, fy + 21, name, fill=LABEL, size=12, family=MONO))
    if tag:
        s.append(t(RX + RW - 12, fy + 21, tag, fill=MINT, size=10,
                   anchor="end", family=MONO))
    fy += 34

s.append(eyebrow(RX, fy + 28, "agent", size=10))
s.append(rect(RX, fy + 40, RW, 96, fill=SURFACE, stroke=BORDER))
s.append(live_dot(RX + 16, fy + 62, MINT))
s.append(t(RX + 28, fy + 66, "RUNNING", fill=MINT, size=10, family=MONO,
           weight=500, ls=0.6))
s.append(t(RX + 16, fy + 90, "claude-sonnet-4.5 · high reasoning",
           fill=MUTED, size=12))
s.append(t(RX + 16, fy + 112, "started 14:31 · 4 tool calls", fill=FAINT,
           size=11, family=MONO))

# ---- frame marks at the top-bar junctions -------------------------------
s.append(crosshair(RAIL, TOP, arm=3.5))
s.append(crosshair(SIDE_X + SIDE_W, TOP, arm=3.5))
s.append(crosshair(RIGHT_X, TOP, arm=3.5))

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
       f'viewBox="0 0 {W} {HGT}">\n' + "\n".join(s) + "\n</svg>\n")
open("../chat.svg", "w").write(svg)
print("chat.svg", len(svg), "bytes")
