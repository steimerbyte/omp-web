#!/usr/bin/env python3
"""variants.svg — V1: Entscheidungsboard A–F für das Navigation-Redesign.

1680x2160. Sechs Zeilen (A–F): links das Mono-Rowlabel, rechts drei
Skizzen (432x236) je Entscheidung. Die Empfehlung trägt Mint-Rahmen +
★-Chip; unter jeder Skizze der gekürzte Tradeoff aus gen/DECISIONS.md.
Unten die Zusammenfassungstabelle der sechs Empfehlungen.
"""
from svgkit import *

W, HGT = 1680, 2160
MX = 40
CXS = (280, 736, 1192)
CW, CH = 432, 236
ROW_Y = (144, 412, 680, 948, 1216, 1484)

s = shell(W, HGT)

# ---------------------------------------------------------------- helpers --
def cell(x, y, idx, title, rec=False):
    """Skizzen-Rahmen mit Mono-Kopfzeile; Empfehlung = Mint-Rahmen + Chip."""
    out = [rect(x, y, CW, CH, fill=BG, stroke=MINT if rec else BORDER,
                sw=1.5 if rec else 1)]
    out.append(rect(x + 1.5, y + 1.5, CW - 3, 25, fill="#ffffff05", stroke="none"))
    out.append(hairline(x, y + 28, x + CW, y + 28, MINT_BORDER if rec else BORDER))
    out.append(t(x + 12, y + 19, idx, fill=MINT if rec else FAINT, size=9.5,
                 family=MONO, weight=500))
    out.append(mono_label(x + 31, y + 19, title, fill=MINT if rec else LABEL,
                          size=9, ls=0.5))
    if rec:
        lab = "★ EMPFEHLUNG"
        cw = text_w(lab, 8, MONO, 0.5) + 12
        out.append(rect(x + CW - cw - 9, y + 7, cw, 14, fill=MINT_SOFT,
                        stroke=MINT_BORDER))
        out.append(t(x + CW - cw / 2 - 9, y + 17.2, lab, fill=MINT, size=8,
                     weight=600, family=MONO, anchor="middle", ls=0.5))
    return "".join(out)


def row_label(y, letter, name, sub, rec):
    out = [t(MX, y + 58, letter, fill=FG, size=46, weight=500, family=DISPLAY,
             ls=1),
           t(MX + 46, y + 34, "— " + name, fill=LABEL, size=10, weight=500,
             family=MONO, ls=0.7),
           t(MX + 46, y + 48, sub, fill=FAINT, size=8, family=MONO, ls=0.4),
           t(MX, y + 88, "★ " + rec, fill=MINT, size=8.5, weight=500,
             family=MONO, ls=0.5),
           hairline(MX, y + 102, MX + 168, y + 102, BORDER)]
    return "".join(out)


def tradeoff(x, y, text):
    return (t(x, y, "→", fill=FAINT, size=8, family=MONO)
            + t(x + 13, y, text, fill=FAINT, size=8.5, family=MONO, ls=0.3))


def tlines(x, y, w, n=3, gap=8, h=2.5, fill=BORDER):
    return "".join(
        rect(x, y + i * gap, w * (0.55 if i % 4 == 3 else 0.9), h,
             fill=fill, stroke="none") for i in range(n))


def phone(x, y, w=92, h=196, indicator=True):
    out = [rect(x, y, w, h, fill=BG, stroke=BORDER_STRONG),
           hairline(x + 1, y + 12, x + w - 1, y + 12, BORDER),
           t(x + 6, y + 8, "9:41", fill=FAINT, size=5, family=MONO),
           rect(x + w - 21, y + 5, 7, 2.5, fill=BORDER_STRONG, stroke="none"),
           rect(x + w - 11, y + 4, 4.5, 3.5, fill=BORDER_STRONG, stroke="none")]
    if indicator:
        out.append(rect(x + w / 2 - 10, y + h - 3, 20, 1.5, fill=BORDER_STRONG,
                        stroke="none"))
    return "".join(out)


def mini_nav(x, y, w, h, items, active=0):
    out = [rect(x, y, w, h, fill=SURFACE_3, stroke="none"),
           hairline(x, y, x + w, y)]
    slot = w / len(items)
    for i, (label, fn) in enumerate(items):
        cx = x + slot * i + slot / 2
        act = i == active
        col = MINT if act else LABEL
        if act:
            out.append(rect(cx - 7, y, 14, 1.5, fill=MINT, stroke="none"))
        out.append(fn(cx, y + 8, col=col, sw=1.1))
        out.append(t(cx, y + h - 2.5, label, fill=col, size=5, weight=500,
                     family=MONO, anchor="middle", ls=0.2))
    return "".join(out)


def sec_head(x, y, w, label, count=None, sticky=False, tag=None):
    out = []
    if sticky:
        out.append(rect(x, y, w, 16, fill=SURFACE, stroke="none"))
    out.append(t(x + 10, y + 11, label.upper(), fill=MUTED, size=7, weight=500,
                 family=MONO, ls=0.6))
    if count is not None:
        out.append(t(x + w - (46 if tag else 10), y + 11, count, fill=FAINT,
                     size=6.5, family=MONO))
    if tag:
        out.append(t(x + w - 10, y + 11, tag, fill=MINT, size=6, weight=600,
                     family=MONO, anchor="end", ls=0.4))
    out.append(hairline(x, y + 16, x + w, y + 16))
    return "".join(out)


def srow(x, y, w, label, active=False, meta=None, depth=0, size=8):
    out = []
    if active:
        out.append(rect(x, y, 2, 15, fill=MINT, stroke="none"))
        out.append(rect(x + 2, y, w - 2, 15, fill=BORDER, stroke="none"))
    out.append(t(x + 10 + depth * 9, y + 11, label, fill=FG if active else MUTED,
                 size=size, weight=500 if active else 400))
    if meta:
        out.append(t(x + w - 10, y + 11, meta, fill=FAINT, size=6.5,
                     family=MONO, anchor="end"))
    return "".join(out)


def statrow(x, y, w, label, value, color=FG, bar=None):
    out = [hairline(x, y, x + w, y),
           t(x + 10, y + 12, label.upper(), fill=MUTED, size=6.5, weight=500,
             family=MONO, ls=0.5),
           t(x + w - 10, y + 13, value, fill=color, size=8, weight=500,
             family=MONO, anchor="end")]
    if bar is not None:
        bx = x + w - 80
        out.append(rect(bx, y + 9, 28, 3, fill=BORDER, stroke="none"))
        out.append(rect(bx, y + 9, 28 * bar / 100, 3, fill=MINT, stroke="none"))
    return "".join(out)


def hint(x, y, lines):
    return "".join(t(x, y + i * 14, ln, fill=FAINT, size=8, family=MONO, ls=0.3)
                   for i, ln in enumerate(lines))


def scrim_rect(x, y, w, h, op=0.5):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#000000" opacity="{op}"/>'


def bracket(x1, x2, y, label, size=5.5):
    return "".join([
        hairline(x1, y, x2, y, BORDER_STRONG),
        hairline(x1, y - 2.5, x1, y + 2.5, BORDER_STRONG),
        hairline(x2, y - 2.5, x2, y + 2.5, BORDER_STRONG),
        t((x1 + x2) / 2, y + 9, label, fill=FAINT, size=size, family=MONO,
          anchor="middle", ls=0.3),
    ])


# ---------------------------------------------------------------- board head
s.append(t(MX, 50, "// OMP-WEB · 2026-12 //", fill=FAINT, size=10,
           family=MONO, ls=0.9))
s.append(t(MX, 92, "Varianten-Board — Entscheidungen A–F", fill=FG, size=30,
           weight=500, family=DISPLAY, ls=0.4))
s.append(t(MX, 116, "Jede Entscheidung: 3 Varianten · ★ = dokumentierte "
                    "Empfehlung (gen/DECISIONS.md) · Tradeoffs gekürzt · "
                    "Skizzen = Struktur", fill=FAINT, size=9, family=MONO,
           ls=0.3))
s.append(hairline(MX, 130, W - MX, 130))
s.append(t(W - MX, 50, "// ENTSCHEIDUNGEN A–F //", fill=FAINT, size=9,
           family=MONO, anchor="end", ls=0.8))
s.append(status_chip(W - MX, 76, "★ = EMPFEHLUNG", size=9))

# ================================================================== A =======
y = ROW_Y[0]
x1, x2, x3 = CXS

s.append(row_label(y, "A", "HANDY-NAVIGATION", "≤ 640 PX · 3 VARIANTEN",
                   "BOTTOM-BAR 5 + MEHR"))

# --- A1: Bottom-Bar 5 + Mehr (Empfehlung)
out = [phone(x1 + 28, y + 34, indicator=False)]
px, py = x1 + 28, y + 34
out += [glyph_back(px + 10, py + 21, col=LABEL, sw=1.2),
        t(px + 17, py + 24, "Chat", fill=FG, size=7, weight=500),
        glyph_more(px + 82, py + 21, col=LABEL, sw=1.2),
        rect(px + 44, py + 38, 40, 10, fill=SURFACE_2, stroke="none"),
        rect(px + 8, py + 54, 2.5, 38, fill=MINT, stroke="none"),
        tlines(px + 15, py + 57, 66, 3, 8),
        rect(px + 15, py + 90, 56, 24, fill=WELL, stroke=BORDER),
        tlines(px + 20, py + 95, 44, 3, 6, 2),
        tlines(px + 8, py + 124, 74, 3, 8),
        rect(px + 8, py + 156, 76, 11, fill=SURFACE, stroke=BORDER),
        rect(px + 13, py + 160, 30, 2.5, fill=FAINT, stroke="none"),
        rect(px + 70, py + 159, 10, 5, fill=MINT_SOFT, stroke=MINT_BORDER),
        mini_nav(px, py + 170, 92, 26,
                 [("CHAT", glyph_chat), ("PROJ", glyph_projects),
                  ("KAL", glyph_calendar), ("BOTS", glyph_bot),
                  ("MEHR", glyph_more)], 0)]
out += [mono_label(x1 + 140, y + 50, "5 ZIELE + MEHR", fill=MINT, size=9, ls=0.6),
        t(x1 + 140, y + 66, "Chat · Projects · Kalender", fill=LABEL, size=8,
          family=MONO, ls=0.3),
        t(x1 + 140, y + 79, "Bots · Mehr", fill=LABEL, size=8, family=MONO,
          ls=0.3),
        t(x1 + 140, y + 100, "56 px + Safe-Area unten", fill=FAINT, size=8,
          family=MONO, ls=0.3),
        t(x1 + 140, y + 113, "„Mehr“ = Sheet mit 5 Zielen", fill=FAINT, size=8,
          family=MONO, ls=0.3)]
sx, sy = x1 + 150, y + 132
out += [popover(sx, sy, 160, 96),
        t(sx + 10, sy + 15, "// MEHR //", fill=MUTED, size=7, family=MONO,
          ls=0.6),
        hairline(sx, sy + 21, sx + 160, sy + 21)]
for i, r in enumerate(["Scheduled", "Skills", "Newsletters", "Stats", "Settings"]):
    out += [t(sx + 12, sy + 34 + i * 13, r, fill=LABEL, size=7.5),
            t(sx + 148, sy + 34 + i * 13, "→", fill=FAINT, size=7.5,
              family=MONO, anchor="end")]
s.append(cell(x1, y, "A1", "BOTTOM-BAR 5 + MEHR", True) + "".join(out))
s.append(tradeoff(x1, y + CH + 16,
                  "KOSTET 56 PX HÖHE · 5 ZIELE → „MEHR“-SHEET"))

# --- A2: Schubfach senkrecht
px, py = x2 + 28, y + 34
out = [phone(px, py)]
out.append(tlines(px + 8, py + 20, 76, 6, 9))
out.append(scrim_rect(px + 1, py + 13, 90, 182, 0.5))
out.append(drawer(px + 1, py + 13, 70, 182, title="Menü"))
for i, (lab, fn) in enumerate([
        ("Chat", glyph_chat), ("Projects", glyph_projects),
        ("Kalender", glyph_calendar), ("Scheduled", glyph_clock),
        ("Skills", glyph_spark), ("Newsletters", glyph_bot),
        ("Stats", glyph_stats), ("Settings", glyph_settings)]):
    yy = py + 60 + i * 17
    act = i == 2
    if act:
        out.append(rect(px + 1, yy, 2.5, 17, fill=MINT, stroke="none"))
        out.append(rect(px + 3.5, yy, 66.5, 17, fill=BORDER, stroke="none"))
    out.append(fn(px + 13, yy + 8.5, col=MINT if act else LABEL, sw=1.1))
    out.append(t(px + 23, yy + 11.5, lab, fill=FG if act else MUTED, size=6.2))
s.append(cell(x2, y, "A2", "SCHUBFACH SENKRECHT", False) + "".join(out))
s.append(hint(x2 + 140, y + 58, ["1 TAP MEHR ZU JEDEM ZIEL",
                                 "SENKRECHT · 8 ZIELE", "",
                                 "DRAWER VERDECKT DEN CHAT",
                                 "KEIN ZUSTAND NEBEN DEM CHAT"]))
s.append(tradeoff(x2, y + CH + 16,
                  "1 TAP MEHR · DRAWER VERDECKT DEN CHAT"))

# --- A3: Rail waagerecht (Ist)
px, py = x3 + 28, y + 34
out = [phone(px, py),
       glyph_back(px + 8, py + 21, col=LABEL, sw=1.1),
       rect(px + 16, py + 19, 16, 3, fill=LABEL, stroke="none")]
for i in range(5):
    out.append(rect(px + 35 + i * 11.4, py + 15, 9.5, 9.5, fill=SURFACE,
                    stroke=BORDER))
out += [hairline(px + 35, py + 29, px + 90, py + 29, BORDER_STRONG, 1, "2 2"),
        scrim_rect(px + 1, py + 13, 90, 182, 0.5),
        drawer(px + 1, py + 13, 74, 182)]
out += [mono_label(px + 7, py + 27, "Menü", size=6.5),
        hairline(px + 1, py + 33, px + 75, py + 33)]
for i in range(8):
    bx = px + 6 + i * 8.4
    col = MINT if i == 2 else LABEL
    out.append(rect(bx, py + 40, 6.5, 6.5, fill="none", stroke=col))
    if i == 2:
        out.append(rect(bx, py + 48.5, 6.5, 1.2, fill=MINT, stroke="none"))
out.append(t(px + 72, py + 45, "›", fill=FAINT, size=8, family=MONO,
             anchor="end"))
for j, lab in enumerate(["BOTS", "PROJECTS", "EXPLORER"]):
    yy = py + 64 + j * 30
    out += [t(px + 7, yy, lab, fill=FAINT, size=6, family=MONO, ls=0.5),
            hairline(px + 1, yy + 4, px + 75, yy + 4),
            rect(px + 7, yy + 10, 46, 2.5, fill=BORDER, stroke="none"),
            rect(px + 7, yy + 18, 38, 2.5, fill=BORDER, stroke="none")]
s.append(cell(x3, y, "A3", "RAIL WAAGERECHT (IST)", False) + "".join(out))
s.append(hint(x3 + 140, y + 58, ["HEADER: 656 PX IN 390 PX",
                                 "→ SCROLLT WAAGERECHT",
                                 "",
                                 "RAIL WAAGERECHT, 8 ICONS",
                                 "UNBESCHRIFTET · KEIN AKTIV-STATUS"]))
s.append(tradeoff(x3, y + CH + 16,
                  "DAS AKTUELLE PROBLEM BLEIBT · WAAGERECHT, SCROLLEND"))

# ================================================================== B =======
y = ROW_Y[1]
s.append(row_label(y, "B", "HEADER-AKTIONEN", "ALLE BREITEN · 3 VARIANTEN",
                   "MAX. 2 + ⋯-MENÜ"))

HX, HY, HW, HH = x1 + 12, y + 34, 408, 44

# --- B1: 2 Aktionen + ⋯ (Empfehlung)
out = [header(HX, HY, HW, HH, title="Neue Session",
              subtitle="~/omp-web · main"),
       status_chip(HX + HW - 10, HY + 22, "CPU 24", size=9)]
chip_x = HX + HW - 10 - chip_w("CPU 24", 9, 14)
mx = chip_x - 8 - 26
out += [rect(mx, HY + 11, 26, 26, fill=SURFACE, stroke=BORDER),
        glyph_more(mx + 13, HY + 24, col=LABEL, sw=1.4)]
sx = mx - 6 - 54
out += [rect(sx, HY + 11, 54, 26, fill=MINT, stroke=MINT),
        t(sx + 27, HY + 27, "SENDEN", fill=MINT_INK, size=7, weight=600,
          family=MONO, anchor="middle", ls=0.5)]
mx2 = sx - 6 - 50
out += [rect(mx2, HY + 11, 50, 26, fill=SURFACE, stroke=BORDER),
        t(mx2 + 25, HY + 27, "MODELL", fill=LABEL, size=7, weight=500,
          family=MONO, anchor="middle", ls=0.5)]
popx, popy = mx + 26 - 150, HY + HH + 6
out += [popover(popx, popy, 150, 108),
        t(popx + 10, popy + 17, "// SESSION //", fill=MUTED, size=6.5,
          family=MONO, ls=0.6),
        hairline(popx, popy + 23, popx + 150, popy + 23)]
for i, it in enumerate(["Vollständiger Verlauf", "Titel generieren", "Branches",
                        "Terminal", "System"]):
    out.append(t(popx + 10, popy + 38 + i * 15, it, fill=LABEL, size=7.5))
s.append(cell(x1, y, "B1", "2 AKTIONEN + ⋯", True) + "".join(out))
s.append(hint(x1 + 12, HY + 62, ["MAX. 2 PRIMÄRE AKTIONEN",
                                 "SENDEN/ABORT + MODELL",
                                 "⋯ = VERLAUF · TITEL · BRANCHES",
                                 "      TERMINAL · SYSTEM"]))
s.append(tradeoff(x1, y + CH + 16,
                  "EIN TAP MEHR FÜR SELTENE AKTIONEN · KEINE SCROLL-ZONE"))

# --- B2: alle inline (Ist)
HX, HY, HW, HH = x2 + 12, y + 34, 408, 44
out = ['<defs><clipPath id="b2clip"><rect x="%d" y="%d" width="%d" '
       'height="%d"/></clipPath></defs>' % (HX, HY, HW, HH)]
inner = [header(HX, HY, HW, HH, title="Neue Session",
                subtitle="~/omp-web · main")]
bx = HX + 112
for i in range(3):
    inner.append(rect(bx, HY + 13, 18, 18, fill=SURFACE, stroke=BORDER))
    inner.append([glyph_spark, glyph_clock, glyph_calendar][i](
        bx + 9, HY + 22, col=LABEL, sw=1.1))
    bx += 22
for lab in ["FULL HISTORY", "GENERATE TITLE", "BRANCHES", "TERMINAL", "SYSTEM"]:
    bw = len(lab) * 5.4 + 14
    inner += [rect(bx, HY + 13, bw, 20, fill=SURFACE, stroke=BORDER),
              t(bx + bw / 2, HY + 27, lab, fill=MUTED, size=8, weight=500,
                family=MONO, anchor="middle", ls=0.4)]
    bx += bw + 6
inner += [rect(bx, HY + 15, 56, 16, fill=MINT_SOFT, stroke=MINT_BORDER),
          t(bx + 28, HY + 26.5, "12.4K TOK", fill=MINT, size=6.5,
            family=MONO, anchor="middle")]
out.append('<g clip-path="url(#b2clip)">' + "".join(inner) + "</g>")
for i in range(4):
    out.append(f'<rect x="{HX+HW-4*(4-i)}" y="{HY}" width="4" height="{HH}" '
               f'fill="{BG}" opacity="{0.3+i*0.23:.2f}"/>')
out += [hairline(HX + HW + 3, HY - 2, HX + HW + 3, HY + HH + 2,
                 BORDER_STRONG, 1, "2 2"),
        rect(HX, HY + HH + 4, HW, 2, fill=BORDER, stroke="none"),
        rect(HX, HY + HH + 4, HW * 0.62, 2, fill=BORDER_STRONG, stroke="none"),
        mono_label(HX, HY + 64, "zustand 2: ans ende gescrollt", fill=FAINT,
                   size=6.5, ls=0.4)]
# zweiter Zustand: dieselbe Leiste, ans Ende gescrollt
FY = HY + 70
out.append(header(HX, FY, HW, 44))
out += [t(HX + 10, FY + 27, "…ession", fill=MUTED, size=11),
        rect(HX + 70, FY + 12, 54, 20, fill=SURFACE, stroke=BORDER),
        t(HX + 97, FY + 26, "TERMINAL", fill=MUTED, size=7.5, weight=500,
          family=MONO, anchor="middle", ls=0.4),
        rect(HX + 130, FY + 12, 46, 20, fill=SURFACE, stroke=BORDER),
        t(HX + 153, FY + 26, "SYSTEM", fill=MUTED, size=7.5, weight=500,
          family=MONO, anchor="middle", ls=0.4),
        rect(HX + 182, FY + 14, 56, 16, fill=MINT_SOFT, stroke=MINT_BORDER),
        t(HX + 210, FY + 25.5, "12.4K TOK", fill=MINT, size=6.5, family=MONO,
          anchor="middle"),
        rect(HX + 244, FY + 14, 52, 16, fill=SURFACE_2, stroke=BORDER),
        t(HX + 270, FY + 25.5, "CPU 24", fill=LABEL, size=6.5, family=MONO,
          anchor="middle")]
for i in range(3):
    out.append(f'<rect x="{HX-1+i*9}" y="{FY}" width="9" height="44" '
               f'fill="{BG}" opacity="{0.85-i*0.25:.2f}"/>')
s.append(cell(x2, y, "B2", "ALLE 5 INLINE (IST)", False) + "".join(out))
s.append(hint(x2 + 12, HY + 134, ["656 PX INHALT · 1015 PX IM SCHMALEN CHAT",
                                  "5 TEXTKNÖPFE + STATS SCROLLEN",
                                  "FADE-KANTEN VERSTECKEN AKTIONEN",
                                  "TITEL WIRD ABGESCHNITTEN"]))
s.append(tradeoff(x2, y + CH + 16,
                  "1015-PX-ZEILE SCROLLT · UNÜBERSICHTLICH"))

# --- B3: ⌘K-Palette + ⋯
HX, HY, HW, HH = x3 + 12, y + 34, 408, 44
out = [header(HX, HY, HW, HH, title="Neue Session",
              subtitle="~/omp-web · main")]
FX = HX + HW - 10 - 160
out += [rect(FX, HY + 10, 160, 24, fill=WELL, stroke=BORDER),
        glyph_search(FX + 13, HY + 22, col=FAINT, sw=1.1),
        t(FX + 23, HY + 25, "Aktionen suchen", fill=FAINT, size=7,
          family=MONO),
        rect(FX + 129, HY + 14, 24, 16, fill=SURFACE_2, stroke=BORDER),
        t(FX + 141, HY + 25, "⌘K", fill=LABEL, size=6.5, family=MONO,
          anchor="middle")]
mx = FX - 8 - 26
out += [rect(mx, HY + 11, 26, 26, fill=SURFACE, stroke=BORDER),
        glyph_more(mx + 13, HY + 24, col=LABEL, sw=1.4)]
palx, paly = x3 + 140, HY + 56
out += [popover(palx, paly, 260, 118),
        t(palx + 12, paly + 16, "// AKTIONEN //", fill=MUTED, size=6.5,
          family=MONO, ls=0.6),
        hairline(palx, paly + 24, palx + 260, paly + 24)]
for i, (lab, key) in enumerate([("Vollständiger Verlauf", "⌘⇧H"),
                                ("Titel generieren", "⌘⇧T"),
                                ("Terminal", "⌘`"),
                                ("Einstellungen", "⌘,")]):
    yy = paly + 42 + i * 19
    if i == 0:
        out.append(rect(palx + 1, yy - 10, 258, 17, fill=BORDER, stroke="none"))
    out += [t(palx + 12, yy + 2, lab, fill=LABEL, size=7.5),
            t(palx + 248, yy + 2, key, fill=FAINT, size=7, family=MONO,
              anchor="end")]
s.append(cell(x3, y, "B3", "⌘K-PALETTE + ⋯", False) + "".join(out))
s.append(hint(x3 + 12, HY + 62, ["ALLE AKTIONEN", "ÜBER DIE PALETTE", "",
                                 "HANDY OHNE TASTATUR", "LERNKURVE"]))
s.append(tradeoff(x3, y + CH + 16,
                  "LERNKURVE · AM HANDY OHNE TASTATUR"))

# ================================================================== C =======
y = ROW_Y[2]
s.append(row_label(y, "C", "RAIL", "DESKTOP · 3 VARIANTEN", "48 PX + TOOLTIPS"))

RAIL_ITEMS = [(glyph_plus, "Neu"), (glyph_projects, "Projects"),
              (glyph_calendar, "Kalender"), (glyph_clock, "Scheduled"),
              (glyph_spark, "Skills"), (glyph_bot, "Newsletters"),
              (glyph_stats, "Stats"), (glyph_settings, "Settings")]


def rail(x, y, w, labels=False):
    out = [rect(x, y, w, 190, fill=SURFACE, stroke=BORDER)]
    for i, (fn, lab) in enumerate(RAIL_ITEMS):
        yy = y + 3 + i * 23
        act = i == 2
        if act:
            out.append(rect(x, yy, 3, 23, fill=MINT, stroke="none"))
            out.append(rect(x + 3, yy, w - 3, 23, fill=BORDER, stroke="none"))
        cx = x + (16 if labels else w / 2)
        out.append(fn(cx, yy + 11.5, col=MINT if act else LABEL, sw=1.25))
        if labels:
            out.append(t(x + 29, yy + 14, lab, fill=FG if act else MUTED,
                         size=6.2))
    return "".join(out)


def chat_sliver(x, y, w):
    out = [rect(x, y, w, 190, fill=BG, stroke=BORDER),
           rect(x, y, w, 14, fill=SURFACE, stroke="none"),
           hairline(x, y + 14, x + w, y + 14),
           rect(x + 8, y + 5, 34, 3, fill=LABEL, stroke="none")]
    for i in range(5):
        out.append(tlines(x + 10, y + 28 + i * 26, w - 30, 3, 7, 2))
    return "".join(out)


# --- C1: 48 px + Tooltips (Empfehlung)
out = [rail(x1 + 16, y + 34, 48), chat_sliver(x1 + 80, y + 34, 176)]
tipx, tipy = x1 + 72, y + 34 + 3 + 2 * 23
out += [rect(tipx, tipy, 88, 22, fill=SURFACE_2, stroke=BORDER_STRONG),
        t(tipx + 8, tipy + 14, "Kalender", fill=FG, size=8),
        t(tipx + 80, tipy + 14, "G K", fill=FAINT, size=6.5, family=MONO,
          anchor="end")]
s.append(cell(x1, y, "C1", "48 PX + TOOLTIPS", True) + "".join(out))
s.append(hint(x1 + 272, y + 58, ["48 PX · ICONS + TOOLTIPS",
                                 "AKTIV: 3 PX MINT-KANTE",
                                 "TOOLTIP AUF HOVER",
                                 "TOUCH (≤640): KEIN RAIL → A"]))
s.append(tradeoff(x1, y + CH + 16,
                  "ICONS BRAUCHEN HOVER-FOKUS / TOOLTIPS"))

# --- C2: 72 px mit Labels
out = [rail(x2 + 16, y + 34, 72, labels=True),
       chat_sliver(x2 + 104, y + 34, 176)]
s.append(cell(x2, y, "C2", "72 PX MIT LABELS", False) + "".join(out))
s.append(hint(x2 + 296, y + 58, ["72 PX · LABELS IMMER SICHTBAR",
                                 "+24 PX BREITE",
                                 "FRISST CHATBREITE",
                                 "KEIN HOVER NÖTIG"]))
s.append(tradeoff(x2, y + CH + 16, "FRISST 24 PX MEHR BREITE"))

# --- C3: ein-/ausklappbar
out = [rail(x3 + 16, y + 34, 48), rail(x3 + 104, y + 34, 72, labels=True)]
ay = y + 34 + 88
out += [hairline(x3 + 70, ay, x3 + 98, ay, BORDER_STRONG),
        f'<path d="M {x3+92} {ay-4} L {x3+98} {ay} L {x3+92} {ay+4}" '
        f'fill="none" stroke="{LABEL}" stroke-width="1.2"/>',
        f'<path d="M {x3+74} {ay-4} L {x3+68} {ay} L {x3+74} {ay+4}" '
        f'fill="none" stroke="{LABEL}" stroke-width="1.2"/>',
        mono_label(x3 + 16, y + 34 + 196, "48", size=6, anchor="middle"),
        mono_label(x3 + 104, y + 34 + 196, "72", size=6, anchor="middle")]
s.append(cell(x3, y, "C3", "EIN-/AUSKLAPPBAR", False) + "".join(out))
s.append(hint(x3 + 204, y + 58, ["48 ↔ 72 PX UMSCHALTBAR",
                                 "ZUSATZ-ZUSTAND",
                                 "ZUSTAND MUSS GESPEICHERT WERDEN",
                                 "MEHR CODE"]))
s.append(tradeoff(x3, y + CH + 16,
                  "ZUSATZ-ZUSTAND · MEHR CODE"))

# ================================================================== D =======
y = ROW_Y[3]
s.append(row_label(y, "D", "SIDEBAR-STRUKTUR", "ALLE BREITEN · 3 VARIANTEN",
                   "EIN SCROLL + STICKY"))

PX, PY, PW, PH = x1 + 16, y + 32, 216, 202


def ws_head(x, y):
    return "".join([
        t(x + 12, y + 18, "Workspace", fill=FG, size=9, weight=500),
        mono_label(x + 12, y + 30, "OMP-WEB · MAIN", fill=FAINT, size=6, ls=0.4),
        rect(x + 10, y + 36, PW - 20, 16, fill=WELL, stroke=BORDER),
        glyph_search(x + 20, y + 44, col=FAINT, sw=1),
        t(x + 29, y + 47, "Projects · Sessions · Files", fill=FAINT, size=6,
          family=MONO),
        hairline(x, y + 58, x + PW, y + 58),
    ])


# --- D1: Ein Scroll + Sticky-Header (Empfehlung)
out = [rect(PX, PY, PW, PH, fill=SURFACE, stroke=BORDER), ws_head(PX, PY)]
y0 = PY + 58
out += [sec_head(PX, y0, PW, "Bots", count="2"),
        srow(PX, y0 + 16, PW, "Standard-Bot", meta="Aktiv"),
        sec_head(PX, y0 + 31, PW, "Projects", count="6", sticky=True, tag="STICKY"),
        srow(PX, y0 + 47, PW, "omp-web", active=True, meta="12"),
        srow(PX, y0 + 62, PW, "pi-coding-agent", depth=1, meta="8"),
        srow(PX, y0 + 77, PW, "docs-design", depth=1, meta="3"),
        sec_head(PX, y0 + 92, PW, "Explorer", count="41"),
        srow(PX, y0 + 108, PW, "components/", meta="18"),
        srow(PX, y0 + 123, PW, "lib/", meta="9"),
        rect(PX + PW - 3, y0 + 24, 3, 74, fill="none", stroke=BORDER),
        rect(PX + PW - 3, y0 + 33, 3, 30, fill=BORDER_STRONG, stroke="none"),
        t(PX + PW + 10, PY + 14, "→ CHAT", fill=FAINT, size=6.5, family=MONO,
          ls=0.4)]
s.append(cell(x1, y, "D1", "EIN SCROLL + STICKY-HEADER", True) + "".join(out))
s.append(hint(x1 + 272, y + 62, ["EIN KOPF (WORKSPACE)", "SUCHE GLOBAL",
                                 "STICKY-HEADER BEIM SCROLL",
                                 "AKTIVE ZEILE = MINT-KANTE"]))
s.append(tradeoff(x1, y + CH + 16,
                  "WENIGER KONTEXT BEI LANGEM SCROLL · EIN KOPF, EINE FLÄCHE"))

# --- D2: Tabs
PX, PY, PW, PH = x2 + 16, y + 32, 216, 202
out = [rect(PX, PY, PW, PH, fill=SURFACE, stroke=BORDER)]
out += [t(PX + 12, PY + 18, "Workspace", fill=FG, size=9, weight=500),
        mono_label(PX + 12, PY + 30, "OMP-WEB · MAIN", fill=FAINT, size=6,
                   ls=0.4),
        hairline(PX, PY + 38, PX + PW, PY + 38)]
for i, lab in enumerate(["Bots", "Projects", "Explorer"]):
    tx = PX + 10 + i * 68
    act = i == 1
    out.append(t(tx, PY + 54, lab, fill=FG if act else MUTED, size=8,
                 weight=500 if act else 400))
    if act:
        out.append(rect(tx, PY + 59, 26, 2, fill=MINT, stroke="none"))
out.append(hairline(PX, PY + 62, PX + PW, PY + 62))
out += [rect(PX + 10, PY + 70, PW - 20, 16, fill=WELL, stroke=BORDER),
        glyph_search(PX + 20, PY + 78, col=FAINT, sw=1),
        t(PX + 29, PY + 81, "Projects durchsuchen", fill=FAINT, size=6,
          family=MONO)]
for i, (lab, meta) in enumerate([("omp-web", "12"), ("pi-coding-agent", "8"),
                                 ("docs-design", "3"), ("orca", "5"),
                                 ("blaze", "2"), ("docs", "4")]):
    out.append(srow(PX, PY + 92 + i * 18, PW, lab, i == 0, meta=meta, size=8.5))
s.append(cell(x2, y, "D2", "TABS", False) + "".join(out))
s.append(hint(x2 + 272, y + 62, ["1 TAP MEHR PRO BEREICH",
                                 "TABS KOSTEN HÖHE",
                                 "NUR EIN BEREICH SICHTBAR"]))
s.append(tradeoff(x2, y + CH + 16,
                  "EIN TAP MEHR PRO BEREICH · TABS OKKUPIEREN HÖHE"))

# --- D3: Accordion
PX, PY, PW, PH = x3 + 16, y + 32, 216, 202
out = [rect(PX, PY, PW, PH, fill=SURFACE, stroke=BORDER), ws_head(PX, PY)]
ay = PY + 58
out += [sec_head(PX, ay, PW, "Bots", count="2"),
        glyph_chevron(PX + PW - 14, ay + 8, col=FAINT, sw=1.1, direction="right")]
oy = ay + 20
out += [sec_head(PX, oy, PW, "Projects", count="6", sticky=True),
        glyph_chevron(PX + PW - 14, oy + 8, col=MINT, sw=1.2, direction="down")]
for i, (lab, meta) in enumerate([("omp-web", "12"), ("pi-coding-agent", "8"),
                                 ("docs-design", "3")]):
    out.append(srow(PX, oy + 18 + i * 17, PW, lab, i == 0, meta=meta, size=8))
ey = oy + 70
out += [sec_head(PX, ey, PW, "Explorer", count="41"),
        glyph_chevron(PX + PW - 14, ey + 8, col=FAINT, sw=1.1, direction="right")]
s.append(cell(x3, y, "D3", "ACCORDION", False) + "".join(out))
s.append(hint(x3 + 272, y + 62, ["3 BITS ZUSTAND", "BEREICHE SPRINGEN",
                                 "3+ OFFEN = UNÜBERSICHTLICH"]))
s.append(tradeoff(x3, y + CH + 16,
                  "ZUSTANDS-MATRIX (3 BIT) · UNÜBERSICHTLICH"))

# ================================================================== E =======
y = ROW_Y[4]
s.append(row_label(y, "E", "STATS", "ALLE BREITEN · 3 VARIANTEN",
                   "CHIP + POPOVER/SHEET"))

EX, EY, EW = x1 + 12, y + 30, 408

# --- E1: Chip + Popover/Sheet (Empfehlung)
out = [rect(EX, EY, EW, 32, fill=SURFACE, stroke=BORDER),
       t(EX + 12, EY + 20, "Neue Session", fill=FG, size=9, weight=500),
       t(EX + 12, EY + 28, "~/omp-web · main", fill=FAINT, size=6,
         family=MONO),
       status_chip(EX + EW - 10, EY + 16, "CPU 24 · RAM 61", size=8)]
pox, poy = EX + 206, EY + 42
out += [popover(pox, poy, 200, 160),
        t(pox + 12, poy + 16, "// STATUS //", fill=LABEL, size=7, family=MONO,
          ls=0.6),
        hairline(pox, poy + 22, pox + 200, poy + 22),
        mono_label(pox + 10, poy + 34, "System", fill=FAINT, size=6, ls=0.5)]
for i, (lab, val, bar) in enumerate([("CPU", "24 %", 24),
                                     ("RAM", "61 %", 61),
                                     ("GPU", "12 %", 12)]):
    out.append(statrow(pox, poy + 38 + i * 18, 200, lab, val, bar=bar))
out += [hairline(pox, poy + 92, pox + 200, poy + 92),
        mono_label(pox + 10, poy + 102, "Session", fill=FAINT, size=6, ls=0.5)]
for i, (lab, val) in enumerate([("Tokens", "12.4K"), ("Kosten", "$0.42"),
                                ("Context", "38 %")]):
    out.append(statrow(pox, poy + 106 + i * 18, 200, lab, val))
s.append(cell(x1, y, "E1", "CHIP + POPOVER/SHEET", True) + "".join(out))
s.append(hint(x1 + 12, EY + 52, ["CHIP → POPOVER (DESKTOP)",
                                 "HANDY: SHEET VON UNTEN",
                                 "SYSTEM + SESSION IN EINEM PANEL",
                                 "44-PX-ZEILEN MIT EINHEITEN"]))
s.append(tradeoff(x1, y + CH + 16,
                  "EIN TAP MEHR ZU DEN DETAILS · POPOVER AM CHIP"))

# --- E2: Sidebar-Fuß
out = [rect(x2 + 16, y + 32, 216, 190, fill=SURFACE, stroke=BORDER)]
out += [t(x2 + 28, y + 50, "Workspace", fill=FG, size=9, weight=500),
        mono_label(x2 + 28, y + 62, "OMP-WEB · MAIN", fill=FAINT, size=6,
                   ls=0.4)]
for j, lab in enumerate(["BOTS", "PROJECTS", "EXPLORER"]):
    yy = y + 78 + j * 22
    out += [t(x2 + 26, yy, lab, fill=FAINT, size=6, family=MONO, ls=0.5),
            hairline(x2 + 16, yy + 5, x2 + 232, yy + 5),
            rect(x2 + 26, yy + 9, 90, 2.5, fill=BORDER, stroke="none")]
fy = y + 150
out += [rect(x2 + 16, fy, 216, 72, fill=SURFACE_2, stroke=BORDER),
        hairline(x2 + 16, fy, x2 + 232, fy, MINT_BORDER),
        mono_label(x2 + 26, fy + 12, "// STATUS //", fill=LABEL, size=6,
                   ls=0.6)]
for i, (lab, val) in enumerate([("CPU", "24 %"), ("RAM", "61 %"),
                                ("GPU", "12 %")]):
    out.append(t(x2 + 26, fy + 26 + i * 11, lab, fill=MUTED, size=6.5,
                 family=MONO))
    out.append(t(x2 + 222, fy + 26 + i * 11, val, fill=FG, size=6.5,
                 family=MONO, anchor="end"))
out += [t(x2 + 26, fy + 62, "TOKENS 12.4K · $0.42", fill=MINT, size=6,
          family=MONO, ls=0.3)]
s.append(cell(x2, y, "E2", "SIDEBAR-FUSS", False) + "".join(out))
s.append(hint(x2 + 272, y + 62, ["FIX AM SIDEBAR-FUSS",
                                 "AM HANDY = OVERLAY",
                                 "KEIN CHIP IM HEADER",
                                 "IMMER SICHTBAR"]))
s.append(tradeoff(x2, y + CH + 16,
                  "SIDEBAR IST AM HANDY EIN OVERLAY · STATS VERSTECKT"))

# --- E3: eigene Seite
EX, EY, EW = x3 + 12, y + 30, 408
out = [rect(EX, EY, EW, 176, fill=SURFACE, stroke=BORDER),
       rect(EX, EY, EW, 28, fill="#ffffff05", stroke="none"),
       hairline(EX, EY + 28, EX + EW, EY + 28),
       glyph_back(EX + 16, EY + 14, col=LABEL, sw=1.2),
       mono_label(EX + 30, EY + 18, "Stats", fill=LABEL, size=8, ls=0.6),
       status_chip(EX + EW - 10, EY + 14, "LIVE", size=6.5),
       hairline(EX + 204, EY + 34, EX + 204, EY + 150)]
out.append(mono_label(EX + 12, EY + 46, "System", fill=FAINT, size=6, ls=0.5))
for i, (lab, val) in enumerate([("CPU", "24 %"), ("RAM", "61 %"),
                                ("GPU", "12 %"), ("Load", "0.8")]):
    out += [t(EX + 12, EY + 62 + i * 16, lab.upper(), fill=MUTED, size=6.5,
              family=MONO),
            t(EX + 190, EY + 62 + i * 16, val, fill=FG, size=7, family=MONO,
              anchor="end")]
out.append(mono_label(EX + 216, EY + 46, "Session", fill=FAINT, size=6,
                      ls=0.5))
for i, (lab, val) in enumerate([("Tokens", "12.4K"), ("Kosten", "$0.42"),
                                ("Context", "38 %")]):
    out += [t(EX + 216, EY + 62 + i * 16, lab.upper(), fill=MUTED, size=6.5,
              family=MONO),
            t(EX + 396, EY + 62 + i * 16, val, fill=FG, size=7, family=MONO,
              anchor="end")]
for i in range(16):
    bh = (6 + (i * 7) % 26)
    out.append(rect(EX + 12 + i * 24, EY + 158 - bh, 14, bh,
                    fill=FAINT if i < 15 else MINT, stroke="none"))
out.append(t(EX + 12, EY + 168, "TOKENS / STUNDE", fill=FAINT, size=5.5,
             family=MONO, ls=0.4))
s.append(cell(x3, y, "E3", "EIGENE SEITE", False) + "".join(out))
s.append(t(x3 + 12, y + 226,
           "EIGENER VIEW · EIN TAP MEHR · LIVE-KONTEXT GEHT VERLOREN",
           fill=FAINT, size=8, family=MONO, ls=0.3))
s.append(tradeoff(x3, y + CH + 16,
                  "EIN TAP MEHR · VERLIERT DEN LIVE-KONTEXT"))

# ================================================================== F =======
y = ROW_Y[5]
s.append(row_label(y, "F", "PORTRAIT / VERTIKAL", "1080 × 1920 · 3 VARIANTEN",
                   "SIDEBAR ALS OVERLAY"))

PW_F = 104


def portrait(x, y, mode="closed", toggle=True):
    w, h = PW_F, 185
    out = [rect(x, y, w, h, fill=BG, stroke=BORDER_STRONG),
           rect(x + 1, y + 1, w - 2, 12, fill=SURFACE, stroke="none"),
           hairline(x, y + 13, x + w, y + 13),
           rect(x + 6, y + 5, 20, 2.5, fill=LABEL, stroke="none"),
           rect(x + 6, y + 9.5, 12, 1.6, fill=FAINT, stroke="none")]
    if toggle:
        for i in range(3):
            out.append(hairline(x + w - 12, y + 5 + i * 2.2,
                                x + w - 6, y + 5 + i * 2.2, LABEL, 1))
    out.append(rect(x + 1, y + 14, 5, h - 15, fill=SURFACE, stroke="none"))
    out.append(hairline(x + 6, y + 14, x + 6, y + h - 1))
    for i in range(8):
        out.append(f'<rect x="{x+2.3}" y="{y+21+i*10}" width="2.4" '
                   f'height="2.4" fill="{MINT if i == 2 else BORDER_STRONG}" '
                   f'stroke="none"/>')
    shift = 30 if mode == "push" else 0
    chat_x = x + 8 + shift
    aw = w - 9 - shift
    out.append(rect(chat_x, y + 15, aw, h - 16, fill=BG, stroke="none"))
    out += [rect(chat_x + 1, y + 21, aw - 17, 3, fill=LABEL, stroke="none"),
            tlines(chat_x + 1, y + 30, aw - 7, 4, 8, 2),
            rect(chat_x + 1, y + 64, aw - 21, 20, fill=WELL, stroke=BORDER),
            tlines(chat_x + 5, y + 68, aw - 33, 3, 5, 1.6),
            tlines(chat_x + 1, y + 92, aw - 7, 4, 8, 2),
            rect(chat_x + 1, y + h - 18, aw - 9, 8, fill=SURFACE,
                 stroke=BORDER)]
    if mode in ("overlay", "push", "fix"):
        sx = x + 7
        out.append(rect(sx, y + 14, 29, h - 15,
                        fill=SURFACE_2 if mode == "overlay" else SURFACE,
                        stroke=BORDER_STRONG if mode == "overlay" else BORDER))
        out.append(rect(sx, y + 14, 29, 10, fill=SURFACE, stroke="none"))
        out.append(hairline(sx, y + 24, sx + 29, y + 24))
        for i in range(9):
            yy = y + 30 + i * 10
            act = i == 2
            if act:
                out.append(rect(sx, yy, 1.6, 9, fill=MINT, stroke="none"))
            out.append(f'<rect x="{sx+5}" y="{yy+2.5}" width="{8 if i%3 else 6}" '
                       f'height="1.6" fill="{FAINT if act else BORDER}" '
                       f'stroke="none"/>')
            out.append(f'<rect x="{sx+15}" y="{yy+2.5}" width="{9 if i%2 else 7}" '
                       f'height="1.6" fill="{BORDER}" stroke="none"/>')
    if mode == "overlay":
        out.append(scrim_rect(x + 36, y + 14, w - 36, h - 15, 0.55))
    if mode == "push":
        out.append(hairline(x + 36, y + 15, x + 36, y + h - 2,
                            BORDER_STRONG, 1, "2 2"))
    return "".join(out)


def frame_caption(cx, y, text):
    return mono_label(cx, y, text, fill=FAINT, size=6, anchor="middle", ls=0.5)


# --- F1: Overlay (Empfehlung)
out = [portrait(x1 + 20, y + 32, "closed", True),
       portrait(x1 + 140, y + 32, "overlay", True),
       frame_caption(x1 + 20 + PW_F / 2, y + 228, "Zu"),
       frame_caption(x1 + 140 + PW_F / 2, y + 228, "Offen · Overlay")]
s.append(cell(x1, y, "F1", "SIDEBAR ALS OVERLAY", True) + "".join(out))
s.append(hint(x1 + 266, y + 62, ["RAIL 48 PX FIX",
                                 "SIDEBAR 300 PX ALS OVERLAY",
                                 "CHAT ≥ 60 % (≥ 648 PX)",
                                 "TOGGLE IM HEADER"]))
s.append(tradeoff(x1, y + CH + 16,
                  "SIDEBAR ÜBERDECKT KURZ DEN CHAT · CHAT BLEIBT BREIT"))

# --- F2: Push
out = [portrait(x2 + 20, y + 32, "closed", True),
       portrait(x2 + 140, y + 32, "push", True),
       frame_caption(x2 + 20 + PW_F / 2, y + 228, "Zu"),
       frame_caption(x2 + 140 + PW_F / 2, y + 228, "Offen · Push")]
s.append(cell(x2, y, "F2", "PUSH", False) + "".join(out))
s.append(hint(x2 + 266, y + 62, ["SIDEBAR SCHIEBT CHAT",
                                 "BEI 1080 BLEIBT < 700 PX",
                                 "PUSH-TRANSITION NÖTIG",
                                 "TOGGLE IMMER SICHTBAR"]))
s.append(tradeoff(x2, y + CH + 16,
                  "BEI 1080 PX BREITE BLEIBT ZU WENIG CHAT"))

# --- F3: zwei Spalten fix
out = [portrait(x3 + 20, y + 32, "fix", False)]
bx0 = x3 + 21
out += [bracket(bx0, bx0 + 4, y + 32 + 197, "48"),
        bracket(bx0 + 5, bx0 + 34, y + 32 + 197, "300"),
        bracket(bx0 + 35, bx0 + 103, y + 32 + 197, "CHAT")]
s.append(cell(x3, y, "F3", "ZWEI SPALTEN FIX", False) + "".join(out))
s.append(hint(x3 + 150, y + 62, ["RAIL + SIDEBAR FIX",
                                 "348 PX FIX · CHAT < 700 PX",
                                 "KEIN OVERLAY, KEIN TOGGLE",
                                 "PORTRAIT-VERLUST AM GRÖSSTEN"]))
s.append(tradeoff(x3, y + CH + 16,
                  "48 + 300 PX FIX · CHAT < 700 PX"))

# ============================================================ summary ======
TY = 1784
s.append(hairline(MX, 1752, W - MX, 1752))
s.append(eyebrow(MX, TY, "Zusammenfassung", size=11))
s.append(mono_label(MX + 186, TY, "EMPFEHLUNGEN AUS gen/DECISIONS.md",
                    fill=FAINT, size=9, ls=0.5))

COLS = (40, 136, 470, 860)
head_y = TY + 32
for cx, lab in zip(COLS, ("#", "ENTSCHEIDUNG", "★ EMPFEHLUNG", "WARUM / TRADEOFF")):
    s.append(mono_label(cx, head_y, lab,
                        fill=MINT if lab.startswith("★") else FAINT,
                        size=8.5, ls=0.7))
s.append(hairline(MX, head_y + 8, W - MX, head_y + 8))

TROWS = [
    ("A", "Handy-Navigation (≤640)", "Bottom-Bar 5 + Mehr",
     "Daumen-Nähe · kostet 56 px Höhe → „Mehr“-Sheet"),
    ("B", "Header-Aktionen", "Max. 2 Aktionen + ⋯",
     "Keine Scroll-Zone · Seltenes wandert ins Menü"),
    ("C", "Rail", "48 px + Tooltips",
     "Aktiv = 3 px Mint-Kante · Touch ohne Rail (→ A)"),
    ("D", "Sidebar-Struktur", "Ein Scroll + Sticky-Header",
     "Ein Kopf · drei Sektionen · eine Scrollfläche"),
    ("E", "Stats", "Chip + Popover/Sheet",
     "System + Session in einem Panel · 44-px-Zeilen"),
    ("F", "Portrait / Vertikal", "Sidebar als Overlay",
     "Chat behält ≥ 60 % Breite (≥ 648 px)"),
]
for i, (letter, dec, rec, why) in enumerate(TROWS):
    ry = head_y + 34 + i * 34
    s.append(t(MX, ry, letter, fill=MINT, size=11, weight=500, family=MONO,
               ls=0.5))
    s.append(t(COLS[1], ry, dec, fill=FG, size=10, family=SANS))
    s.append(t(COLS[2], ry, rec, fill=MINT, size=10, weight=500, family=MONO,
               ls=0.3))
    s.append(t(COLS[3], ry, why, fill=MUTED, size=9.5, family=MONO, ls=0.2))
    s.append(hairline(MX, ry + 12, W - MX, ry + 12, BORDER))

s.append(t(MX, 2052, "★ = EMPFEHLUNG · TRADEOFFS GEKÜRZT AUS gen/DECISIONS.md · "
                     "SKIZZEN ZEIGEN STRUKTUR, KEINE INHALTE · "
                     "PALETTE = svgkit (KEINE NEUEN FARBEN)",
           fill=FAINT, size=8.5, family=MONO, ls=0.3))
s.append(t(W - MX, 2052, "// V1 //", fill=FAINT, size=9, family=MONO,
           anchor="end", ls=0.8))
s.append(hairline(MX, 2072, W - MX, 2072))

with open("../variants.svg", "w") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{HGT}" '
            f'viewBox="0 0 {W} {HGT}">\n')
    f.write("\n".join(s))
    f.write("\n</svg>\n")
print("wrote variants.svg")
