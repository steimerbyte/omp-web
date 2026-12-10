#!/usr/bin/env python3
"""Shared composition for the 2026-12 message-collapse mocks.

One conversation, four screens: desktop/mobile x collapsed/expanded. The
only difference between the two states is the history head at the top of the
transcript. Two older messages carry files (an image attachment and presented
file cards) and stay visible while collapsed — marked with MIT DATEI.

Palette, type and the rail/sidebar/composer chrome follow the 2026-12 nav
mock series (docs/design/2026-12-nav); geometry is repeated here so this
folder stays self-contained.
"""
from __future__ import annotations

from svgkit import (
    BG, PAGE, SURFACE, SURFACE_2, WELL, FG, MUTED, FAINT, LABEL, BORDER,
    BORDER_STRONG,
    MINT, MINT_SOFT, MINT_BORDER, INK,
    t, mono_label, eyebrow, hairline, rect, corner_ticks, text_w, chip_w,
    glyph_back, glyph_bot, glyph_calendar, glyph_chat, glyph_chevron,
    glyph_clock, glyph_files, glyph_more, glyph_plus, glyph_projects,
    glyph_search, glyph_settings, glyph_spark, glyph_stats, glyph_terminal,
    status_chip, header_actions, bottom_bar,
)

W, HGT = 1440, 900
RAIL, SIDE, HEAD = 48, 300, 48
SIDE_R = RAIL + SIDE
X0 = SIDE_R
MX, MW = 400, 980
LIST_TOP = 104
COMPOSER_Y = 728

MOBILE_W, MOBILE_H = 390, 844
MHEAD = 44
M_X, M_W = 16, 358
M_TOP = 102
M_COMPOSER = 688
M_BAR = 754

LAST_N = 8           # messages after the head
HIDDEN = 12          # older messages the head actually hides


# ------------------------------------------------------------------ thread --
# pos, role, text, attachment kind. File messages are shown in both states.
THREAD = [
    (1, "user", "Die Liste wird zu lang — kürz sie.", None),
    (2, "omp", "Geprüft: die Collapse arbeitet pro Zeile.", None),
    (3, "user", "Nicht pro Zeile — den ganzen Verlauf.", None),
    (4, "omp", "Dann ein Kopf über der Liste mit einem Button.", None),
    (5, "user", "Und was passiert mit den Anhängen?", None),
    (6, "omp", "Die bleiben sichtbar. Sonst sucht sie jemand.", None),
    (7, "user", "Hier der Screenshot vom alten Kopf.", "image"),
    (8, "omp", "Acht Nachrichten bleiben offen, der Rest darüber.", None),
    (9, "user", "Gut. Und die Dateikarten?", None),
    (10, "omp", "Die zählen mit: Artefakt- und Dateikarten.", "cards"),
    (11, "user", "Dann bau den Kopf. Acht offen?", None),
    (12, "omp", "Acht. Alles davor liegt hinter dem Kopf.", None),
    (13, "user", "Und der Zähler?", None),
    (14, "omp", "Er nennt nur, was der Klick aufdeckt: zwölf.", None),
    (15, "user", "Dann passt es.", None),
    (16, "omp", "Der Zustand liegt pro Session, nicht global.", None),
    (17, "user", "Und die Tests?", None),
    (18, "omp", "Drei: Schwelle, Datei-Ausnahme, Zählung.", None),
    (19, "user", "Zusammenfassung?", None),
    (20, "omp", "Acht offen, zwölf dahinter.", None),
    (21, "user", "Gut so.", None),
    (22, "omp", "Dann ist der Kopf fertig.", None),
]

IMAGE = ("list-head-before.png", "PNG · 184 KB")
CARDS = ("docs/design/2026-12-message-collapse/index.html", "lib/chat-collapse.ts")


def visible(expanded):
    if expanded:
        return THREAD
    return [m for m in THREAD if m[0] > len(THREAD) - LAST_N or m[3]]


# --------------------------------------------------------------- primitives --
def fit_end(s, maxw, size=9.5, family="Geist Mono"):
    """Truncate from the front: '…/collapse/index.html'."""
    if text_w(s, size, family) <= maxw:
        return s
    for i in range(1, len(s)):
        cand = "…" + s[i:]
        if text_w(cand, size, family) <= maxw:
            return cand
    return "…"


def tag(x, y, label, *, anchor="start", h=16, size=8):
    w = text_w(label, size, "Geist Mono", 0.6) + 12
    if anchor == "end":
        x -= w
    return "".join([
        rect(x, y, w, h, fill=MINT_SOFT, stroke=MINT_BORDER),
        t(x + w / 2, y + h / 2 + 3, label, fill=MINT, size=size, weight=500,
          family="Geist Mono", anchor="middle", ls=0.6),
    ])


def glyph_folder(cx, cy, col=FAINT, sw=1.2):
    return (f'<path d="M {cx-6.5} {cy-4.5} H {cx-2.5} L {cx-0.5} {cy-2.5} '
            f'H {cx+6.5} V {cy+5.5} H {cx-6.5} Z" fill="none" stroke="{col}" '
            f'stroke-width="{sw}" stroke-linejoin="round"/>')


def thumb(x, y, w=72, h=48):
    out = [rect(x, y, w, h, fill="#0c0c0c", stroke=BORDER)]
    out.append(rect(x + 6, y + 7, w - 12, 5, fill="#ffffff16", stroke="none"))
    out.append(rect(x + 6, y + 17, w - 20, 4, fill="#ffffff0f", stroke="none"))
    out.append(rect(x + 18, y + 25, w - 24, 4, fill="#ffffff0f", stroke="none"))
    out.append(rect(x + 6, y + 33, w - 12, 4, fill="#ffffff0f", stroke="none"))
    out.append(rect(x + 6, y + 41, 18, 2, fill=MINT, stroke="none"))
    return "".join(out)


def image_card(x, y, w, name, meta, *, h=60, tw=72):
    out = [rect(x, y, w, h, fill=WELL, stroke=BORDER), thumb(x + 8, y + 6, tw, h - 12)]
    out.append(t(x + 92, y + 25, name, fill=FG, size=10, family="Geist Mono"))
    out.append(t(x + 92, y + 41, meta, fill=FAINT, size=8.5, family="Geist Mono"))
    return "".join(out)


def file_card(x, y, w, path, *, h=32, label="ÖFFNEN"):
    out = [rect(x, y, w, h, fill=WELL, stroke=BORDER)]
    out.append(glyph_files(x + 13, y + h / 2, col=MUTED))
    out.append(t(x + 27, y + h / 2 + 3.5, path, fill=FG, size=9.5,
                 family="Geist Mono"))
    out.append(t(x + w - 12, y + h / 2 + 3, label, fill=FAINT, size=8,
                 family="Geist Mono", anchor="end", ls=0.6))
    return "".join(out)


def collapse_head(x, y, w, *, expanded, h=36, size=10):
    """The list head. A button, full column width, 36 px tall."""
    out = [rect(x, y, w, h, fill=WELL, stroke=BORDER)]
    out.append(glyph_chevron(x + 14, y + h / 2, col=LABEL, sw=1.4,
                             direction="up" if expanded else "down"))
    label = f"{HIDDEN} ältere Nachrichten"
    out.append(t(x + 28, y + h / 2 + 3.5, label, fill=FG, size=size,
                 family="Geist Mono", ls=0.2))
    out.append(t(x + w - 14, y + h / 2 + 3, "AUSBLENDEN" if expanded else "EINBLENDEN",
                 fill=FAINT, size=8.5, family="Geist Mono", anchor="end", ls=0.7))
    return "".join(out)


# ------------------------------------------------------------------ desktop --
def sidebar_row(x, y, w, h, label, meta=None, *, active=False, depth=0):
    out = []
    if active:
        out.append(rect(x, y, 3, h, fill=MINT, stroke="none"))
        out.append(rect(x + 3, y, w - 3, h, fill="#ffffff0a", stroke="none"))
    out.append(t(x + 16 + depth * 12, y + h / 2 + 4.5, label,
                 fill=FG if active else MUTED, size=12.5,
                 weight=500 if active else 400))
    if meta:
        out.append(t(x + w - 14, y + h / 2 + 4.5, meta, fill=FAINT, size=9.5,
                     family="Geist Mono", anchor="end"))
    return "".join(out)


def rail():
    items = [glyph_chat, glyph_projects, glyph_calendar, glyph_clock,
             glyph_spark, glyph_bot, glyph_stats, glyph_settings]
    out = [rect(0, 0, RAIL, HGT, fill=PAGE, stroke="none")]
    out.append(rect(6, 8, 36, 36, fill=SURFACE, stroke=BORDER))
    out.append(glyph_plus(24, 26, col=LABEL))
    for i, fn in enumerate(items):
        out.append(rail_item(0, 56 + i * 48, RAIL, fn, active=(i == 0)))
    return "".join(out)


def rail_item(x, y, w, fn, active=False):
    out = []
    if active:
        out.append(rect(x, y, 3, 40, fill=MINT, stroke="none"))
        out.append(rect(x + 3, y, w - 3, 40, fill="#ffffff0a", stroke="none"))
    out.append(fn(x + w / 2, y + 20, col=MINT if active else LABEL))
    return "".join(out)


def sidebar():
    out = [rect(RAIL, 0, SIDE, HGT, fill=PAGE, stroke="none")]
    out.append(glyph_bot(66, 24, col=MINT))
    out.append(t(80, 28, "omp-web", fill=FG, size=13, weight=500))
    out.append(glyph_more(330, 24, col=FAINT))
    out.append(rect(60, 44, SIDE - 24, 26, fill=WELL, stroke=BORDER))
    out.append(glyph_search(72, 57, col=FAINT))
    out.append(t(84, 61, "Suchen", fill=FAINT, size=11.5))

    y = 82
    out.append(eyebrow(RAIL, y, "bots", size=10))
    out.append(t(SIDE_R - 16, y, "2", fill=FAINT, size=10, family="Geist Mono",
                 anchor="end"))
    out.append(hairline(RAIL, y + 10, SIDE_R, y + 10, BORDER))
    y += 14
    out.append(sidebar_row(RAIL, y, SIDE, 30, "Main", "03:12", active=True))
    y += 30
    out.append(sidebar_row(RAIL, y, SIDE, 30, "Review", "02:58"))
    y += 42

    out.append(eyebrow(RAIL, y, "projects", size=10))
    out.append(t(SIDE_R - 16, y, "8", fill=FAINT, size=10, family="Geist Mono",
                 anchor="end"))
    out.append(hairline(RAIL, y + 10, SIDE_R, y + 10, BORDER))
    y += 14
    out.append(sidebar_row(RAIL, y, SIDE, 30, "omp-web", "12"))
    y += 30
    sessions = [("Alte Nachrichten", "14:32", True), ("Sidebar-Fix", "13:05", False),
                ("Terminal-Layout", "11:41", False), ("Mockups 2026-12", "09:18", False),
                ("Status-Chip", "gestern", False), ("Fork-Race", "gestern", False)]
    for label, meta, act in sessions:
        out.append(sidebar_row(RAIL, y, SIDE, 30, label, meta, active=act, depth=1))
        y += 30
    y += 12

    out.append(eyebrow(RAIL, y, "explorer", size=10))
    out.append(hairline(RAIL, y + 10, SIDE_R, y + 10, BORDER))
    y += 14
    files = [("components", "dir"), ("ChatWindow.tsx", "42"), ("ChatInput.tsx", "31"),
             ("collapsible", "dir"), ("CollapsibleMessage.tsx", "18"),
             ("lib", "dir"), ("chat-collapse.ts", "09"), ("docs", "dir"),
             ("2026-12-message-collapse", "6")]
    for name, meta in files:
        is_dir = meta == "dir"
        out.append(glyph_files(60, y + 15, col=FAINT) if not is_dir
                   else glyph_folder(60, y + 15, col=FAINT))
        out.append(t(76, y + 19.5, name, fill=MUTED if is_dir else FG, size=11.5))
        out.append(t(SIDE_R - 16, y + 19.5, "" if is_dir else meta, fill=FAINT,
                     size=9.5, family="Geist Mono", anchor="end"))
        y += 28
    return "".join(out)


def dheader():
    chip = "CPU 42 % · RAM 61 %"
    cw = chip_w(chip, 10, 14)
    chip_x = W - 16 - cw
    out = [rect(SIDE_R, 0, W - SIDE_R, HEAD, fill=BG, stroke="none")]
    out.append(t(SIDE_R + 20, 19, "OMP-WEB / FEAT-MESSAGE-COLLAPSE", fill=FAINT,
                 size=8.5, family="Geist Mono", ls=0.5))
    out.append(t(SIDE_R + 20, 37, "Alte Nachrichten", fill=FG, size=13.5,
                 weight=500))
    out.append(hairline(SIDE_R, HEAD, W, HEAD, BORDER))
    out.append(header_actions(chip_x - 10, 24,
                              [("icon", glyph_clock), ("icon", glyph_terminal),
                               ("icon", glyph_more)]))
    out.append(status_chip(W - 16, 24, chip))
    return "".join(out)


def dcomposer():
    out = [rect(SIDE_R, COMPOSER_Y, W - SIDE_R, HGT - COMPOSER_Y, fill=BG,
                stroke="none"),
           hairline(SIDE_R, COMPOSER_Y, W, COMPOSER_Y, BORDER)]
    items = (("RECHERCHE", True), ("PLAN", False), ("VERIFY", False),
             ("REVIEW", False))
    widths = [text_w(lab, 9, "Geist Mono", 0.5) + 18 for lab, _ in items]
    x = MX + MW - sum(widths) - 6 * (len(items) - 1)
    for (lab, act), w in zip(items, widths):
        out.append(rect(x, 740, w, 20, fill=MINT_SOFT if act else SURFACE,
                        stroke=MINT_BORDER if act else BORDER))
        out.append(t(x + w / 2, 754, lab, fill=MINT if act else MUTED, size=9,
                     weight=500, family="Geist Mono", anchor="middle", ls=0.5))
        x += w + 6

    iy = 772
    out.append(rect(MX, iy, MW, 56, fill=SURFACE, stroke=BORDER_STRONG))
    out.append(corner_ticks(MX, iy, MW, 56, ink="#ffffff", arm=4))
    out.append(t(MX + 16, iy + 34, "Nachricht …   /  Befehle · @ Dateien · "
                 "↑ Verlauf", fill=FAINT, size=13.5))
    send_w = 88
    sx = MX + MW - 104
    c = 3
    path = (f"M {sx+c} {iy+11} H {sx+send_w-c} V {iy+11+c} H {sx+send_w} "
            f"V {iy+45-c} H {sx+send_w-c} V {iy+45} H {sx+c} V {iy+45-c} "
            f"H {sx} V {iy+11+c} Z")
    out.append(f'<path d="{path}" fill="{FG}"/>')
    out.append(t(sx + send_w / 2 - 10, iy + 34.5, "Senden", fill=INK, size=12.5,
                 weight=500, anchor="middle"))
    out.append(t(sx + send_w - 22, iy + 34, "⏎", fill=INK, size=11,
                 family="Geist Mono", anchor="middle"))

    out.append(glyph_files(MX + 18, 866, col=MUTED))
    out.append(tag(MX + 36, 852, "AUTO", h=20, size=9))
    label = "SONNET 4.5 · HIGH"
    lw = text_w(label, 9, "Geist Mono", 0.5)
    out.append(rect(MX + MW - lw - 18 - 4, 860, 3, 3, fill=MINT, stroke="none"))
    out.append(t(MX + MW, 866, label, fill=FAINT, size=9, family="Geist Mono",
                 anchor="end", ls=0.5))
    return "".join(out)


def msg_desktop(x, y, w, m):
    pos, role, text, kind = m
    out = [mono_label(x, y + 8, "USER" if role == "user" else "OMP",
                      fill=LABEL, size=9, ls=0.8)]
    if kind:
        out.append(tag(x + w, y - 1, "MIT DATEI", anchor="end"))
    out.append(t(x, y + 27, text, fill=FG, size=13.5))
    if kind == "image":
        out.append(image_card(x, y + 36, 380, *IMAGE))
        return "".join(out), y + 108
    if kind == "cards":
        out.append(file_card(x, y + 36, 540, CARDS[0]))
        out.append(file_card(x, y + 72, 540, CARDS[1]))
        return "".join(out), y + 116
    return "".join(out), y + 46


# ------------------------------------------------------------------- mobile --
def mheader():
    out = [rect(0, 0, MOBILE_W, MHEAD, fill=BG, stroke="none"),
           hairline(0, MHEAD, MOBILE_W, MHEAD, BORDER)]
    out.append(glyph_back(22, 22, col=LABEL))
    out.append(hairline(44, 12, 44, 32, BORDER))
    out.append(mono_label(52, 26.5, "OMP", fill=FAINT, size=9))
    out.append(t(78, 27, "Alte Nachrichten", fill=FG, size=13, weight=500))
    out.append(status_chip(338, 22, "CPU 12 %"))
    out.append(glyph_more(368, 22, col=LABEL))
    return "".join(out)


def mcomposer():
    out = [rect(0, M_COMPOSER, MOBILE_W, M_BAR - M_COMPOSER, fill=BG,
                stroke="none"),
           hairline(0, M_COMPOSER, MOBILE_W, M_COMPOSER, BORDER)]
    out.append(rect(M_X, 688, M_W, 52, fill=WELL, stroke=BORDER_STRONG))
    out.append(t(M_X + 14, 719, "Nachricht an omp …", fill=FAINT, size=12.5))
    out.append(rect(326, 694, 40, 40, fill=MINT, stroke="none"))
    out.append(f'<path d="M 338 714 H 354 M 348 708 L 354 714 L 348 720" '
               f'fill="none" stroke="{INK}" stroke-width="1.6" '
               f'stroke-linecap="round" stroke-linejoin="round"/>')
    return "".join(out)


def msg_mobile(y, m):
    pos, role, text, kind = m
    out = []
    if role == "user":
        bw = min(330, text_w(text, 12.5) + 24)
        bx = MOBILE_W - 16 - bw
        if kind:
            out.append(tag(MOBILE_W - 16, y, "MIT DATEI", anchor="end"))
            y += 20
        out.append(rect(bx, y, bw, 35, fill=SURFACE_2, stroke=BORDER))
        out.append(t(bx + 12, y + 22, text, fill=FG, size=12.5))
        if kind == "image":
            out.append(image_card(MOBILE_W - 16 - 250, y + 39, 250, *IMAGE,
                                  h=56, tw=56))
            return "".join(out), y + 101
        return "".join(out), y + 42
    out.append(mono_label(M_X, y + 9, "OMP", fill=LABEL, size=9, ls=0.8))
    if kind:
        out.append(tag(MOBILE_W - 16, y - 1, "MIT DATEI", anchor="end"))
    out.append(t(M_X, y + 26, text, fill=FG, size=12.5))
    if kind == "cards":
        out.append(file_card(M_X, y + 34, M_W, fit_end(CARDS[0], 250)))
        out.append(file_card(M_X, y + 70, M_W, CARDS[1]))
        return "".join(out), y + 110
    return "".join(out), y + 42


def mbar():
    return bottom_bar(0, M_BAR, MOBILE_W, 56,
                      [("Chat", glyph_chat), ("Projects", glyph_projects),
                       ("Kalender", glyph_calendar), ("Bots", glyph_bot),
                       ("Mehr", glyph_more)], active_index=0, safe_bottom=34)


# ------------------------------------------------------------------ compose --
def compose_desktop(expanded):
    out = [rect(0, 0, W, HGT, fill=BG, stroke="none")]
    out.append(rail())
    out.append(sidebar())
    out.append(dheader())
    y = LIST_TOP - 44
    out.append(collapse_head(MX, y, MW, expanded=expanded))
    y = LIST_TOP
    for m in visible(expanded):
        svg, next_y = msg_desktop(MX, y, MW, m)
        if next_y > COMPOSER_Y:
            break
        out.append(svg)
        y = next_y
    out.append(dcomposer())
    out.append(rect(0.5, 0.5, W - 1, HGT - 1, fill="none", stroke=BORDER))
    return out


def compose_mobile(expanded):
    out = [rect(0, 0, MOBILE_W, MOBILE_H, fill=BG, stroke="none")]
    out.append(mheader())
    out.append(collapse_head(M_X, 54, M_W, expanded=expanded, h=44, size=9.5))
    y = M_TOP
    for m in visible(expanded):
        svg, next_y = msg_mobile(y, m)
        if next_y > M_COMPOSER:
            break
        out.append(svg)
        y = next_y
    out.append(mcomposer())
    out.append(mbar())
    out.append(rect(0.5, 0.5, MOBILE_W - 1, MOBILE_H - 1, fill="none",
                    stroke=BORDER))
    return out


def write_svg(name, parts, w=W, h=HGT):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" '
           f'height="{h}" viewBox="0 0 {w} {h}">\n'
           + "\n".join(parts) + "\n</svg>\n")
    path = f"../{name}.svg"
    with open(path, "w", encoding="utf-8") as f:
        f.write(svg)
    print(f"wrote {path} ({len(svg)} bytes)")
