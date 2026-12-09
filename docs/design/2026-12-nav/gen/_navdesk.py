#!/usr/bin/env python3
"""Shared composition for the 2026-12 desktop navigation mocks (D1–D5, light).

Private to this folder: svgkit.py stays the primitive library; this module owns
the recurring desktop shell so every screen shares identical geometry.

Decisions demonstrated (see DECISIONS.md):
  B  header = max. 2 icon actions + "⋯"-menu + status chip
  C  rail = 48 px, 36 px buttons, tooltips, mint edge on the active item
  D  sidebar = one scroll, sticky mono section headers, one global search
  E  status = chip in the header, stats popover with 44 px rows

Dark is the default palette. LIGHT carries the noctalia-light tokens from
app/globals.css :root (--bg #dcddea, --bg-panel #cfd2e4, --accent #5058b1,
--text #292b45); its hairline is the alpha equivalent rgba(41,43,69,0.12).
"""
from svgkit import (
    t, hairline, rect, corner_ticks, text_w, wafer_ellipse_unique, live_dot,
    glyph_chat, glyph_projects, glyph_calendar, glyph_clock, glyph_spark,
    glyph_files, glyph_stats, glyph_settings, glyph_more, glyph_search,
    glyph_plus, glyph_chevron, glyph_terminal, MONO,
)

W, HGT = 1440, 900
RAIL = 48
SIDE = 300
SIDE_R = RAIL + SIDE
HEAD = 48


class Pal:
    """One flat token bag; every draw helper takes it explicitly."""

    def __init__(self, **kw):
        self.__dict__.update(kw)


DARK = Pal(
    page="#08090b", bg="#121212", surface="#1a1a1a", surface2="#222222",
    well="#0c0c0c",
    fg="#ededed", muted="#ffffff80", faint="#ffffff4d", label="#ffffffb3",
    hair="#ffffff14", hair_strong="#ffffff29",
    accent="#34e3a0", accent_soft="#34e3a01f", accent_border="#34e3a040",
    primary_fill="#ededed", primary_ink="#08090b", ticks="#ffffff",
    highlight="#ffffff0a", wafer_op=0.26,
)

LIGHT = Pal(
    page="#cfd2e4", bg="#dcddea", surface="#cfd2e4", surface2="#c2c6dd",
    well="#c2c6dd",
    fg="#292b45", muted="#414765", faint="#505675", label="#414765",
    hair="#292b451f", hair_strong="#8b91b5",
    accent="#5058b1", accent_soft="#5058b11a", accent_border="#5058b140",
    primary_fill="#5058b1", primary_ink="#f0eff7", ticks="#292b45",
    highlight="#292b450d", wafer_op=0.13,
)

CHIP_TEXT = "CPU 42 % · RAM 61 %"
CHIP_W = text_w(CHIP_TEXT, 10, MONO, 0.6) + 14 + 16
CHIP_RIGHT = W - 16
CHIP_X = CHIP_RIGHT - CHIP_W
MORE_R = CHIP_X - 10
MORE_X = MORE_R - 34
SLOT2_X = MORE_X - 6 - 34
SLOT1_X = SLOT2_X - 6 - 34

TITLES = {"chat": "Navigation: Topleiste und Sidebar", "projects": "Projekte"}
CRUMBS = {"chat": "OMP-WEB / FEAT-NAV-REDESIGN", "projects": "OMP-WEB / PROJEKTE"}


# ------------------------------------------------------------- primitives --
def mono(x, y, s, p, *, size=10, fill=None, anchor="start", ls=0.6, weight=500):
    return t(x, y, s, fill=fill or p.faint, size=size, weight=weight,
             family=MONO, anchor=anchor, ls=ls)


def eyebrow_p(p, x, y, label, size=10):
    lab = label.upper()
    lw = text_w(lab, size, MONO, 0.48)
    sw = size * 0.6
    pad = 4
    return (t(x, y, "/", fill=p.faint, size=size, family=MONO)
            + t(x + pad + sw, y, lab, fill=p.label, size=size, weight=500,
                family=MONO, ls=0.48)
            + t(x + pad + sw + lw + pad, y, "/", fill=p.faint, size=size,
                family=MONO))


def glyph_panel(cx, cy, col, sw=1.3):
    """Sidebar toggle: framed panel with one vertical divider."""
    return (rect(cx - 7, cy - 5, 14, 10, fill="none", stroke=col, sw=sw)
            + hairline(cx - 2, cy - 5, cx - 2, cy + 5, col, sw))


def glyph_folder(cx, cy, col, sw=1.3):
    return (f'<path d="M {cx-6.5} {cy-4.5} H {cx-2.5} L {cx-0.5} {cy-2.5} '
            f'H {cx+6.5} V {cy+5.5} H {cx-6.5} Z" fill="none" stroke="{col}" '
            f'stroke-width="{sw}" stroke-linejoin="round"/>')


def glyph_branch(cx, cy, col, sw=1.3):
    out = [f'<circle cx="{cx-4}" cy="{cy+4}" r="2.1" fill="none" stroke="{col}" '
           f'stroke-width="{sw}"/>',
           f'<circle cx="{cx+4}" cy="{cy-4}" r="2.1" fill="none" stroke="{col}" '
           f'stroke-width="{sw}"/>',
           f'<path d="M {cx-4} {cy+2} V {cy-2} H {cx+2}" fill="none" '
           f'stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>']
    return "".join(out)


def glyph_archive(cx, cy, col, sw=1.3):
    return (rect(cx - 6, cy - 3, 12, 9, fill="none", stroke=col, sw=sw)
            + hairline(cx - 8, cy - 5.5, cx + 8, cy - 5.5, col, sw)
            + hairline(cx - 2, cy + 1, cx + 2, cy + 1, col, sw))


def ticks(p, x, y, w, h):
    return corner_ticks(x, y, w, h, ink=p.ticks, arm=4)


def tag(p, x, y, label, *, active=False, h=22, size=9):
    w = text_w(label, size, MONO, 0.5) + 18
    out = [rect(x, y, w, h,
                fill=p.accent_soft if active else p.surface,
                stroke=p.accent_border if active else p.hair),
           t(x + w / 2, y + h / 2 + 3, label,
             fill=p.accent if active else p.muted, size=size, weight=500,
             family=MONO, anchor="middle", ls=0.5)]
    return "".join(out)


# ------------------------------------------------------------------- rail --
RAIL_TOP = [
    ("chat", glyph_chat),
    ("projects", glyph_projects),
    ("calendar", glyph_calendar),
    ("scheduled", glyph_clock),
    ("skills", glyph_spark),
    ("newsletters", glyph_files),
    ("stats", glyph_stats),
]
RAIL_TOOLTIP = {"chat": "CHAT", "projects": "PROJEKTE", "calendar": "KALENDER",
                "scheduled": "SCHEDULED", "skills": "SKILLS",
                "newsletters": "NEWSLETTERS", "stats": "STATS", "settings": "EINSTELLUNGEN"}


def rail_item(p, x, y, fn, *, active=False, hover=False):
    out = []
    if active:
        out.append(rect(x, y - 2, 3, 40, fill=p.accent, stroke="none"))
        out.append(rect(x + 4, y - 2, 32, 40, fill=p.highlight, stroke="none"))
    elif hover:
        out.append(rect(x, y - 2, 36, 40, fill=p.highlight, stroke="none"))
    out.append(fn(x + 18, y + 18, col=p.accent if active else p.label))
    return "".join(out)


def tooltip_plate(p, x, cy, label, hint=None):
    w = (text_w(label, 9.5, MONO, 0.55) + 22
         + (text_w(hint, 9, MONO) + 14 if hint else 0))
    h = 26
    out = [f'<path d="M {x} {cy-5} L {x+6} {cy} L {x} {cy+5} Z" '
           f'fill="{p.surface2}" stroke="{p.hair_strong}"/>',
           rect(x + 5, cy - h / 2, w, h, fill=p.surface2, stroke=p.hair_strong),
           t(x + 13, cy + 3.5, label, fill=p.fg, size=9.5, weight=500,
             family=MONO, ls=0.55)]
    if hint:
        out.append(mono(x + w - 9, cy + 3.5, hint, p, size=9, anchor="end"))
    return "".join(out)


def rail(p, active, tooltip=None):
    out = [rect(6, 8, 36, 36, fill=p.surface, stroke=p.hair),
           glyph_spark(24, 26, col=p.accent)]
    for i, (key, fn) in enumerate(RAIL_TOP):
        y = 64 + i * 48
        out.append(rail_item(p, 6, y, fn, active=key == active,
                             hover=key == tooltip))
    out.append(hairline(6, 820, 42, 820, p.hair))
    out.append(rail_item(p, 6, 842, glyph_settings, active=active == "settings",
                         hover=tooltip == "settings"))
    return "".join(out)


def rail_tooltip(p, key):
    if key == "settings":
        return tooltip_plate(p, 54, 860, RAIL_TOOLTIP[key])
    idx = next(i for i, (name, _) in enumerate(RAIL_TOP) if name == key)
    return tooltip_plate(p, 54, 64 + idx * 48 + 18, RAIL_TOOLTIP[key])


# ----------------------------------------------------------------- header --
ACTION_GLYPHS = {
    "history": glyph_clock, "terminal": glyph_terminal, "more": glyph_more,
    "search": glyph_search, "plus": glyph_plus,
}


def icon_button(p, x, key, *, active=False):
    out = [rect(x, 7, 34, 34, fill=p.surface2 if active else p.surface,
                stroke=p.accent_border if active else p.hair),
           ACTION_GLYPHS[key](x + 17, 24, col=p.fg if active else p.label)]
    return "".join(out)


def status_chip(p, x_right, cy, text, *, open_=False):
    w = text_w(text, 10, MONO, 0.6) + 14 + 16
    x = x_right - w
    out = [rect(x, cy - 9, w, 18, fill=p.accent_soft,
                stroke=p.accent if open_ else p.accent_border),
           t(x + 9, cy + 3.5, text.upper(), fill=p.accent, size=10, weight=500,
             family=MONO, ls=0.6),
           glyph_chevron(x + w - 9, cy, col=p.accent, sw=1.2,
                         direction="up" if open_ else "down")]
    return "".join(out)


def header(p, x0, title, crumb, actions, *, menu_open=False, status_open=False):
    out = [rect(x0, 0, W - x0, HEAD, fill=p.page, stroke="none"),
           hairline(x0, HEAD, W, HEAD, p.hair)]
    tx = x0 + 16
    out.append(rect(tx, 7, 34, 34, fill=p.surface, stroke=p.hair_strong))
    out.append(glyph_panel(tx + 17, 24, col=p.label))
    out.append(t(tx + 50, 28, crumb, fill=p.label, size=9.5, weight=500,
                 family=MONO, ls=0.5))
    out.append(t((x0 + W) / 2, 29, title, fill=p.fg, size=14, weight=500,
                 anchor="middle"))
    for x, key in zip((SLOT1_X, SLOT2_X), actions):
        out.append(icon_button(p, x, key))
    out.append(icon_button(p, MORE_X, "more", active=menu_open))
    out.append(status_chip(p, CHIP_RIGHT, 24, CHIP_TEXT, open_=status_open))
    return "".join(out)


# ---------------------------------------------------------------- sidebar --
def sec(p, x, y, w, label, count=None):
    out = [eyebrow_p(p, x + 16, y + 14, label, size=10)]
    if count is not None:
        out.append(mono(x + w - 16, y + 14, str(count), p, size=9.5,
                        anchor="end", ls=0.4))
    out.append(hairline(x, y + 24, x + w, y + 24, p.hair))
    return "".join(out)


def project_row(p, x, y, w, h, name, count, *, current=False, expanded=False):
    """Current project = quiet highlight; only the selected row carries the
    accent edge (the active session), so the tree never shows two selections."""
    out = []
    if current:
        out.append(rect(x, y, w, h, fill=p.highlight, stroke="none"))
    out.append(glyph_folder(x + 22, y + h / 2, col=p.muted))
    out.append(t(x + 36, y + h / 2 + 4, name,
                 fill=p.fg if current else p.muted, size=12.5,
                 weight=500 if current else 400))
    out.append(mono(x + w - 34, y + h / 2 + 4, str(count), p, size=9.5,
                    anchor="end"))
    out.append(glyph_chevron(x + w - 18, y + h / 2, col=p.faint, sw=1.2,
                             direction="up" if expanded else "right"))
    out.append(hairline(x, y + h, x + w, y + h, p.hair))
    return "".join(out)


def session_row(p, x, y, w, h, label, meta, *, active=False):
    out = []
    if active:
        out.append(rect(x, y, 3, h, fill=p.accent, stroke="none"))
        out.append(rect(x + 3, y, w - 3, h, fill=p.highlight, stroke="none"))
    out.append(t(x + 30, y + h / 2 + 4, label,
                 fill=p.fg if active else p.muted, size=12.5,
                 weight=500 if active else 400))
    out.append(mono(x + w - 14, y + h / 2 + 4, meta, p, size=9.5,
                    anchor="end", ls=0.3))
    out.append(hairline(x, y + h, x + w, y + h, p.hair))
    return "".join(out)


def tree_row(p, x, y, w, h, name, *, folder=False, open_=False, meta=None):
    out = []
    if folder:
        out.append(glyph_chevron(x + 18, y + h / 2, col=p.faint, sw=1.2,
                                 direction="down" if open_ else "right"))
    out.append((glyph_folder if folder else glyph_files)(
        x + 34, y + h / 2, col=p.muted))
    out.append(t(x + 46, y + h / 2 + 4, name, fill=p.muted, size=11.5))
    if meta:
        out.append(mono(x + w - 14, y + h / 2 + 4, meta, p, size=9.5,
                        anchor="end"))
    out.append(hairline(x, y + h, x + w, y + h, p.hair))
    return "".join(out)


def sidebar_head(p):
    return "".join([
        rect(60, 12, 28, 28, fill=p.surface, stroke=p.hair),
        glyph_projects(74, 26, col=p.accent),
        t(98, 25, "omp-web", fill=p.fg, size=13, weight=500),
        t(98, 39, "FEAT/NAV-REDESIGN", fill=p.faint, size=8.8, family=MONO,
          ls=0.55),
        glyph_chevron(332, 26, col=p.muted, sw=1.3),
        rect(60, 58, 276, 32, fill=p.well, stroke=p.hair),
        glyph_search(74, 74, col=p.muted),
        t(88, 78, "Projekte, Sessions, Dateien …", fill=p.faint, size=11.5),
        mono(324, 78, "⌘K", p, size=9, anchor="end"),
        hairline(48, 104, 348, 104, p.hair),
    ])


def sidebar(p, *, expanded=False):
    out = [sidebar_head(p)]
    y = 104
    out.append(sec(p, 48, y, 300, "bots", 0))
    if expanded:
        out.append(t(64, y + 44, "Kein Bot angelegt", fill=p.muted, size=11))
        out.append(t(334, y + 44, "+ Anlegen", fill=p.accent, size=10.5,
                     weight=500, anchor="end"))
        out.append(hairline(48, y + 56, 348, y + 56, p.hair))
        y += 56
    else:
        out.append(t(64, y + 46, "Noch kein Bot", fill=p.fg, size=12.5,
                     weight=500))
        out.append(t(64, y + 64, "Ein Bot bündelt Projekt, Modell", fill=p.muted,
                     size=11))
        out.append(t(64, y + 80, "und Kontext für Wiederholungen.", fill=p.muted,
                     size=11))
        out.append(t(64, y + 102, "+ Bot anlegen", fill=p.accent, size=11.5,
                     weight=500))
        out.append(hairline(48, y + 116, 348, y + 116, p.hair))
        y += 116

    out.append(sec(p, 48, y, 300, "projects", 12))
    ry = y + 24
    if expanded:
        out.append(project_row(p, 48, ry, 300, 36, "omp-web", 14,
                               current=True, expanded=True))
        ry += 36
        for label, meta in (("Navigation · Topleiste", "14:32"),
                            ("Entscheidungen A–F", "13:02"),
                            ("Status-Chip und Popover", "gestern"),
                            ("Branches-Panel", "gestern")):
            out.append(session_row(p, 48, ry, 300, 36, label, meta))
            ry += 36
        for name, count in (("openscale-site", 7), ("cancom-assistant", 3),
                            ("bkg-export", 2), ("site-generator", 9),
                            ("kitchen-os", 4), ("newsletter-bot", 12),
                            ("peer-review", 1)):
            out.append(project_row(p, 48, ry, 300, 36, name, count))
            ry += 36
    else:
        out.append(project_row(p, 48, ry, 300, 36, "omp-web", 14,
                               current=True, expanded=True))
        ry += 36
        for label, meta, act in (("Navigation-Redesign: Topleiste", "14:32", True),
                                 ("Entscheidungen A–F", "13:02", False),
                                 ("Status-Chip und Popover", "gestern", False)):
            out.append(session_row(p, 48, ry, 300, 36, label, meta, active=act))
            ry += 36
        for name, count in (("openscale-site", 7), ("cancom-assistant", 3),
                            ("bkg-export", 2), ("site-generator", 9),
                            ("kitchen-os", 4)):
            out.append(project_row(p, 48, ry, 300, 36, name, count))
            ry += 36

    out.append(sec(p, 48, ry, 300, "explorer", 24))
    ry += 24
    if expanded:
        rows = [("components", True, True, None), ("app", True, False, None),
                ("lib", True, False, None), ("docs", True, False, None),
                ("README.md", False, False, "4.1k")]
    else:
        rows = [("components", True, True, None),
                ("AppShell.tsx", False, False, "1.5k"),
                ("AppRail.tsx", False, False, "212"),
                ("SessionSidebar.tsx", False, False, "1.1k"),
                ("app", True, False, None), ("lib", True, False, None)]
    for name, folder, open_, meta in rows:
        out.append(tree_row(p, 48, ry, 300, 32, name, folder=folder,
                            open_=open_, meta=meta))
        ry += 32

    out.append(f'<rect x="344" y="110" width="2" height="730" fill="{p.highlight}"/>')
    out.append(f'<rect x="344" y="190" width="2" height="300" fill="{p.hair_strong}"/>')
    out.append(rect(48, 844, 300, 56, fill=p.page, stroke="none"))
    out.append(hairline(48, 844, 348, 844, p.hair))
    out.append(live_dot(64, 878, p.accent))
    out.append(t(76, 882, "AGENT LÄUFT · 2 SESSIONS", fill=p.accent, size=9,
                 weight=500, family=MONO, ls=0.6))
    return "".join(out)


# -------------------------------------------------------------- transcript --
def transcript(p, mx, mw):
    out = []
    out.append(eyebrow_p(p, mx, 92, "user", 11))
    out.append(t(mx, 118, "Die Topleiste scrollt auf dem Handy. Rail und Sidebar "
                 "konkurrieren mit ihr um dieselbe Frage.", fill=p.fg, size=14))
    out.append(eyebrow_p(p, mx, 162, "agent", 11))
    out.append(t(mx, 188, "Ich trenne die drei Ebenen: Rail für globale Ziele, "
                 "Sidebar für den Arbeitsbereich,", fill=p.fg, size=13.5))
    out.append(t(mx, 208, "Header für Kontext, Aktionen und Status. Die fünf "
                 "Textknöpfe wandern in ein ⋯-Menü.", fill=p.fg, size=13.5))

    out.append(rect(mx, 232, 520, 30, fill=p.well, stroke=p.hair))
    out.append(mono(mx + 12, 251, "PROZESSDETAILS · 4 SCHRITTE · 1 TOOL CALL", p,
                    size=9.5, fill=p.muted))
    out.append(glyph_chevron(mx + 502, 247, col=p.faint, direction="right"))

    ay, ah = 282, 126
    out.append(rect(mx, ay, mw, ah, fill=p.surface, stroke=p.hair))
    out.append(rect(mx, ay, mw, 30, fill=p.highlight, stroke="none"))
    out.append(hairline(mx, ay + 30, mx + mw, ay + 30, p.hair))
    out.append(mono(mx + 14, ay + 19, "// ANTWORT //", p, size=10, fill=p.label,
                    ls=0.8))
    bullets = ("Rail: 48 px, Icons mit Tooltip, aktiver Zustand als Akzent-Kante.",
               "Header: zwei Aktionen inline, Rest im ⋯-Menü, Status-Chip rechts.",
               "Sidebar: ein Scroll, sticky Sektionen, eine Suche über alles.")
    for i, line in enumerate(bullets):
        by = ay + 54 + i * 26
        out.append(rect(mx + 18, by - 9, 2, 11, fill=p.accent, stroke="none"))
        out.append(t(mx + 30, by, line, fill=p.fg, size=13))

    out.append(eyebrow_p(p, mx, 452, "user", 11))
    out.append(t(mx, 478, "Welche Entscheidungen brauchst du von mir?", fill=p.fg,
                 size=14))
    out.append(eyebrow_p(p, mx, 522, "agent", 11))
    out.append(t(mx, 548, "Zwei: A (Handy-Navigation) und F (Portrait). Am "
                 "Desktop ist die Empfehlung gesetzt.", fill=p.fg, size=13.5))
    out.append(t(mx, 568, "Der eingeklappte Zustand bleibt über den Toggle "
                 "erreichbar.", fill=p.fg, size=13.5))

    out.append(rect(mx, 596, 560, 34, fill=p.well, stroke=p.hair))
    out.append(glyph_files(mx + 18, 613, col=p.muted))
    out.append(t(mx + 34, 617, "components/AppShell.tsx", fill=p.fg, size=10.5,
                 family=MONO))
    out.append(mono(mx + 546, 617, "1.506 ZEILEN", p, size=9, anchor="end"))
    return "".join(out)


# ---------------------------------------------------------------- composer --
def send_button(p, x, y, w=88, h=34):
    c = 3
    path = (f"M {x+c} {y} H {x+w-c} V {y+c} H {x+w} V {y+h-c} H {x+w-c} "
            f"V {y+h} H {x+c} V {y+h-c} H {x} V {y+c} Z")
    out = [f'<path d="{path}" fill="{p.primary_fill}"/>',
           t(x + w / 2 - 10, y + h / 2 + 4.5, "Senden", fill=p.primary_ink,
             size=12.5, weight=500, anchor="middle"),
           t(x + w - 22, y + h / 2 + 4, "⏎", fill=p.primary_ink, size=11,
             family=MONO, anchor="middle")]
    return "".join(out)


def composer(p, x0, mx, mw):
    out = [hairline(x0, 728, W, 728, p.hair)]
    items = (("RECHERCHE", True), ("PLAN", False), ("VERIFY", False),
             ("REVIEW", False))
    widths = [text_w(lab, 9, MONO, 0.5) + 18 for lab, _ in items]
    x = mx + mw - sum(widths) - 6 * (len(items) - 1)
    for (lab, act), w in zip(items, widths):
        out.append(rect(x, 740, w, 20,
                        fill=p.accent_soft if act else p.surface,
                        stroke=p.accent_border if act else p.hair))
        out.append(t(x + w / 2, 754, lab, fill=p.accent if act else p.muted,
                     size=9, weight=500, family=MONO, anchor="middle", ls=0.5))
        x += w + 6

    iy = 772
    out.append(rect(mx, iy, mw, 56, fill=p.surface, stroke=p.hair_strong))
    out.append(ticks(p, mx, iy, mw, 56))
    out.append(t(mx + 16, iy + 34, "Nachricht …   /  Befehle · @ Dateien · "
                 "↑ Verlauf", fill=p.faint, size=13.5))
    out.append(send_button(p, mx + mw - 104, iy + 11))

    out.append(glyph_files(mx + 18, 866, col=p.muted))
    out.append(tag(p, mx + 36, 852, "AUTO", active=True))
    label = "SONNET 4.5 · HIGH"
    lw = text_w(label, 9, MONO, 0.5)
    out.append(live_dot(mx + mw - lw - 18, 862, p.accent))
    out.append(mono(mx + mw, 866, label, p, size=9, anchor="end"))
    return "".join(out)


# ---------------------------------------------------------------- projects --
PROJECTS = (
    ("omp-web", "~/workspace/omp-web", "AKTIV", 14, "feat/nav-redesign", "jetzt"),
    ("openscale-site", "~/workspace/openscale-site", "AKTIV", 7, "main", "11:02"),
    ("cancom-assistant", "~/workspace/cancom-assistant", "WARTEND", 3, "feat/rag", "gestern"),
    ("bkg-export", "~/workspace/bkg-export", "WARTEND", 2, "typst-export", "gestern"),
    ("site-generator", "~/workspace/site-generator", "AKTIV", 9, "main", "2 T."),
    ("kitchen-os", "~/workspace/kitchen-os", "ARCHIVIERT", 4, "release/1.2", "5 T."),
    ("newsletter-bot", "~/workspace/newsletter-bot", "WARTEND", 12, "main", "6 T."),
    ("peer-review", "~/workspace/peer-review", "ARCHIVIERT", 1, "review/q4", "9 T."),
    ("k3s-dash", "~/workspace/k3s-dash", "AKTIV", 5, "main", "12 T."),
    ("obsidian-export", "~/workspace/obsidian-export", "WARTEND", 6, "typst", "14 T."),
    ("mp-deck", "~/workspace/mp-deck", "ARCHIVIERT", 3, "release/2.0", "21 T."),
    ("api-gateway", "~/workspace/api-gateway", "WARTEND", 8, "feat/limits", "30 T."),
)


def status_tag(p, x, y, label):
    act = label == "AKTIV"
    w = text_w(label, 9, MONO, 0.5) + 18
    return "".join([
        rect(x, y, w, 20, fill=p.accent_soft if act else p.surface,
             stroke=p.accent_border if act else p.hair),
        t(x + w / 2, y + 13.5, label, fill=p.accent if act else p.muted,
          size=9, weight=500, family=MONO, anchor="middle", ls=0.5),
    ])


def projects_view(p):
    from svgkit import btn
    out = []
    x = 392
    for lab, count, act in (("ALLE", 12, True), ("AKTIV", 4, False),
                            ("WARTEND", 5, False), ("ARCHIVIERT", 3, False)):
        w = text_w(lab, 9.5, MONO, 0.5) + 26 + text_w(str(count), 9, MONO)
        out.append(rect(x, 62, w, 26, fill=p.accent_soft if act else p.surface,
                        stroke=p.accent_border if act else p.hair))
        out.append(t(x + 11, 79, lab, fill=p.accent if act else p.muted,
                     size=9.5, weight=500, family=MONO, ls=0.5))
        out.append(t(x + w - 10, 79, str(count),
                     fill=p.accent if act else p.faint, size=9, family=MONO,
                     anchor="end"))
        x += w + 8
    out.append(btn(W - 44 - 152, 60, 152, 30, "+ Neues Projekt", primary=True))

    heads = ((408, "PROJEKT", "start"), (700, "STATUS", "start"),
             (880, "SESSIONS", "start"), (980, "BRANCH", "start"),
             (1380, "ZULETZT", "end"))
    for hx, label, anchor in heads:
        out.append(t(hx, 142, label, fill=p.faint, size=9, weight=500,
                     family=MONO, anchor=anchor, ls=0.9))
    out.append(hairline(392, 152, 1396, 152, p.hair))

    y = 152
    for i, (name, path, status, count, branch, when) in enumerate(PROJECTS):
        if i == 0:
            out.append(rect(392, y, 1004, 56, fill=p.highlight, stroke="none"))
            out.append(rect(392, y, 3, 56, fill=p.accent, stroke="none"))
        out.append(t(408, y + 24, name, fill=p.fg, size=13.5,
                     weight=500 if i == 0 else 400))
        out.append(mono(408, y + 42, path, p, size=9.5))
        out.append(status_tag(p, 700, y + 18, status))
        out.append(mono(880, y + 31, str(count), p, size=11.5, fill=p.fg))
        out.append(mono(980, y + 31, branch, p, size=10, fill=p.muted))
        out.append(mono(1380, y + 31, when, p, size=9.5, anchor="end"))
        out.append(hairline(392, y + 56, 1396, y + 56, p.hair))
        y += 56

    out.append(hairline(392, 824, 1396, 824, p.hair))
    out.append(mono(392, 852, "4 AKTIV · 5 WARTEND · 3 ARCHIVIERT · 74 SESSIONS",
                    p, size=9))
    out.append(mono(1380, 852, "STAND 14:32", p, size=9, anchor="end"))
    return "".join(out)


# ---------------------------------------------------------------- overlays --
def popover_p(p, x, y, w, h, *, arrow_x=None):
    out = [rect(x, y, w, h, fill=p.surface, stroke=p.hair_strong),
           ticks(p, x, y, w, h)]
    if arrow_x:
        out.append(f'<path d="M {arrow_x-6} {y} L {arrow_x} {y-6} '
                   f'L {arrow_x+6} {y} Z" fill="{p.surface}" '
                   f'stroke="{p.hair_strong}"/>')
    return "".join(out)


def session_menu(p):
    x, y, w = 1000, 52, 272
    items = (
        ("Vollständiger Verlauf", glyph_clock, "⌘Y"),
        ("Titel generieren", glyph_spark, None),
        ("Branches", glyph_branch, None),
        ("Terminal", glyph_terminal, "⌘J"),
        ("System-Prompt", glyph_files, None),
        ("Session archivieren", glyph_archive, None),
    )
    h = len(items) * 44 + 12
    out = [popover_p(p, x, y, w, h, arrow_x=1255)]
    for i, (label, fn, key) in enumerate(items):
        ry = y + 6 + i * 44
        if i:
            out.append(hairline(x + 14, ry, x + w - 14, ry,
                                p.hair_strong if i == 5 else p.hair))
        out.append(fn(x + 24, ry + 22, col=p.muted))
        out.append(t(x + 42, ry + 26.5, label, fill=p.fg, size=13))
        if key:
            out.append(mono(x + w - 14, ry + 25.5, key, p, size=9, anchor="end"))
    return "".join(out)


def stat_row(p, x, y, w, label, value, bar=None):
    out = [hairline(x, y, x + w, y, p.hair),
           t(x + 14, y + 27, label, fill=p.muted, size=9.5, weight=500,
             family=MONO, ls=0.6)]
    vw = text_w(value, 13, MONO)
    out.append(t(x + w - 14, y + 28, value, fill=p.fg, size=13, weight=500,
                 family=MONO, anchor="end", ls=0.2,
                 style='font-feature-settings:"tnum" 1, "lnum" 1'))
    if bar is not None:
        bw = 80
        bx = x + w - 14 - vw - 18 - bw
        out.append(rect(bx, y + 25, bw, 4,
                        fill=p.surface2, stroke="none"))
        out.append(rect(bx, y + 25, bw * bar / 100, 4, fill=p.accent,
                        stroke="none"))
    return "".join(out)


def status_overlay(p):
    x, y, w, h = 1104, 52, 320, 370
    out = [popover_p(p, x, y, w, h, arrow_x=1353),
           rect(x, y, w, 36, fill=p.highlight, stroke="none"),
           hairline(x, y + 36, x + w, y + 36, p.hair),
           mono(x + 14, y + 22, "// STATUS //", p, size=10, fill=p.label,
                ls=0.5),
           live_dot(x + w - 20, y + 18, p.accent),
           mono(x + w - 28, y + 22, "LIVE", p, size=9, anchor="end"),
           mono(x + 14, y + 54, "SYSTEM", p, size=9, ls=0.8)]
    for i, (label, value, bar) in enumerate((("CPU", "42 %", 42),
                                             ("RAM", "61 %", 61),
                                             ("GPU", "12 %", 12))):
        out.append(stat_row(p, x, y + 62 + i * 44, w, label, value, bar))
    out.append(mono(x + 14, y + 214, "SESSION", p, size=9, ls=0.8))
    for i, (label, value) in enumerate((("TOKENS", "12 480"),
                                        ("KOSTEN", "$0.42"),
                                        ("CONTEXT", "84 210 / 200 000"))):
        out.append(stat_row(p, x, y + 222 + i * 44, w, label, value))
    return "".join(out)


# ----------------------------------------------------------------- compose --
def compose(p, *, collapsed=False, projects=False, menu=False, status=False):
    x0 = RAIL if collapsed else SIDE_R
    out = [rect(0, 0, W, HGT, fill=p.page, stroke="none")]
    if not collapsed:
        out.append(rect(RAIL, 0, SIDE, HGT, fill=p.page, stroke="none"))
    out.append(rect(x0, 0, W - x0, HGT, fill=p.bg, stroke="none"))
    out.append(hairline(RAIL, 0, RAIL, HGT, p.hair))
    if collapsed:
        out.append(wafer_ellipse_unique(W - 4, 520, 180, 44, rot=90,
                                        opacity=p.wafer_op, blur=30,
                                        gid="wEdge"))
    else:
        out.append(hairline(SIDE_R, 0, SIDE_R, HGT, p.hair))
        out.append(wafer_ellipse_unique(SIDE_R, 520, 180, 40, rot=90,
                                        opacity=p.wafer_op, blur=30,
                                        gid="wSeam"))
    out.append(rect(0.5, 0.5, W - 1, HGT - 1, fill="none", stroke=p.hair))

    if projects:
        out.append(rail(p, "projects"))
        out.append(sidebar(p, expanded=True))
        out.append(header(p, x0, TITLES["projects"], CRUMBS["projects"],
                          ("search", "plus"), menu_open=menu,
                          status_open=status))
        out.append(projects_view(p))
    else:
        out.append(rail(p, "chat", tooltip=None if collapsed else "settings"))
        if not collapsed:
            out.append(sidebar(p))
            out.append(rail_tooltip(p, "settings"))
        out.append(header(p, x0, TITLES["chat"],
                          CRUMBS["chat"] if not collapsed else "OMP-WEB / CHAT",
                          ("history", "terminal"), menu_open=menu,
                          status_open=status))
        mx = 392 if not collapsed else 224
        mw = 1000 if not collapsed else 1040
        out.append(transcript(p, mx, mw))
        out.append(composer(p, x0, mx, mw))

    if menu:
        out.append(session_menu(p))
    if status:
        out.append(status_overlay(p))
    return out


def write_svg(name, parts):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" '
           f'height="{HGT}" viewBox="0 0 {W} {HGT}">\n'
           + "\n".join(parts) + "\n</svg>\n")
    path = f"../{name}.svg"
    with open(path, "w", encoding="utf-8") as f:
        f.write(svg)
    print(f"wrote {path} ({len(svg)} bytes)")
