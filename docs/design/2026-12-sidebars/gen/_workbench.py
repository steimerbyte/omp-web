#!/usr/bin/env python3
"""Shared composition for the 2026-12 left-sidebars redesign mocks.

One flat token bag per theme (values read 1:1 from app/globals.css), the
shared chat column (topbar, transcript, tool row, composer, one wafer), the
sidebar content (workspace head, search, bots, projects, sessions, explorer)
and the three direction shells A/B/C. Every direction script builds on this
module; svgkit.py stays the primitive / glyph library.
"""
from __future__ import annotations

import os
from svgkit import (
    esc, t, hairline, rect, MONO, SANS, DISPLAY, FG, WHITE, MINT,
    tw, fit, wrap, mark_cross, mark_ticks, stepped_path, stepped_plate,
    ic_plus, ic_more, ic_chevron, ic_projects, ic_calendar, ic_clock,
    ic_skills, ic_newsletter, ic_stats, ic_settings, ic_panel, ic_grid,
    ic_sun, ic_lang, ic_search, ic_folder, ic_file, ic_refresh, ic_branch,
    ic_archive, ic_bot, ic_send, ic_check,
)
from svgkit import text_w as _old_tw  # noqa: F401  (kept for parity with nav kit)


# ------------------------------------------------------------------ tokens --
class Pal:
    """One flat token bag; every draw helper takes it explicitly."""

    def __init__(self, **kw):
        self.__dict__.update(kw)


DARK = Pal(
    theme="dark",
    bg="#08090b", panel="#121212", hover="#1a1a1a", selected="#222222",
    border="#252525", border_strong="#383838",
    text="#ededed", muted="#8a8a8a", dim="#7a7a7a",
    accent="#34e3a0", accent_fg="#04140d", accent_hover="#25c98a",
    user_bg="#0c0c0c", assistant_bg="#08090b", tool_bg="#0c0c0c",
    subtle_op=0.04, accent_soft_op=0.10, accent_border_op=0.28,
    success="#34e3a0", danger="#ff6b6b", warning="#f5b14b",
    git_mod="#f5b14b", git_add="#34e3a0", git_del="#ff6b6b",
    git_ren="#8a8a8a", violet="#b3b8ed",
    mark="#ffffff", mark_op=0.5,
    primary_fill="#ededed", primary_ink="#08090b",
    wafer_op=0.15, backdrop_op=0.42,
)

LIGHT = Pal(
    theme="light",
    bg="#dcddea", panel="#cfd2e4", hover="#c2c6dd", selected="#b5bad5",
    border="#a4aac9", border_strong="#8b91b5",
    text="#292b45", muted="#414765", dim="#505675",
    accent="#5058b1", accent_fg="#f0eff7", accent_hover="#373b91",
    user_bg="#d5d7e7", assistant_bg="#dcddea", tool_bg="#cfd2e4",
    subtle_op=0.05, accent_soft_op=0.10, accent_border_op=0.30,
    success="#4b6056", danger="#a53c59", warning="#685b1b",
    git_mod="#685b1b", git_add="#4b6056", git_del="#9e3653",
    git_ren="#414765", violet="#555e88",
    mark="#6f6862", mark_op=1.0,
    primary_fill="#5058b1", primary_ink="#f0eff7",
    wafer_op=0.10, backdrop_op=0.42,
)


def palette(theme: str) -> Pal:
    return LIGHT if theme == "light" else DARK


# ---------------------------------------------------------------- data ------
BOTS = [
    dict(name="Ada", role="Recherche-Assistentin", chats=12, when="vor 5 Min",
         expanded=True,
         items=["Sidebar-Layout entwerfen", "OpenScale-Instrumente prüfen"]),
    dict(name="Max", role="Code-Review & Refactor", chats=4, when="vor 2 Std",
         expanded=False, items=[]),
    dict(name="Luna", role="Kalender & Planung", chats=1, when="gestern",
         expanded=False, items=[]),
]

PROJECTS = [
    dict(name="omp-web", count=23, expanded=True, active=True,
         running=True,
         sessions=[
             dict(title="Sidebar-Redesign: Leitstand", time="14:32", active=True),
             dict(title="Rail-Tooltips & Fokus", time="12:05", depth=1, fork=True),
             dict(title="OpenScale Crosshairs prüfen", time="11:48", running=True),
             dict(title="Mobile Drawer 340px", time="gestern", unread=True),
             dict(title="A11y: Fokusrückgabe", time="12. Dez"),
         ],
         more="⋯ mehr (18)"),
    dict(name="starsearch", count=8, expanded=True,
         sessions=[
             dict(title="Suche: Ranking-Tuning", time="13:10"),
             dict(title="Bot-Panel kompakt", time="gestern"),
         ]),
    dict(name="worktree-agent-7f3a9c2e-sidebar-overlay-portrait", count=3,
         expanded=True,
         sessions=[dict(title="Overlay-Test 1080×1920", time="10:02")]),
    dict(name="kundenprojekt-steimercloud-landingpage-2027-redesign",
         count=1, expanded=True,
         sessions=[dict(title="Copy Review", time="12. Dez")]),
    dict(name="infra", count=5, expanded=False, sessions=[]),
    dict(name="notes", count=0, expanded=False, sessions=[]),
]

EXPLORER = [
    dict(name="components", kind="dir", open_=True, indent=0),
    dict(name="SessionSidebar.tsx", kind="file", mark="M", indent=1),
    dict(name="AppRail.tsx", kind="file", mark="M", indent=1),
    dict(name="BotsSection.tsx", kind="file", mark="M", indent=1),
    dict(name="SidebarWorkspace.tsx", kind="file", mark="A", indent=1),
    dict(name="lib", kind="dir", open_=True, indent=0),
    dict(name="panel-layout.ts", kind="file", mark="M", indent=1),
    dict(name="app", kind="dir", open_=False, indent=0),
    dict(name="docs/design/2026-12-sidebars", kind="dir", open_=False, indent=0),
    dict(name="tests", kind="dir", open_=False, indent=0),
    dict(name="public", kind="dir", open_=False, indent=0),
    dict(name="hooks", kind="dir", open_=True, indent=0),
    dict(name="use-sidebar-state.ts", kind="file", indent=1),
    dict(name="use-auto-scroll.ts", kind="file", indent=1),
    dict(name="use-shortcuts.ts", kind="file", indent=1),
    dict(name="use-focus-trap.ts", kind="file", indent=1),
    dict(name="styles", kind="dir", open_=True, indent=0),
    dict(name="sidebar.css", kind="file", indent=1),
    dict(name="tokens.css", kind="file", indent=1),
]

TITLE = "Sidebar-Redesign: Leitstand"
SUBLINE = "~/workspace/omp-web · main"
STATUS_TEXT = "42 % · 18k"
USER_TEXT = ("Bitte die beiden linken Seitenleisten neu ordnen: Rail, Sidebar "
             "und Explorer sollen klarer getrennt sein und auf 1024 px mehr "
             "Fläche für den Chat lassen.")
AGENT_TEXT_1 = ("Ich trenne die drei Ebenen klarer: Die Rail trägt die globalen "
                "Ziele, die Sidebar den Arbeitsbereich mit Bots, Projekten und "
                "Sitzungen, der Explorer bekommt eine eigene Zone.")
AGENT_TEXT_2 = ("Die Abstände liegen auf einem 4-px-Raster; aktive Zeilen "
                "markiert nur die Akzentkante. Auf 1024 px bleibt so mehr "
                "Fläche für den Chat, und der Explorer klappt bei Bedarf auf.")
TOOL_CMD = "read components/AppRail.tsx"


# ---------------------------------------------------------------- helpers ---
def box(x, y, w, h, *, fill="none", stroke="none", sw=1, fo=None, so=None):
    a = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}"'
    if fo is not None:
        a += f' fill-opacity="{fo}"'
    if stroke != "none":
        a += f' stroke="{stroke}" stroke-width="{sw}"'
        if so is not None:
            a += f' stroke-opacity="{so}"'
    return a + "/>"


def subtle_box(p, x, y, w, h, stroke="none", so=None):
    return box(x, y, w, h, fill=p.text, fo=p.subtle_op, stroke=stroke, so=so)


def accent_box(p, x, y, w, h, stroke=True):
    return box(x, y, w, h, fill=p.accent, fo=p.accent_soft_op,
               stroke=p.accent if stroke else "none",
               so=p.accent_border_op if stroke else None)


def txt(x, y, s, *, size=13, fill="#ededed", weight=400, family=SANS,
        anchor="start", ls=0.0, max_w=None, opacity=1.0, style=""):
    if max_w is not None:
        s = fit(s, max_w, size, family, ls)
    return t(x, y, s, fill=fill, size=size, weight=weight, family=family,
             anchor=anchor, ls=ls, opacity=opacity, style=style)


def mono(x, y, s, p, *, size=9.5, fill=None, weight=500, anchor="start",
         ls=0.35, max_w=None):
    if max_w is not None:
        s = fit(s, max_w, size, MONO, ls)
    return t(x, y, s, fill=fill or p.dim, size=size, weight=weight,
             family=MONO, anchor=anchor, ls=ls,
             style='font-feature-settings:"tnum" 1, "lnum" 1')


def eyebrow(p, x, y, label, *, size=10, fill=None, slash_fill=None):
    """`// LABEL //` with the outer slashes a step dimmer than the word."""
    lab = label.upper()
    out = [txt(x, y, "//", size=size, fill=slash_fill or p.dim, weight=400,
               family=MONO, ls=0.2)]
    x2 = x + tw("// ", size, MONO)
    out.append(txt(x2, y, lab, size=size, fill=fill or p.muted, weight=500,
                   family=MONO, ls=0.48))
    x3 = x2 + tw(lab, size, MONO, 0.48) + 4
    out.append(txt(x3, y, "//", size=size, fill=slash_fill or p.dim,
                   weight=400, family=MONO, ls=0.2))
    return "".join(out)


def marks_crosshair(p, cx, cy):
    return mark_cross(cx, cy, p.mark, p.mark_op)


def ticks(p, x, y, w, h, arm=4):
    return mark_ticks(x, y, w, h, p.mark, p.mark_op, arm=arm)


def clip_defs(cid, x, y, w, h):
    return (f'<defs><clipPath id="{esc(cid)}"><rect x="{x}" y="{y}" '
            f'width="{w}" height="{h}"/></clipPath></defs>')


def clipped(cid, inner):
    return f'<g clip-path="url(#{esc(cid)})">{inner}</g>'


def wafer_band(p, x, y, w, h, gid):
    """One low-opacity iridescent band clipped to the chat column."""
    stops = "".join(
        f'<stop offset="{i / 5:.2f}" stop-color="{c}"/>'
        for i, c in enumerate(["#2b4bd8", "#3d9a92", "#b9d48a", "#e7c35a",
                               "#c7783f", "#a33a3a"])
    )
    cx = x + w * 0.70
    cy = y + h * 0.56
    return (
        f'<defs>'
        f'<clipPath id="{esc(gid)}clip"><rect x="{x}" y="{y}" width="{w}" '
        f'height="{h}"/></clipPath>'
        f'<linearGradient id="{esc(gid)}" x1="0%" y1="0%" x2="100%" y2="100%">'
        f'{stops}</linearGradient>'
        f'<filter id="{esc(gid)}b" x="-60%" y="-60%" width="220%" '
        f'height="220%"><feGaussianBlur stdDeviation="48"/></filter>'
        f'</defs>'
        f'<g clip-path="url(#{esc(gid)}clip)" opacity="{p.wafer_op}">'
        f'<ellipse cx="{cx}" cy="{cy}" rx="52" ry="270" '
        f'transform="rotate(90 {cx} {cy})" fill="url(#{esc(gid)})" '
        f'filter="url(#{esc(gid)}b)"/>'
        f'</g>'
    )


def backdrop(p, x, y, w, h):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#000000" opacity="{p.backdrop_op}"/>'


# --------------------------------------------------------------- topbar -----
def ic_panel20(cx, cy, col, sw=1.4):
    """20-px panel glyph used for 44-px mobile targets."""
    return (box(cx - 10, cy - 8, 20, 16, fill="none", stroke=col, sw=sw)
            + hairline(cx - 3.5, cy - 8, cx - 3.5, cy + 8, col, sw)
            + ic_chevron(cx - 6.2, cy, col=col, sw=1.2, direction="left",
                         half=2.8))


def menu_dots(cx, cy, col, spread=6.5, r=1.5):
    return "".join(
        f'<circle cx="{cx + d}" cy="{cy}" r="{r}" fill="{col}"/>'
        for d in (-spread, 0, spread))


def topbar(p, x, y, w, *, h=48, mobile=False):
    out = [box(x, y, w, h, fill=p.bg),
           hairline(x, y + h, x + w, y + h, p.border)]
    if mobile:
        # left triggers: 44x44 hit areas spanning the full 44-px topbar
        out.append(box(x, y, 44, 44, fill=p.panel, stroke=p.border))
        out.append(ic_grid(x + 22, y + 22, col=p.muted, sw=1.35, cell=5, gap=2.5))
        out.append(box(x + 44, y, 44, 44, fill=p.accent,
                       fo=p.accent_soft_op, stroke=p.accent,
                       so=p.accent_border_op))
        out.append(box(x + 44, y, 3, 44, fill=p.accent))
        # 20-px panel glyph, active accent
        out.append(ic_panel20(x + 66, y + 22, p.accent))
        # right: chip + three icon buttons
        chip_txt = STATUS_TEXT
        cw = tw(chip_txt, 8, MONO, 0.35) + 12
        ch = 20
        cy = y + 22
        chip_x = x + w - 8 - cw
        out.append(box(chip_x, cy - ch / 2, cw, ch, fill=p.accent,
                       fo=p.accent_soft_op, stroke=p.accent,
                       so=p.accent_border_op))
        out.append(mono(chip_x + cw / 2, cy + 3, chip_txt, p, size=8,
                        fill=p.accent, anchor="middle", ls=0.35))
        bw = 22
        bx3 = chip_x - 4 - bw
        bx2 = bx3 - 2 - bw
        bx1 = bx2 - 2 - bw
        for bx, fn in ((bx1, ic_sun), (bx2, ic_lang), (bx3, ic_more)):
            out.append(box(bx, y + 11, bw, bw, fill="none", stroke=p.border))
            if fn is ic_more:
                out.append(ic_more(bx + bw / 2, cy, col=p.muted))
            else:
                out.append(fn(bx + bw / 2, cy, col=p.muted))
        tx = x + 100
        max_w = bx1 - 10 - tx
        out.append(txt(tx, y + 19, TITLE, size=12, fill=p.text, weight=500,
                       max_w=max_w))
        out.append(mono(tx, y + 33.5, SUBLINE, p, size=8, fill=p.dim,
                        weight=400, ls=0.25, max_w=max_w))
        return "".join(out)

    cy = y + h / 2
    out.append(txt(x + 20, y + 21, TITLE, size=14, fill=p.text, weight=500,
                   max_w=None))
    out.append(mono(x + 20, y + 37, SUBLINE, p, size=9.5, fill=p.dim,
                    weight=400, ls=0.4))
    chip_txt = STATUS_TEXT
    cw = tw(chip_txt, 9.5, MONO, 0.5) + 20
    ch = 22
    chip_x = x + w - 16 - cw
    out.append(box(chip_x, cy - ch / 2, cw, ch, fill=p.accent,
                   fo=p.accent_soft_op, stroke=p.accent,
                   so=p.accent_border_op))
    out.append(mono(chip_x + cw / 2, cy + 3.3, chip_txt, p, size=9.5,
                    fill=p.accent, anchor="middle", ls=0.5))
    bw = 28
    bx3 = chip_x - 8 - bw
    bx2 = bx3 - 6 - bw
    bx1 = bx2 - 6 - bw
    for bx, fn in ((bx1, ic_sun), (bx2, ic_lang), (bx3, ic_more)):
        out.append(box(bx, cy - bw / 2, bw, bw, fill="none", stroke=p.border))
        if fn is ic_more:
            out.append(ic_more(bx + bw / 2, cy, col=p.muted))
        else:
            out.append(fn(bx + bw / 2, cy, col=p.muted))
    return "".join(out)


# ---------------------------------------------------------------- chat ------
def _para(x, y, text, cw, size=13.5, lh=21, fill=None, p=None):
    lines = wrap(text, cw, size, SANS)
    out = []
    for i, line in enumerate(lines):
        out.append(txt(x, y + i * lh, line, size=size, fill=fill or p.text))
    return "".join(out), len(lines) * lh


def transcript(p, mx, cw, top, bottom, *, mobile=False):
    out = []
    size_u = 13 if mobile else 13.5
    cy = top + (18 if mobile else 26)
    # user
    out.append(eyebrow(p, mx, cy, "user", size=10))
    cy += 12
    lines = wrap(USER_TEXT, cw - 28, size_u, SANS)
    lh = 20
    bh = len(lines) * lh + 24
    out.append(box(mx, cy, cw, bh, fill=p.user_bg, stroke=p.border))
    for i, line in enumerate(lines):
        out.append(txt(mx + 14, cy + 26 + i * lh, line, size=size_u,
                       fill=p.text))
    cy += bh + (18 if mobile else 22)
    # assistant 1
    out.append(eyebrow(p, mx, cy, "agent", size=10))
    cy += 16
    body, h = _para(mx, cy + 10, AGENT_TEXT_1, cw, size=size_u, lh=21, p=p)
    out.append(body)
    cy += h + 6
    # tool row
    cy += 12
    th = 32
    out.append(box(mx, cy, cw, th, fill=p.tool_bg, stroke=p.border))
    out.append(ic_file(mx + 15, cy + 16, col=p.muted, sw=1.25))
    out.append(txt(mx + 29, cy + 20, TOOL_CMD, size=11, fill=p.text,
                   family=MONO, ls=0.2, max_w=cw - 70))
    ok_x = mx + cw - 12
    out.append(ic_check(ok_x - tw("OK", 9.5, MONO, 0.5) - 10, cy + 16,
                        col=p.success, sw=1.4))
    out.append(mono(ok_x, cy + 19.5, "OK", p, size=9.5, fill=p.success,
                    weight=500, anchor="end", ls=0.5))
    cy += th
    # assistant 2
    cy += 18
    body, h = _para(mx, cy + 8, AGENT_TEXT_2, cw, size=size_u, lh=21, p=p)
    out.append(body)
    return out


def composer(p, mx, cw, bottom, *, mobile=False):
    out = []
    h = 72 if mobile else 76
    bw, bh = 78, 28
    y = bottom - (12 if mobile else 20) - h
    out.append(box(mx, y, cw, h, fill=p.panel, stroke=p.border))
    out.append(ticks(p, mx, y, cw, h, arm=4))
    out.append(txt(mx + 16, y + 27, "Nachricht schreiben …", size=13,
                   fill=p.dim))
    # model chip
    label = "DeepSeek V4 · high"
    cwid = tw(label, 9.5, MONO, 0.4) + 30 + 12
    cxp = mx + 12
    cyp = y + h - 36
    out.append(box(cxp, cyp, cwid, 24, fill="none", stroke=p.border))
    out.append(mono(cxp + 10, cyp + 15.5, label, p, size=9.5, fill=p.muted))
    out.append(ic_chevron(cxp + cwid - 12, cyp + 12, col=p.dim, sw=1.2,
                          direction="down", half=3.2))
    # send stepped plate
    sx = mx + cw - 12 - bw
    sy = y + h - 28 - 10
    out.append(stepped_plate(sx, sy, bw, bh, p.primary_fill,
                             label="Senden", ink=p.primary_ink))
    return out


def chat_column(p, x, y, w, h, *, prefix, mobile=False, topbar_h=None):
    th = topbar_h if topbar_h is not None else (44 if mobile else 48)
    out = [box(x, y, w, h, fill=p.bg),
           wafer_band(p, x, y, w, h, gid=f"{prefix}wafer")]
    if mobile:
        cw = w - 32
    else:
        cw = min(760, w - 64)
    mx = x + (w - cw) / 2
    out += transcript(p, mx, cw, y + th, y + h, mobile=mobile)
    out += composer(p, mx, cw, y + h, mobile=mobile)
    out.append(topbar(p, x, y, w, h=th, mobile=mobile))
    return out


# ---------------------------------------------------------- sidebar pieces --
def workspace_head(p, x, y, w, *, compact=False, mobile=False, prefix="",
                   close=0):
    """Workspace header. `close` > 0 adds the overlay/drawer × button right
    of the + (28 px portrait overlay, 44 px mobile), with aria-label."""
    h = 48 if compact else 56
    out = [subtle_box(p, x, y, w, h),
           hairline(x, y + h, x + w, y + h, p.border)]
    cy = y + h / 2
    out.append(ic_folder(x + 16, cy, col=p.muted, sw=1.4))
    name_size = 15 if compact else 17
    name_y = y + (20 if compact else 23)
    out.append(txt(x + 36, name_y, "omp-web", size=name_size, fill=p.text,
                   weight=300, family=DISPLAY))
    nw = tw("omp-web", name_size, DISPLAY)
    out.append(ic_chevron(x + 36 + nw + 9, name_y - 5, col=p.dim, sw=1.2,
                          direction="down", half=3.4))
    sub_y = y + (35 if compact else 42)
    out.append(mono(x + 36, sub_y, "~/workspace/omp-web", p,
                    size=8.5 if compact else 9, fill=p.dim, weight=400,
                    ls=0.35))
    # right: branch chip + plus + optional close (overlay/drawer only)
    gap = 6
    ops_right = x + w - (8 if close >= 44 else 12)
    plus_x = ops_right - (close + gap if close else 0) - 24
    bw = tw("main", 9, MONO, 0.3) + 34
    bcx = plus_x - gap - bw
    out.append(box(bcx, cy - 11, bw, 22, fill="none", stroke=p.border))
    out.append(ic_branch(bcx + 14, cy, col=p.muted, sw=1.15))
    out.append(mono(bcx + bw - 8, cy + 3.2, "main", p, size=9, fill=p.muted,
                    weight=400, anchor="end", ls=0.3))
    out.append(ticks(p, plus_x, cy - 12, 24, 24, arm=3))
    out.append(ic_plus(plus_x + 12, cy, col=p.muted, sw=1.4, half=5))
    if close:
        cw = close
        cx0 = ops_right - cw
        cy0 = cy - cw / 2
        out.append('<g role="button" aria-label="Seitenleiste schließen">')
        out.append(box(cx0, cy0, cw, cw, fill="none", stroke=p.border_strong))
        out.append(ticks(p, cx0, cy0, cw, cw, arm=4 if cw >= 44 else 3))
        gx, gy = cx0 + cw / 2, cy
        r = 6.2 if cw >= 44 else 5.0
        out.append(hairline(gx - r, gy - r, gx + r, gy + r, p.muted, 1.45))
        out.append(hairline(gx + r, gy - r, gx - r, gy + r, p.muted, 1.45))
        out.append('</g>')
    return "".join(out)


def search_field(p, x, y, w, h=36, *, mode="input"):
    if mode == "button":
        out = ['<g role="button" aria-label="Suchen">']
    else:
        out = ['<g role="searchbox" '
               'aria-label="Sitzungen, Projekte, Bots suchen …">']
    out += [box(x, y, w, h, fill=p.user_bg, stroke=p.border),
            ticks(p, x, y, w, h, arm=4)]
    out.append(ic_search(x + 17, y + h / 2, col=p.muted, sw=1.35, r=5.2))
    if mode == "button":
        out.append(txt(x + 30, y + h / 2 + 4.5, "Suchen", size=12.5,
                       fill=p.muted))
        out.append(mono(x + w - 12, y + h / 2 + 3.5, "⌘K", p, size=9,
                        fill=p.dim, anchor="end"))
    else:
        key_w = tw("⌘K", 9, MONO, 0.3)
        avail = w - 30 - 10 - key_w - 8
        placeholder = "Sitzungen, Projekte, Bots …"
        out.append(txt(x + 30, y + h / 2 + 4.0, placeholder, size=10.5,
                       fill=p.dim, max_w=avail))
        out.append(mono(x + w - 10, y + h / 2 + 3.5, "⌘K", p, size=9,
                        fill=p.dim, anchor="end"))
    out.append('</g>')
    return "".join(out)


def action_button(p, cx, cy, kind="plus", size=24, arm=3):
    x = cx - size / 2
    y = cy - size / 2
    out = [ticks(p, x, y, size, size, arm=arm)]
    if kind == "plus":
        out.append(ic_plus(cx, cy, col=p.muted, sw=1.35, half=4.5))
    elif kind == "refresh":
        out.append(ic_refresh(cx, cy, col=p.muted, sw=1.25))
    elif kind == "more":
        out.append(ic_more(cx, cy, col=p.muted))
    elif kind == "chevron_down":
        out.append(ic_chevron(cx, cy, col=p.muted, sw=1.3, direction="down", half=3.4))
    return "".join(out)


def section_strip(p, x, y, w, label, *, count=None, actions=(), h=32):
    out = [subtle_box(p, x, y, w, h),
           hairline(x, y, x + w, y, p.border),
           hairline(x, y + h, x + w, y + h, p.border)]
    out.append(eyebrow(p, x + 12, y + 20, label, size=10))
    ax = x + w - 10
    for kind in reversed(actions):
        cx = ax - 12
        out.append(action_button(p, cx, y + h / 2, kind, size=24, arm=3))
        ax -= 24
    if count is not None:
        out.append(mono(ax - 6, y + 20, str(count), p, size=10, fill=p.dim,
                        weight=500, anchor="end", ls=0.3))
    return "".join(out)


def bot_row(p, x, y, w, h, bot, *, mobile=False):
    """Avatar, Name/Zweck, Meta, ⋯-Menü (24×24 / 44×44 mobil), Chevron."""
    out = []
    cy = y + h / 2
    text_x = x + 40
    out.append(ic_bot(x + 22, cy, col=p.muted, sw=1.25))
    right_w = max(tw(f"{bot['chats']} Chats", 9, MONO, 0.3),
                  tw(bot["when"], 9, MONO, 0.3))
    if mobile:
        menu_cx = x + w - 50
        chev_cx = x + w - 18
        meta_x = x + w - 80
    else:
        menu_cx = x + w - 36
        chev_cx = x + w - 16
        meta_x = x + w - 56
    max_w = meta_x - right_w - 10 - text_x
    out.append(txt(text_x, y + 18, bot["name"], size=12.5, fill=p.text,
                   weight=500, max_w=max_w))
    out.append(txt(text_x, y + 33.5, bot["role"], size=10.5, fill=p.muted,
                   max_w=max_w))
    out.append(mono(meta_x, y + 18, f"{bot['chats']} Chats", p, size=9,
                    fill=p.dim, weight=400, anchor="end", ls=0.3))
    out.append(mono(meta_x, y + 33.5, bot["when"], p, size=9, fill=p.dim,
                    weight=400, anchor="end", ls=0.3))
    # ⋯ menu, always visible
    if mobile:
        out.append(ticks(p, menu_cx - 22, cy - 22, 44, 44, arm=4))
        out.append(menu_dots(menu_cx, cy, p.muted))
    else:
        out.append(action_button(p, menu_cx, cy, "more", size=24, arm=3))
    out.append(ic_chevron(chev_cx, cy, col=p.dim, sw=1.2,
                          direction="down" if bot["expanded"] else "right",
                          half=3.2))
    out.append(hairline(x, y + h, x + w, y + h, p.border))
    return "".join(out)


def bot_chats(p, x, y, w, items, *, row_h=26, mobile=False):
    out = []
    total = len(items) * row_h
    out.append(hairline(x + 22, y, x + 22, y + total, p.border))
    for i, title in enumerate(items):
        ry = y + i * row_h
        cy = ry + row_h / 2
        out.append(box(x + 30, cy - 1.5, 3, 3, fill=p.dim))
        out.append(txt(x + 40, cy + 4, title, size=11.5, fill=p.muted,
                       max_w=w - 40 - 12))
    return "".join(out)


def project_row(p, x, y, w, h, proj, *, mobile=False):
    out = []
    cy = y + h / 2
    hover = bool(proj.get("active"))
    if hover:
        # selected project rendered as hover/focus state: + (new session) + ...
        out.append(box(x, y, w, h, fill=p.hover))
    out.append(ic_chevron(x + 14, cy, col=p.dim, sw=1.2,
                          direction="down" if proj["expanded"] else "right",
                          half=3.2))
    out.append(ic_folder(x + 30, cy, col=p.text if hover else p.muted,
                         sw=1.3, open_=proj["expanded"]))
    count_str = str(proj["count"])
    if mobile:
        # touch: every project row exposes + and ⋯ as 44×44 targets
        plus_cx = x + w - 66
        more_cx = x + w - 22
        count_x = x + w - 96
    else:
        more_cx = x + w - 16
        plus_cx = x + w - 39 if hover else None
        count_x = x + w - 56 if hover else x + w - 36
    count_w = tw(count_str, 10, MONO, 0.3)
    badge_w = 10 if proj.get("running") else 0
    name_right = count_x - count_w - 8 - badge_w
    out.append(txt(x + 44, cy + 4.3, proj["name"], size=12.5,
                   fill=p.text if hover else p.muted,
                   weight=500 if hover else 400,
                   max_w=name_right - (x + 44)))
    if proj.get("running"):
        out.append(f'<circle cx="{count_x - count_w - 7}" cy="{cy}" r="2.6" fill="{p.success}"/>')
    out.append(mono(count_x, cy + 3.5, count_str, p, size=10, fill=p.dim,
                    anchor="end", ls=0.3))
    if mobile:
        out.append(ticks(p, plus_cx - 22, cy - 22, 44, 44, arm=4))
        out.append(ic_plus(plus_cx, cy, col=p.muted, sw=1.5, half=6))
        out.append(ticks(p, more_cx - 22, cy - 22, 44, 44, arm=4))
        out.append(menu_dots(more_cx, cy, p.muted))
    else:
        if hover:
            out.append(ic_plus(plus_cx, cy, col=p.text, sw=1.35, half=4.5))
        out.append(ic_more(more_cx, cy, col=p.muted if hover else p.dim))
    out.append(hairline(x, y + h, x + w, y + h, p.border))
    return "".join(out)


def session_row(p, x, y, w, h, s, *, mobile=False):
    out = []
    cy = y + h / 2
    active = s.get("active")
    depth = s.get("depth", 0)
    if active:
        out.append(box(x, y, 3, h, fill=p.accent))
        out.append(subtle_box(p, x + 3, y, w - 3, h))
    if depth > 0:
        gx = x + 12 + depth * 12 - 6
        out.append(hairline(gx, y, gx, y + h, p.border))
    title_x = x + 12 + depth * 12
    if s.get("fork"):
        out.append(ic_branch(title_x + 5, cy, col=p.dim, sw=1.15))
        title_x += 17
    # right cluster
    time_str = s["time"]
    time_w = tw(time_str, 10, MONO, 0.25)
    more = mobile or active
    if more:
        more_cx = x + w - 15
        out.append(ic_more(more_cx, cy, col=p.dim))
        time_x = x + w - 32
    else:
        time_x = x + w - 12
    time_start = time_x - time_w
    out.append(mono(time_x, cy + 3.5, time_str, p, size=10, fill=p.dim,
                    weight=400, anchor="end", ls=0.25))
    status_x = None
    if s.get("running"):
        status_x = time_start - 10
        out.append(f'<circle cx="{status_x}" cy="{cy}" r="5" fill="none" '
                   f'stroke="{p.success}" stroke-width="1" stroke-opacity="0.35"/>')
        out.append(f'<circle cx="{status_x}" cy="{cy}" r="2.4" fill="{p.success}"/>')
    elif s.get("unread"):
        status_x = time_start - 10
        out.append(f'<circle cx="{status_x}" cy="{cy}" r="3" fill="{p.accent}"/>')
    right_bound = (status_x - 7) if status_x is not None else (time_start - 8)
    out.append(txt(title_x, cy + 4.2, s["title"], size=12.5,
                   fill=p.text if active else p.muted,
                   weight=500 if active else 400,
                   max_w=right_bound - title_x))
    return "".join(out)


def more_row(p, x, y, w, h, label):
    out = [txt(x + 24, y + h / 2 + 3.8, label, size=10.5, fill=p.dim,
               family=MONO, ls=0.2)]
    return "".join(out)


def archived_row(p, x, y, w, h):
    cy = y + h / 2
    out = [hairline(x, y, x + w, y, p.border)]
    out.append(ic_chevron(x + 14, cy, col=p.dim, sw=1.2, direction="right", half=3.2))
    out.append(ic_archive(x + 30, cy, col=p.dim, sw=1.2))
    out.append(txt(x + 46, cy + 4, "Archiviert (3)", size=11.5, fill=p.muted))
    return "".join(out)


def scrollbar(p, x, y, h, *, frac=0.55, pos=0.0):
    th = max(28, h * frac)
    ty = y + (h - th) * pos
    return box(x, ty, 2, th, fill=p.border_strong)


def _flow_rows(p, x, y, w, bottom, *, mobile=False, include_archived=True,
               bot_h=44, proj_h=36, sess_h=32, chat_h=26, more_h=26,
               arch_h=30):
    """Bots + Projekte rows inside one scroll region; stops at clean row
    boundaries so nothing is cut mid-row."""
    out = []
    # --- BOTS strip
    if y + 32 > bottom:
        return "".join(out), y
    out.append(section_strip(p, x, y, w, "bots", count=len(BOTS),
                             actions=("plus",), h=32))
    y += 32
    for bot in BOTS:
        if y + bot_h > bottom:
            return "".join(out), y
        out.append(bot_row(p, x, y, w, bot_h, bot, mobile=mobile))
        y += bot_h
        if bot["expanded"] and bot["items"]:
            ch = chat_h * len(bot["items"])
            # chats can be clipped by the group clip; draw only if at least one fits
            out.append(bot_chats(p, x, y, w, bot["items"], row_h=chat_h, mobile=mobile))
            y += ch
    # --- PROJEKTE strip
    if y + 32 > bottom:
        return "".join(out), y
    out.append(section_strip(p, x, y, w, "projekte", count=len(PROJECTS),
                             actions=("refresh", "plus"), h=32))
    y += 32
    for proj in PROJECTS:
        if y + proj_h > bottom:
            if include_archived:
                pass
            return "".join(out), y
        out.append(project_row(p, x, y, w, proj_h, proj, mobile=mobile))
        y += proj_h
        if proj["expanded"]:
            for s in proj.get("sessions", []):
                if y + sess_h > bottom:
                    return "".join(out), y
                out.append(session_row(p, x, y, w, sess_h, s, mobile=mobile))
                y += sess_h
            if proj.get("more"):
                if y + more_h <= bottom:
                    out.append(more_row(p, x, y, w, more_h, proj["more"]))
                    y += more_h
    if include_archived:
        if y + arch_h <= bottom:
            out.append(archived_row(p, x, y, w, arch_h))
            y += arch_h
    return "".join(out), y


def _content_metrics(w):
    return dict(bot_h=44, proj_h=36, sess_h=32, chat_h=26, more_h=26, arch_h=30)


def explorer_strip(p, x, y, w, *, expanded=False, changed=5, h=32):
    out = [subtle_box(p, x, y, w, h),
           hairline(x, y, x + w, y, p.border),
           hairline(x, y + h, x + w, y + h, p.border)]
    out.append(ic_chevron(x + 14, y + h / 2, col=p.muted, sw=1.25,
                          direction="down" if expanded else "right", half=3.4))
    out.append(eyebrow(p, x + 28, y + 20, "explorer", size=10))
    label = f"{changed} GEÄNDERT"
    bw = tw(label, 8.5, MONO, 0.4) + 14
    if expanded:
        # collapse affordance at far right, Changed-Badge left of it
        out.append(ic_chevron(x + w - 15, y + h / 2, col=p.dim, sw=1.25,
                              direction="up", half=3.0))
        bx = x + w - 30 - bw
    else:
        bx = x + w - 10 - bw
    out.append(box(bx, y + h / 2 - 9, bw, 18, fill=p.text, fo=0.04,
                   stroke=p.border))
    out.append(mono(bx + bw / 2, y + h / 2 + 3.2, label, p, size=8.5,
                    fill=p.muted, weight=500, anchor="middle", ls=0.4))
    return "".join(out)


def explorer_tree(p, x, y, w, bottom, *, row_h=25, max_rows=None):
    out = []
    rows = EXPLORER[:max_rows] if max_rows else EXPLORER
    for i, row in enumerate(rows):
        if y + row_h > bottom:
            break
        cy = y + row_h / 2
        indent = row["indent"]
        if row["kind"] == "dir":
            out.append(ic_chevron(x + 14 + indent * 14, cy, col=p.dim, sw=1.2,
                                  direction="down" if row["open_"] else "right", half=3.0))
            out.append(ic_folder(x + 30 + indent * 14, cy, col=p.muted, sw=1.25,
                                 open_=row["open_"]))
            out.append(txt(x + 46 + indent * 14, cy + 4, row["name"], size=11.5,
                           fill=p.text if row["open_"] else p.muted,
                           weight=400, max_w=w - 46 - indent * 14 - 16))
        else:
            out.append(ic_file(x + 46, cy, col=p.muted, sw=1.2))
            name_x = x + 60
            out.append(txt(name_x, cy + 4, row["name"], size=11.5, fill=p.text,
                           max_w=x + w - 30 - name_x))
            mark = row.get("mark")
            if mark == "M":
                out.append(mono(x + w - 14, cy + 3.6, "M", p, size=9.5,
                                fill=p.git_mod, weight=500, anchor="end", ls=0.2))
            elif mark in ("A", "add"):
                out.append(mono(x + w - 14, cy + 3.6, "A", p, size=9.5,
                                fill=p.git_add, weight=500, anchor="end", ls=0.2))
        y += row_h
    return "".join(out)


# ---------------------------------------------------------- A sidebar ------
def sidebar_a(p, x, y, w, h, *, prefix, overlay=False, mobile=False,
              explorer_expanded=False, explorer_open=False, show_footer=True):
    """Direction A sidebar: workspace head, search, one scroll, explorer
    pane at the bottom (collapsed header by default, optional open state for
    the dedicated 1440×900 screen), optional status foot."""
    out = [box(x, y, w, h, fill=p.bg)]
    if mobile:
        top_pad = 8
        inner_y = y + top_pad
        wh = 56
        out.append(workspace_head(p, x, inner_y, w, mobile=True, close=44))
        search_y = inner_y + wh + 8
        out.append(search_field(p, x + 12, search_y, w - 24, 36))
        scroll_top = search_y + 36 + 8
        bottom_pad = 12
        content_bottom = y + h - bottom_pad
    else:
        out.append(workspace_head(p, x, y, w, close=28 if overlay else 0))
        search_y = y + 56 + 8
        out.append(search_field(p, x + 12, search_y, w - 24, 36))
        scroll_top = search_y + 36 + 8
        content_bottom = y + h
    # bottom stack: explorer pane above the status footer (also on mobile)
    footer_h = 28 if show_footer else 0
    footer_y = content_bottom - footer_h
    open_tree = explorer_expanded or explorer_open
    if explorer_open:
        # dedicated open state: tree ~38 % of sidebar height, own scroll
        exp_h = int(round(h * 0.38))
        exp_row_h = 24 if h <= 768 else (26 if h <= 1000 else 28)
        exp_max_rows = None
    elif explorer_expanded:
        exp_row_h = 22 if mobile else 26
        exp_max_rows = 5 if mobile else 9
        exp_h = 32 + exp_max_rows * exp_row_h + 2
    else:
        exp_h = 32
        exp_row_h = 26
        exp_max_rows = None
    exp_top = footer_y - exp_h
    scroll_bottom = exp_top
    # scroll content
    metrics = _content_metrics(w)
    if mobile:
        metrics = dict(bot_h=44, proj_h=44, sess_h=44, chat_h=28,
                       more_h=28, arch_h=34)
    cid = f"{prefix}scroll"
    out.append(clip_defs(cid, x, scroll_top, w, max(0, scroll_bottom - scroll_top)))
    inner, end_y = _flow_rows(p, x, scroll_top, w, scroll_bottom, mobile=mobile,
                              include_archived=True, **metrics)
    out.append(clipped(cid, inner))
    if end_y > scroll_bottom:
        out.append(scrollbar(p, x + w - 4, scroll_top + 6,
                             scroll_bottom - scroll_top - 12, frac=0.55))
    # explorer pane
    if open_tree:
        out.append(explorer_strip(p, x, exp_top, w, expanded=True, changed=5, h=32))
        tree_top = exp_top + 32
        tree_h = max(0, exp_h - 32)
        eid = f"{prefix}exp"
        out.append(clip_defs(eid, x, tree_top, w, tree_h))
        out.append(clipped(eid, explorer_tree(
            p, x, tree_top, w, tree_top + tree_h, row_h=exp_row_h,
            max_rows=exp_max_rows)))
        shown_rows = exp_max_rows or len(EXPLORER)
        total_h = shown_rows * exp_row_h
        if total_h > tree_h and tree_h > 24:
            out.append(scrollbar(p, x + w - 4, tree_top + 6, tree_h - 12,
                                 frac=max(0.25, tree_h / total_h)))
    else:
        out.append(explorer_strip(p, x, exp_top, w, expanded=False, changed=5, h=32))
    if footer_h:
        out.append(hairline(x, footer_y, x + w, footer_y, p.border))
        out.append(f'<circle cx="{x + 16}" cy="{footer_y + 14}" r="3" fill="{p.success}"/>')
        out.append(mono(x + 26, footer_y + 17.5, "AGENT LÄUFT · 1", p, size=9,
                        fill=p.success, weight=500, ls=0.6))
    return "".join(out)


# ---------------------------------------------------------- B sidebar ------
def toggle_tabs(p, x, y, w, *, active="chats", h=36, mobile=False, show_pi=False):
    out = [hairline(x, y + h, x + w, y + h, p.border)]
    cy = y + h / 2
    x_chat = x + 16
    out.append(txt(x_chat, cy + 4.4, "Chats", size=12.5,
                   fill=p.text if active == "chats" else p.muted,
                   weight=500 if active == "chats" else 400))
    cw_chat = tw("Chats", 12.5, SANS)
    if active == "chats":
        out.append(box(x + 12, y + h - 2, cw_chat + 8, 2, fill=p.accent))
    sep_x = x + 16 + cw_chat + 18
    out.append(hairline(sep_x, y + 11, sep_x, y + h - 11, p.border_strong))
    x_files = sep_x + 14
    out.append(txt(x_files, cy + 4.4, "Dateien", size=12.5,
                   fill=p.text if active == "files" else p.muted,
                   weight=500 if active == "files" else 400))
    cw_files = tw("Dateien", 12.5, SANS)
    if active == "files":
        out.append(box(x_files - 4, y + h - 2, cw_files + 8, 2, fill=p.accent))
    if show_pi:
        out.append(txt(x + w - 16, cy + 6, "π", size=20, fill=p.dim,
                       weight=300, family=DISPLAY, anchor="end"))
    return "".join(out)


def sidebar_b(p, x, y, w, h, *, prefix, overlay=False, mobile=False):
    out = [box(x, y, w, h, fill=p.bg)]
    if mobile:
        # top strip 44 px: π left + 44×44 collapse hit area right
        out.append(subtle_box(p, x, y, w, 44))
        out.append(hairline(x, y + 44, x + w, y + 44, p.border))
        out.append(txt(x + 16, y + 29, "π", size=22, fill=p.text,
                       weight=300, family=DISPLAY))
        cbx = x + w - 44
        out.append('<g role="button" aria-label="Seitenleiste einklappen">')
        out.append(ticks(p, cbx, y, 44, 44, arm=4))
        out.append(ic_panel20(cbx + 22, y + 22, p.muted))
        out.append('</g>')
        out.append(toggle_tabs(p, x, y + 44, w, active="chats", h=36,
                               mobile=True))
        wh_y = y + 80
        out.append(workspace_head(p, x, wh_y, w, compact=True, mobile=True))
        search_y = wh_y + 48 + 8
        out.append(search_field(p, x + 12, search_y, w - 24, 36))
        scroll_top = search_y + 36 + 8
        scroll_bottom = y + h - 12
    else:
        # header strip 48
        out.append(subtle_box(p, x, y, w, 48))
        out.append(hairline(x, y + 48, x + w, y + 48, p.border))
        out.append(txt(x + 16, y + 32, "π", size=25, fill=p.text,
                       weight=300, family=DISPLAY))
        # Ansichten button
        bx, by, bw, bh = x + 46, y + 10, 96, 28
        out.append(box(bx, by, bw, bh, fill=p.panel, stroke=p.border))
        out.append(ticks(p, bx, by, bw, bh, arm=4))
        out.append(ic_grid(bx + 17, by + bh / 2, col=p.muted, sw=1.25))
        out.append(txt(bx + 31, by + bh / 2 + 4.2, "Ansichten", size=11.5,
                       fill=p.text, weight=500))
        # collapse button
        cx = x + w - 12 - 28
        out.append('<g role="button" aria-label="Seitenleiste einklappen">')
        out.append(box(cx, y + 10, 28, 28, fill="none", stroke=p.border))
        out.append(ticks(p, cx, y + 10, 28, 28, arm=3))
        out.append(ic_panel(cx + 14, y + 24, col=p.muted, sw=1.3, open_=True))
        out.append('</g>')
        # tabs
        out.append(toggle_tabs(p, x, y + 48, w, active="chats", h=36))
        # compact workspace head
        wh_y = y + 84
        out.append(workspace_head(p, x, wh_y, w, compact=True))
        search_y = wh_y + 48 + 8
        out.append(search_field(p, x + 12, search_y, w - 24, 36))
        scroll_top = search_y + 36 + 8
        scroll_bottom = y + h - 10
    metrics = _content_metrics(w)
    if mobile:
        metrics = dict(bot_h=44, proj_h=44, sess_h=44, chat_h=28,
                       more_h=28, arch_h=34)
    cid = f"{prefix}scroll"
    out.append(clip_defs(cid, x, scroll_top, w, max(0, scroll_bottom - scroll_top)))
    inner, end_y = _flow_rows(p, x, scroll_top, w, scroll_bottom, mobile=mobile,
                              include_archived=True, **metrics)
    out.append(clipped(cid, inner))
    if end_y > scroll_bottom:
        out.append(scrollbar(p, x + w - 4, scroll_top + 6,
                             scroll_bottom - scroll_top - 12, frac=0.55))
    return "".join(out)


# ---------------------------------------------------------- C sidebar ------
def splitter(p, x, y, w):
    out = [box(x, y, w, 4, fill=p.panel),
           hairline(x, y, x + w, y, p.border),
           hairline(x, y + 4, x + w, y + 4, p.border)]
    cx = x + w / 2
    out.append(box(cx - 18, y + 1.5, 36, 1, fill=p.border_strong))
    out.append(box(cx - 25, y + 1.5, 3, 1, fill=p.border_strong))
    out.append(box(cx + 22, y + 1.5, 3, 1, fill=p.border_strong))
    return "".join(out)


def sidebar_c(p, x, y, w, h, *, prefix, overlay=False, mobile=False):
    out = [box(x, y, w, h, fill=p.bg)]
    if mobile:
        inner_y = y + 8
        out.append(toggle_tabs(p, x, inner_y, w, active="chats", h=36,
                               mobile=True, show_pi=True))
        wh_y = inner_y + 36
        out.append(workspace_head(p, x, wh_y, w, mobile=True, close=44))
        search_y = wh_y + 56 + 8
        out.append(search_field(p, x + 12, search_y, w - 24, 36, mode="button"))
        scroll_top = search_y + 36 + 8
        scroll_bottom = y + h - 12
        metrics = dict(bot_h=44, proj_h=44, sess_h=44, chat_h=28,
                       more_h=28, arch_h=34)
        cid = f"{prefix}scroll"
        out.append(clip_defs(cid, x, scroll_top, w, scroll_bottom - scroll_top))
        inner, end_y = _flow_rows(p, x, scroll_top, w, scroll_bottom,
                                  mobile=True, include_archived=True, **metrics)
        out.append(clipped(cid, inner))
        if end_y > scroll_bottom:
            out.append(scrollbar(p, x + w - 4, scroll_top + 6,
                                 scroll_bottom - scroll_top - 12, frac=0.55))
        return "".join(out)

    out.append(workspace_head(p, x, y, w, close=28 if overlay else 0))
    search_y = y + 56 + 8
    out.append(search_field(p, x + 12, search_y, w - 24, 36, mode="button"))
    content_top = search_y + 36 + 8
    explorer_h = int(round(h * 0.36))
    split_y = y + h - explorer_h - 4
    # sessions pane
    sid = f"{prefix}scroll"
    out.append(clip_defs(sid, x, content_top, w, max(0, split_y - content_top)))
    metrics = _content_metrics(w)
    inner, end_y = _flow_rows(p, x, content_top, w, split_y, mobile=False,
                              include_archived=True, **metrics)
    out.append(clipped(sid, inner))
    if end_y > split_y:
        out.append(scrollbar(p, x + w - 4, content_top + 6,
                             split_y - content_top - 12, frac=0.6))
    # splitter
    out.append(splitter(p, x, split_y, w))
    # explorer pane
    exp_y = split_y + 4
    exp_h = y + h - exp_y
    out.append(explorer_strip(p, x, exp_y, w, expanded=True, changed=5, h=32))
    row_h = 24 if h <= 768 else (26 if h <= 1000 else 28)
    eid = f"{prefix}exp"
    tree_top = exp_y + 32
    tree_h = max(0, exp_h - 32)
    out.append(clip_defs(eid, x, tree_top, w, tree_h))
    tree = explorer_tree(p, x, tree_top, w, tree_top + tree_h, row_h=row_h)
    out.append(clipped(eid, tree))
    total_h = len(EXPLORER) * row_h
    if total_h > tree_h and tree_h > 24:
        out.append(scrollbar(p, x + w - 4, tree_top + 6, tree_h - 12,
                             frac=max(0.25, tree_h / total_h)))
    return "".join(out)


# ---------------------------------------------------------------- rail ------
RAIL_A_ITEMS = [
    ("projekte", "Projekte", ic_projects, True),
    ("kalender", "Kalender", ic_calendar, False),
    ("geplant", "Geplant", ic_clock, False),
    ("skills", "Skills", ic_skills, False),
    ("newsletter", "Newsletter", ic_newsletter, False),
]
RAIL_C_BOTTOM = [
    ("statistik", "Statistik", ic_stats, False),
    ("optionen", "Optionen", ic_settings, False),
    ("sidebar", "Sidebar", ic_panel, False),
]


def rail_button(p, x, y, size, glyph_fn, *, active=False, label=None,
                label_size=9, glyph_col=None, active_glow=True):
    out = []
    if active:
        out.append(box(x - (6 if size == 44 else 4), y, 3, size, fill=p.accent))
        out.append(box(x - (6 if size == 44 else 4) + 3, y,
                       size + (3 if size == 44 else 1), size, fill=p.accent,
                       fo=p.accent_soft_op))
    out.append(ticks(p, x, y, size, size, arm=4))
    col = p.accent if active else (glyph_col or p.muted)
    cx = x + size / 2
    if label is None:
        out.append(glyph_fn(cx, y + size / 2, col=col, sw=1.4))
    else:
        out.append(glyph_fn(cx, y + size / 2 - 9, col=col, sw=1.4))
        out.append(mono(cx, y + size - 14, label, p, size=label_size,
                        fill=col, weight=500, anchor="middle", ls=0.35))
    return "".join(out)


def rail_a(p, x, y, w, h, *, collapsed=False, toggle_hover=False):
    out = [box(x, y, w, h, fill=p.panel),
           hairline(x + w - 1, y, x + w - 1, y + h, p.border)]
    cx = x + w / 2
    # wordmark
    out.append(txt(cx, y + 39, "π", size=28, fill=p.text, weight=300,
                   family=DISPLAY, anchor="middle"))
    # + Neuer Chat stepped plate 44x44
    plate = (x + (w - 44) / 2, y + 54, 44, 44)
    out.append(stepped_plate(*plate, fill=p.primary_fill,
                             glyph_fn=lambda gx, gy, col: ic_plus(gx, gy, col=col, sw=1.8, half=7),
                             ink=p.primary_ink))
    # Arbeit group
    y0 = y + 116
    for i, (key, label, fn, active) in enumerate(RAIL_A_ITEMS):
        by = y0 + i * 48
        out.append(rail_button(p, x + 6, by, 44, fn, active=active))
    # System group at bottom
    btn = 44
    gap = 4
    bottom_pad = 8
    sys_start = y + h - bottom_pad - 3 * btn - 2 * gap
    out.append(hairline(x + 8, sys_start - 12, x + w - 8, sys_start - 12, p.border))
    sys_items = [("statistik", ic_stats, False),
                 ("optionen", ic_settings, False),
                 ("sidebar", ic_panel, collapsed)]
    for i, (key, fn, is_toggle) in enumerate(sys_items):
        by = sys_start + i * (btn + gap)
        if is_toggle:
            if toggle_hover:
                out.append(box(x + 6, by, btn, btn, fill=p.accent,
                               fo=p.accent_soft_op, stroke=p.accent,
                               so=p.accent_border_op))
            out.append(rail_button(p, x + 6, by, btn,
                                   lambda gx, gy, col, sw=1.4: ic_panel(gx, gy, col=col,
                                                                       sw=sw, open_=not collapsed),
                                   active=False, glyph_col=p.accent if toggle_hover else p.muted))
        else:
            out.append(rail_button(p, x + 6, by, btn, fn))
    return "".join(out)


def rail_c(p, x, y, w, h):
    out = [box(x, y, w, h, fill=p.panel),
           hairline(x + w - 1, y, x + w - 1, y + h, p.border)]
    cx = x + w / 2
    out.append(txt(cx, y + 39, "π", size=28, fill=p.text, weight=300,
                   family=DISPLAY, anchor="middle"))
    # Stepped plate "Neu": 64x64
    plate = (x + 4, y + 52, 64, 64)
    out.append(stepped_plate(*plate, fill=p.primary_fill,
                             glyph_fn=lambda gx, gy, col: ic_plus(gx, gy, col=col, sw=1.8, half=7),
                             label="NEU", ink=p.primary_ink))
    # Arbeit group 64px targets with labels
    y0 = y + 132
    for i, (key, label, fn, active) in enumerate(RAIL_A_ITEMS):
        by = y0 + i * 68
        out.append(rail_button(p, x + 4, by, 64, fn, active=active,
                               label=label.upper(), label_size=9, glyph_col=p.muted))
    # System group bottom
    btn = 64
    gap = 4
    bottom_pad = 8
    sys_start = y + h - bottom_pad - 3 * btn - 2 * gap
    out.append(hairline(x + 10, sys_start - 14, x + w - 10, sys_start - 14, p.border))
    for i, (key, label, fn, active) in enumerate(RAIL_C_BOTTOM):
        by = sys_start + i * (btn + gap)
        out.append(rail_button(p, x + 4, by, btn, fn, active=active,
                               label=label.upper(), label_size=9, glyph_col=p.muted))
    return "".join(out)


# -------------------------------------------------------- whole screens -----
def layout_metrics(direction, W, H):
    """Column widths for the four viewports."""
    if W == 1440 and H == 900:
        return dict(mode="desktop", rail=56 if direction == "a" else (72 if direction == "c" else 0),
                    side=288 if direction == "a" else (296 if direction == "b" else 320),
                    overlay=False, mobile=False, top=48)
    if W == 1024 and H == 768:
        return dict(mode="desktop", rail=56 if direction == "a" else (72 if direction == "c" else 0),
                    side=288 if direction == "a" else (296 if direction == "b" else 320),
                    overlay=False, mobile=False, top=48)
    if W == 1080 and H == 1920:
        return dict(mode="portrait", rail=56 if direction == "a" else (72 if direction == "c" else 0),
                    side=320, overlay=True, mobile=False, top=48)
    # mobile 390x844
    return dict(mode="mobile", rail=0, side=340, overlay=False, mobile=True,
                top=44)


def write_svg(name, parts, W, H, out_dir=None):
    if out_dir is None:
        out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "svg")
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, f"{name}.svg")
    body = "\n".join(parts)
    doc = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
           f'viewBox="0 0 {W} {H}">\n{body}\n</svg>\n')
    with open(path, "w", encoding="utf-8") as f:
        f.write(doc)
    print(f"wrote svg/{name}.svg ({len(doc)} bytes)")
    return path


# --------------------------------------------------- direction composition --
def compose_a(theme, W, H, *, collapsed=False, prefix=None,
              explorer_open=False):
    p = palette(theme)
    m = layout_metrics("a", W, H)
    pfx = prefix or f"a{W}x{H}{theme}{'c' if collapsed else ''}"
    out = [box(0, 0, W, H, fill=p.bg)]
    if collapsed:
        # Rail only, sidebar gone, chat takes the rest.
        rail_w = 56
        out += chat_column(p, rail_w, 0, W - rail_w, H, prefix=pfx,
                           topbar_h=48)
        out.append(rail_a(p, 0, 0, rail_w, H, collapsed=True, toggle_hover=True))
        # tooltip "öffnen" at the toggle
        ty = H - 8 - 44
        twidth = tw("SEITENLEISTE ÖFFNEN", 9, MONO, 0.5) + 22
        tx = 66
        out.append(f'<path d="M {tx} {ty + 16} L {tx - 5} {ty + 21} L {tx} {ty + 26} Z" '
                   f'fill="{p.panel}" stroke="{p.border_strong}"/>')
        out.append(box(tx + 5, ty + 8, twidth, 28, fill=p.panel,
                       stroke=p.border_strong))
        out.append(mono(tx + 16, ty + 25.5, "SEITENLEISTE ÖFFNEN", p, size=9,
                        fill=p.text, weight=500, ls=0.5))
        # marks along collapsed rail edge
        out.append(marks_crosshair(p, 56, 48))
        out.append(marks_crosshair(p, 56, H - 4))
        return out

    if m["mobile"]:
        out += chat_column(p, 0, 0, W, H, prefix=pfx, mobile=True, topbar_h=44)
        # drawer below topbar (44px): x 0..340; scrim full width below topbar
        dy, dh = 44, H - 44
        out.append(backdrop(p, 0, dy, W, dh))
        out.append(sidebar_a(p, 0, dy, 340, dh, prefix=pfx, mobile=True,
                             explorer_expanded=False, show_footer=True))
        out.append(hairline(340, dy, 340, H, p.border_strong))
        out.append(marks_crosshair(p, 340, 44))
        out.append(marks_crosshair(p, 340, H - 4))
        return out

    if m["overlay"]:
        rail_w = 56
        out += chat_column(p, rail_w, 0, W - rail_w, H, prefix=pfx, topbar_h=48)
        side_right = rail_w + 320
        out.append(backdrop(p, rail_w, 0, W - rail_w, H))
        out.append(sidebar_a(p, rail_w, 0, 320, H, prefix=pfx, overlay=True,
                             explorer_expanded=False, show_footer=True))
        out.append(rail_a(p, 0, 0, rail_w, H))
        out.append(hairline(side_right, 0, side_right, H, p.border))
        out.append(marks_crosshair(p, rail_w, 48))
        out.append(marks_crosshair(p, side_right, 48))
        out.append(marks_crosshair(p, side_right, H - 4))
        return out

    # desktop fixed columns
    rail_w, side, top = m["rail"], m["side"], m["top"]
    side_x = rail_w
    side_right = rail_w + side
    out += chat_column(p, side_right, 0, W - side_right, H, prefix=pfx,
                       topbar_h=top)
    out.append(rail_a(p, 0, 0, rail_w, H))
    out.append(sidebar_a(p, side_x, 0, side, H, prefix=pfx,
                         explorer_expanded=False, explorer_open=explorer_open,
                         show_footer=True))
    out.append(hairline(side_right, 0, side_right, H, p.border))
    out.append(marks_crosshair(p, rail_w, top))
    out.append(marks_crosshair(p, side_right, top))
    out.append(marks_crosshair(p, side_right, H - 4))
    return out


def compose_b(theme, W, H, *, prefix=None):
    p = palette(theme)
    m = layout_metrics("b", W, H)
    pfx = prefix or f"b{W}x{H}{theme}"
    out = [box(0, 0, W, H, fill=p.bg)]
    if m["mobile"]:
        out += chat_column(p, 0, 0, W, H, prefix=pfx, mobile=True, topbar_h=44)
        out.append(backdrop(p, 0, 44, W, H - 44))
        out.append(sidebar_b(p, 0, 44, 340, H - 44, prefix=pfx, mobile=True))
        out.append(hairline(340, 44, 340, H, p.border_strong))
        out.append(marks_crosshair(p, 340, 44))
        out.append(marks_crosshair(p, 340, H - 4))
        return out
    if m["overlay"]:
        side = 320
        out += chat_column(p, 0, 0, W, H, prefix=pfx, topbar_h=48)
        out.append(backdrop(p, side, 0, W - side, H))
        out.append(sidebar_b(p, 0, 0, side, H, prefix=pfx, overlay=True))
        out.append(hairline(side, 0, side, H, p.border))
        out.append(marks_crosshair(p, side, 48))
        out.append(marks_crosshair(p, side, H - 4))
        return out
    side = 296
    out += chat_column(p, side, 0, W - side, H, prefix=pfx, topbar_h=48)
    out.append(sidebar_b(p, 0, 0, side, H, prefix=pfx))
    out.append(hairline(side, 0, side, H, p.border))
    out.append(marks_crosshair(p, side, 48))
    out.append(marks_crosshair(p, side, H - 4))
    return out


def compose_c(theme, W, H, *, prefix=None):
    p = palette(theme)
    m = layout_metrics("c", W, H)
    pfx = prefix or f"c{W}x{H}{theme}"
    out = [box(0, 0, W, H, fill=p.bg)]
    if m["mobile"]:
        out += chat_column(p, 0, 0, W, H, prefix=pfx, mobile=True, topbar_h=44)
        out.append(backdrop(p, 0, 44, W, H - 44))
        out.append(sidebar_c(p, 0, 44, 340, H - 44, prefix=pfx, mobile=True))
        out.append(hairline(340, 44, 340, H, p.border_strong))
        out.append(marks_crosshair(p, 340, 44))
        out.append(marks_crosshair(p, 340, H - 4))
        return out
    if m["overlay"]:
        rail_w = 72
        out += chat_column(p, rail_w, 0, W - rail_w, H, prefix=pfx, topbar_h=48)
        side_right = rail_w + 320
        out.append(backdrop(p, rail_w, 0, W - rail_w, H))
        out.append(sidebar_c(p, rail_w, 0, 320, H, prefix=pfx, overlay=True))
        out.append(rail_c(p, 0, 0, rail_w, H))
        out.append(hairline(side_right, 0, side_right, H, p.border))
        out.append(marks_crosshair(p, rail_w, 48))
        out.append(marks_crosshair(p, side_right, 48))
        out.append(marks_crosshair(p, side_right, H - 4))
        return out
    rail_w, side = 72, 320
    side_right = rail_w + side
    out += chat_column(p, side_right, 0, W - side_right, H, prefix=pfx,
                       topbar_h=48)
    out.append(rail_c(p, 0, 0, rail_w, H))
    out.append(sidebar_c(p, rail_w, 0, side, H, prefix=pfx))
    out.append(hairline(side_right, 0, side_right, H, p.border))
    out.append(marks_crosshair(p, rail_w, 48))
    out.append(marks_crosshair(p, side_right, 48))
    out.append(marks_crosshair(p, side_right, H - 4))
    return out
