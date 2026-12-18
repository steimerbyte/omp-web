#!/usr/bin/env python3
"""variant-board.svg — A/B/C im Vergleich bei 1440×900 (Dark).

Drei Miniaturen (echte, auf 0.2944 skalierte 1440×900-Screens), darunter
Kennzahlen, Chatanteils-Balken und Tradeoff-Stichworte. Kein externer
Inhalt; die Miniaturen nutzen dieselben Composer-Funktionen wie die
Vollbild-Mocks (eigene ID-Prefixe pro Karte).
"""
from svgkit import hairline, tw, MONO, SANS, DISPLAY, mark_cross, mark_ticks, stepped_path, ic_plus
from _workbench import (
    DARK, palette, box, subtle_box, accent_box, txt, mono, eyebrow, ticks,
    clip_defs, stepped_plate, compose_a, compose_b, compose_c, ic_more,
)

W, H = 1440, 900
p = palette("dark")

VARIANTS = [
    dict(key="a", code="A — LEITSTAND", name="Leitstand",
         keyword="TRENNUNG · EXPLORER-PANE",
         rail="56 PX", side="288 PX", c1440="1096 PX", c1024="680 PX",
         explorer="PANE · DEFAULT ZU",
         rail_px=56, side_px=288,
         notes=("Drei getrennte Zonen: Rail für globale Ziele,",
                "Sidebar für den Arbeitsbereich, Explorer-Pane."),
         recommend=True, tag="EMPFOHLEN", mini=compose_a),
    dict(key="b", code="B — EIN BLATT", name="Ein Blatt",
         keyword="MEHR CHATFLÄCHE · TABS",
         rail="— (KEINE)", side="296 PX", c1440="1144 PX", c1024="728 PX",
         explorer="TAB",
         rail_px=0, side_px=296,
         notes=("Eine Spalte statt zwei: maximale Chatfläche,",
                "Explorer und Dateien wandern in einen Tab."),
         recommend=False, tag="EINE SPALTE", mini=compose_b),
    dict(key="c", code="C — WERKHALLE", name="Werkhalle",
         keyword="SELBSTERKLÄREND · SPLIT",
         rail="72 PX · LABELS", side="320 PX", c1440="1048 PX", c1024="632 PX",
         explorer="SPLIT · 36 %",
         rail_px=72, side_px=320,
         notes=("Labels statt Tooltips, sichtbarer Explorer-Split;",
                "kostet 48 px mehr Breite als A."),
         recommend=False, tag="LABEL-RAIL + SPLIT", mini=compose_c),
]

s = [box(0, 0, W, H, fill=p.bg)]

# ---- header ---------------------------------------------------------------
s.append(eyebrow(p, 32, 34, "variantenvergleich", size=10))
s.append(mono(1408, 34, "OMP-WEB · SEITENLEISTEN-REDESIGN · 1440 × 900", p,
              size=9.5, fill=p.dim, weight=500, anchor="end", ls=0.6))
s.append(txt(32, 80, "Drei Richtungen für die linken Leisten", size=30,
             fill=p.text, weight=300, family=DISPLAY))
rec = "EMPFOHLEN: A — LEITSTAND"
rw = tw(rec, 9, MONO, 0.5) + 20
s.append(box(1408 - rw, 60, rw, 24, fill=p.accent, fo=p.accent_soft_op,
             stroke=p.accent, so=p.accent_border_op))
s.append(mono(1408 - rw / 2, 76, rec, p, size=9, fill=p.accent,
              weight=500, anchor="middle", ls=0.5))
s.append(hairline(32, 104, 1408, 104, p.border))

# ---- cards ----------------------------------------------------------------
CARD_Y, CARD_H, CARD_W = 120, 602, 448
for i, v in enumerate(VARIANTS):
    x = 32 + i * 464
    y = CARD_Y
    cid = f"card{v['key']}"
    s.append(box(x, y, CARD_W, CARD_H, fill=p.panel, stroke=p.border))
    for cx, cy in ((x, y), (x + CARD_W, y), (x, y + CARD_H), (x + CARD_W, y + CARD_H)):
        s.append(mark_cross(cx, cy, p.mark, p.mark_op))
    # strip header
    s.append(subtle_box(p, x + 1, y + 1, CARD_W - 2, 35))
    s.append(hairline(x, y + 36, x + CARD_W, y + 36, p.border))
    s.append(mono(x + 14, y + 23, v["code"], p, size=10, fill=p.text,
                  weight=500, ls=0.7))
    if v["recommend"]:
        twr = tw(v["tag"], 8.5, MONO, 0.5) + 16
        s.append(box(x + CARD_W - 12 - twr, y + 8, twr, 20, fill=p.accent,
                     fo=p.accent_soft_op, stroke=p.accent,
                     so=p.accent_border_op))
        s.append(mono(x + CARD_W - 12 - twr / 2, y + 22, v["tag"], p, size=8.5,
                      fill=p.accent, weight=500, anchor="middle", ls=0.5))
    else:
        s.append(mono(x + CARD_W - 14, y + 23, v["tag"], p, size=8.5,
                      fill=p.dim, weight=500, anchor="end", ls=0.5))
    # miniature 1440x900 scaled to 424 x 265
    tx, ty, tw_, th_ = x + 12, y + 46, 424, 265
    mini_parts = v["mini"]("dark", 1440, 900, prefix=f"v{v['key'].upper()}")
    s.append(box(tx - 1, ty - 1, tw_ + 2, th_ + 2, fill=p.bg, stroke=p.border))
    s.append(f'<svg x="{tx}" y="{ty}" width="{tw_}" height="{th_}" '
             f'viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid meet">')
    s.append("\n".join(mini_parts))
    s.append('</svg>')
    # name + keyword
    s.append(txt(x + 14, y + 346, v["name"], size=22, fill=p.text,
                 weight=300, family=DISPLAY))
    s.append(mono(x + CARD_W - 14, y + 344, f"RICHTUNG {v['key'].upper()}", p,
                  size=9, fill=p.dim, weight=500, anchor="end", ls=0.5))
    s.append(mono(x + 14, y + 368, v["keyword"], p, size=9.5, fill=p.accent,
                  weight=500, ls=0.6))
    s.append(hairline(x + 14, y + 384, x + CARD_W - 14, y + 384, p.border))
    # stats
    rows = [("RAIL", v["rail"]), ("SIDEBAR", v["side"]),
            ("CHAT · 1440", v["c1440"]), ("CHAT · 1024", v["c1024"]),
            ("EXPLORER", v["explorer"])]
    for j, (lab, val) in enumerate(rows):
        by = y + 408 + j * 24
        s.append(mono(x + 14, by, lab, p, size=9, fill=p.dim, weight=500,
                      ls=0.55))
        s.append(mono(x + CARD_W - 14, by, val, p, size=10, fill=p.text,
                      weight=500, anchor="end", ls=0.3))
    # chat-share bar
    bx, by, bw, bh = x + 14, y + 516, CARD_W - 28, 8
    rail_w = v["rail_px"] / 1440 * bw
    side_w = v["side_px"] / 1440 * bw
    chat_w = bw - rail_w - side_w
    s.append(box(bx, by, bw, bh, fill="none", stroke=p.border))
    if rail_w:
        s.append(box(bx, by, max(0, rail_w - 1), bh, fill=p.text, fo=0.20))
    if side_w:
        s.append(box(bx + rail_w + 1, by, max(0, side_w - 2), bh, fill=p.text, fo=0.10))
    s.append(box(bx + rail_w + side_w + 1, by, max(0, chat_w - 2), bh,
                 fill=p.accent, fo=0.18))
    pct1440 = round((1440 - v["rail_px"] - v["side_px"]) / 1440 * 100)
    pct1024 = round((1024 - v["rail_px"] - v["side_px"]) / 1024 * 100)
    s.append(mono(x + 14, y + 542,
                  f"CHATANTEIL 1440 · {pct1440} %   /   1024 · {pct1024} %",
                  p, size=8.5, fill=p.dim, weight=400, ls=0.45))
    # context lines
    s.append(txt(x + 14, y + 568, v["notes"][0], size=11.5, fill=p.muted))
    s.append(txt(x + 14, y + 584, v["notes"][1], size=11.5, fill=p.muted))

# ---- footer ---------------------------------------------------------------
s.append(hairline(32, 744, 1408, 744, p.border))
s.append(mono(32, 772,
              "GEMEINSAME BASIS — TOKENS AUS app/globals.css · RADIUS 0 · "
              "1-PX-HAIRLINES · 7×7-CROSSHAIRS · 4-PX-CORNER-TICKS · "
              "STEPPED PLATE · EIN WAFER NUR IM CHAT",
              p, size=9, fill=p.dim, weight=500, ls=0.55))
s.append(mono(32, 794,
              "BEWERTUNG — A: EMPFOHLEN (BALANCE AUS KLARHEIT UND CHATFLÄCHE) · "
              "B: MAXIMALE CHATFLÄCHE, EXPLORER VERSTECKT · "
              "C: SELBSTERKLÄREND, BREITESTE LEISTEN",
              p, size=9, fill=p.dim, weight=500, ls=0.55))

# legend row
ly = 842
leg = []
# 1 crosshair
leg.append(mark_cross(46, ly, p.mark, p.mark_op))
leg.append(mono(60, ly + 3.5, "CROSSHAIR 7×7", p, size=9, fill=p.muted,
                weight=500, ls=0.5))
# 2 corner ticks
leg.append(ticks(p, 176, ly - 9, 18, 18, arm=4))
leg.append(mono(204, ly + 3.5, "CORNER-TICKS 4 PX", p, size=9, fill=p.muted,
                weight=500, ls=0.5))
# 3 stepped plate
leg.append(stepped_plate(336, ly - 10, 26, 20, p.primary_fill,
                         ink=p.primary_ink, glyph_fn=None, label=None))
leg.append(ic_plus(349, ly, col=p.primary_ink, sw=1.5, half=4))
leg.append(mono(372, ly + 3.5, "STEPPED PLATE", p, size=9, fill=p.muted,
                weight=500, ls=0.5))
# 4 accent active
leg.append(box(490, ly - 9, 3, 18, fill=p.accent))
leg.append(accent_box(p, 493, ly - 9, 17, 18, stroke=False))
leg.append(mono(522, ly + 3.5, "AKZENT = AKTIV", p, size=9, fill=p.muted,
                weight=500, ls=0.5))
# 5 plate strip
leg.append(subtle_box(p, 640, ly - 9, 24, 18))
leg.append(hairline(640, ly - 9, 664, ly - 9, p.border))
leg.append(hairline(640, ly + 9, 664, ly + 9, p.border))
leg.append(mono(676, ly + 3.5, "PLATE-STRIP 32 PX", p, size=9, fill=p.muted,
                weight=500, ls=0.5))
leg.append(mono(1408, ly + 3.5, "STAND 2026-12-18 · DARK", p, size=9,
                fill=p.dim, weight=500, anchor="end", ls=0.5))
s += leg

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
       f'viewBox="0 0 {W} {H}">\n' + "\n".join(s) + "\n</svg>\n")
path = "../svg/variant-board.svg"
with open(path, "w", encoding="utf-8") as f:
    f.write(svg)
print(f"wrote svg/variant-board.svg ({len(svg)} bytes)")
