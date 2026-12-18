#!/usr/bin/env python3
"""SVG mockup helpers for the 2026-12 OpenScale redesign mocks.

Every SVG must be self-contained: text uses font-family names only; the
font files ship in ../fonts.css and are loaded by index.html.
"""
from __future__ import annotations

import html as H

# ---------------------------------------------------------------- palette --
PAGE = "#08090b"
BG = "#121212"
SURFACE = "#1a1a1a"
SURFACE_2 = "#222222"
SURFACE_3 = "#242424"
WELL = "#0c0c0c"
FG = "#ededed"
MUTED = "#ffffff80"
FAINT = "#ffffff4d"
LABEL = "#ffffffb3"
BORDER = "#ffffff14"          # 8% hairline
BORDER_STRONG = "#ffffff29"   # 16%
MINT = "#34e3a0"
MINT_SOFT = "#34e3a01f"
MINT_BORDER = "#34e3a040"
MINT_INK = "#04140d"
RED = "#ff6b6b"
AMBER = "#f5b14b"
INK = "#08090b"
WHITE = "#ffffff"

DISPLAY = "Stack Sans Notch"
SANS = "Inter"
MONO = "Geist Mono"

# wafer gradient stops (blue -> teal -> olive -> amber -> crimson)
WAFER = ["#2b4bd8", "#3d9a92", "#b9d48a", "#e7c35a", "#c7783f", "#a33a3a"]


def esc(s: str) -> str:
    return H.escape(str(s), quote=True)


def t(x: float, y: float, s: str, *,
      fill=FG, size=14, weight=400, family=SANS, anchor="start",
      ls=0.0, style="", opacity=1.0, mono_features=True) -> str:
    """A text element. style overrides font-weight etc. if needed."""
    ff = family
    if mono_features and family == MONO:
        ff = f"{family}"
    attrs = (
        f'x="{x}" y="{y}" font-family="{esc(ff)}" font-size="{size}" '
        f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"'
    )
    if ls:
        attrs += f' letter-spacing="{ls}"'
    if opacity != 1.0:
        attrs += f' opacity="{opacity}"'
    if style:
        attrs += f' style="{esc(style)}"'
    return f'<text {attrs}>{esc(s)}</text>'


def mono_label(x: float, y: float, s: str, *, fill=MUTED, size=10,
               ls=0.8, anchor="start") -> str:
    """Uppercase mono micro-label."""
    return t(x, y, s.upper(), fill=fill, size=size, weight=500,
             family=MONO, anchor=anchor, ls=ls)


def eyebrow(x: float, y: float, s: str, *, anchor="start", size=12) -> str:
    """// LABEL // mono eyebrow. Outer slashes at 50% white."""
    label = s.upper()
    label_w = text_w(label, size, MONO, 0.48)
    slash_w = size * 0.6
    pad = 4
    width = pad * 2 + slash_w * 2 + label_w
    x0 = x if anchor == "start" else x - width / 2
    return (
        t(x0, y, "/", fill=FAINT, size=size, family=MONO)
        + t(x0 + pad + slash_w, y, label, fill=LABEL, size=size,
            weight=500, family=MONO, ls=0.48)
        + t(x0 + pad + slash_w + label_w + pad, y, "/", fill=FAINT,
            size=size, family=MONO)
    )


def hairline(x1, y1, x2, y2, color=BORDER, width=1, dash=None) -> str:
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" '
            f'stroke="{color}" stroke-width="{width}"{d}/>')


def rect(x, y, w, h, fill="none", stroke=BORDER, sw=1) -> str:
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" '
            f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')


def crosshair(cx, cy, ink=WHITE, arm=3.5) -> str:
    """7x7 plus mark centered on (cx, cy)."""
    return (
        f'<line x1="{cx - arm}" y1="{cy}" x2="{cx + arm}" y2="{cy}" '
        f'stroke="{ink}" stroke-width="1"/>'
        f'<line x1="{cx}" y1="{cy - arm}" x2="{cx}" y2="{cy + arm}" '
        f'stroke="{ink}" stroke-width="1"/>'
    )


def corner_ticks(x, y, w, h, ink=WHITE, arm=4) -> str:
    """L-bracket marks on all four corners of a box."""
    pts = [
        (x, y, 1, 1), (x + w, y, -1, 1),
        (x, y + h, 1, -1), (x + w, y + h, -1, -1),
    ]
    out = []
    for px, py, sx, sy in pts:
        out.append(f'<path d="M {px} {py + sy * arm} L {px} {py} L {px + sx * arm} {py}" '
                   f'fill="none" stroke="{ink}" stroke-width="1"/>')
    return "".join(out)

MONO_ADV = 0.6          # Geist Mono / Inter advance per char at size 1
DISPLAY_ADV = 0.62      # rough advance for Stack Sans Notch (measured 0.69 for caps)

def text_w(s: str, size: float, family=SANS, tracking=0.0) -> float:
    """Approximate rendered width: per-char advance + tracking."""
    adv = MONO_ADV if family == MONO else (DISPLAY_ADV if family == DISPLAY else MONO_ADV)
    return len(s) * adv * size + tracking * max(0, len(s) - 1)

def chip_w(label: str, size: float = 10, pad: float = 16) -> float:
    """Width of a mono chip: text + tracking + horizontal padding."""
    return text_w(label.upper(), size, MONO, 0.6) + pad


def btn(x, y, w, h=40, label="", primary=False, mint=False, icon=None) -> str:
    """Button with corner ticks. primary = white stepped plate."""
    if primary:
        # stepped plate: 3px corner staircase approximated by a cut path
        c = 3
        path = (f"M {x + c} {y} H {x + w - c} V {y + c} H {x + w} "
                f"V {y + h - c} H {x + w - c} V {y + h} H {x + c} "
                f"V {y + h - c} H {x} V {y + c} Z")
        fill = FG if not mint else MINT
        ink = INK
        out = f'<path d="{path}" fill="{fill}"/>'
        out += t(x + w / 2, y + h / 2 + 5.5, label, fill=ink, size=14,
                 weight=500, family=SANS, anchor="middle", ls=-0.16)
        return out
    if mint:
        fill = MINT_SOFT
        stroke = MINT_BORDER
        tcol = MINT
    else:
        fill = SURFACE
        stroke = BORDER
        tcol = FG
    out = rect(x, y, w, h, fill=fill, stroke=stroke)
    out += corner_ticks(x, y, w, h, ink=WHITE, arm=4)
    out += t(x + w / 2, y + h / 2 + 5, label, fill=tcol, size=14,
             weight=500, family=SANS, anchor="middle", ls=-0.16)
    return out


def chip(x, y, label, *, fill=MINT_SOFT, stroke=MINT_BORDER, tcol=MINT,
         w=None, size=10) -> str:
    w = w or (len(label) * size * 0.62 + 16)
    h = 20
    out = rect(x, y, w, h, fill=fill, stroke=stroke)
    out += t(x + 8, y + h / 2 + 3.5, label.upper(), fill=tcol, size=size,
             weight=500, family=MONO, ls=0.6)
    return out


def wafer(cx, cy, rx, ry, rot=0.0, opacity=0.5, blur=60) -> str:
    """One iridescent wafer gradient, blurred. The only saturated element."""
    stops = "".join(
        f'<stop offset="{i / (len(WAFER) - 1):.2f}" stop-color="{c}"/>'
        for i, c in enumerate(WAFER)
    )
    return f'''<g transform="translate({cx} {cy}) rotate({rot})" opacity="{opacity}">
  <defs>
    <linearGradient id="waferG" x1="0%" y1="0%" x2="100%" y2="100%">
      {stops}
    </linearGradient>
    <filter id="waferB" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="{blur}"/>
    </filter>
  </defs>
  <ellipse rx="{rx}" ry="{ry}" fill="url(#waferG)" filter="url(#waferB)"/>
</g>'''


def wafer_ellipse_unique(cx, cy, rx, ry, rot=0.0, opacity=0.5, blur=60,
                         gid="waferG") -> str:
    stops = "".join(
        f'<stop offset="{i / (len(WAFER) - 1):.2f}" stop-color="{c}"/>'
        for i, c in enumerate(WAFER)
    )
    return f'''<g transform="translate({cx} {cy}) rotate({rot})" opacity="{opacity}">
  <defs>
    <linearGradient id="{gid}" x1="0%" y1="0%" x2="100%" y2="100%">
      {stops}
    </linearGradient>
    <filter id="{gid}b" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="{blur}"/>
    </filter>
  </defs>
  <ellipse rx="{rx}" ry="{ry}" fill="url(#{gid})" filter="url(#{gid}b)"/>
</g>'''


def panel(x, y, w, h, *, fill=SURFACE, stroke=BORDER, title=None,
          cross=True, strip_h=36) -> str:
    """Plate panel with optional mono title strip and corner crosshairs."""
    out = [rect(x, y, w, h, fill=fill, stroke=stroke)]
    if title:
        out.append(rect(x, y, w, strip_h, fill="#ffffff05", stroke=BORDER))
        out.append(hairline(x, y + strip_h, x + w, y + strip_h))
        out.append(mono_label(x + 14, y + strip_h / 2 + 3.5, title,
                              fill=LABEL))
    if cross:
        out.append(crosshair(x, y))
        out.append(crosshair(x + w, y))
        out.append(crosshair(x, y + h))
        out.append(crosshair(x + w, y + h))
    return "".join(out)


def live_dot(cx, cy, color=MINT) -> str:
    return f'<circle cx="{cx}" cy="{cy}" r="3" fill="{color}"/>'


def shell(width=1440, height=900) -> list[str]:
    """Ground + outer hairline frame."""
    return [
        f'<rect width="{width}" height="{height}" fill="{PAGE}"/>',
        rect(0.5, 0.5, width - 1, height - 1),
    ]


# ============================================================ nav helpers ==
# Added for the 2026-12 navigation redesign mocks. These build the recurring
# chrome: the header slots, the rail row, sidebar sections, the mobile
# bottom bar, the stats rows and the popover/sheet/drawer shells. They reuse
# the palette + primitives above; nothing here introduces a new colour.

# --- icon glyphs (1.3px hairline, OpenScale stroke grammar) --------------
# Each glyph is centred on (cx, cy) and drawn in `col`. Keep them 16x16.

def _icon(chat, projects, calendar, clock, spark, bot, files, stats, settings,
          more, back, plus, search, folder, chevron, close, grid, terminal):
    pass  # placeholder to keep linters quiet; real glyphs below


def glyph_chat(cx, cy, col=MINT, sw=1.3):
    return (f'<rect x="{cx-7}" y="{cy-5.5}" width="14" height="10" rx="0" '
            f'fill="none" stroke="{col}" stroke-width="{sw}"/>'
            f'<path d="M {cx-3} {cy+4.5} L {cx-3} {cy+8} L {cx+1} {cy+4.5}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" '
            f'stroke-linejoin="round"/>')


def glyph_projects(cx, cy, col=MINT, sw=1.3):
    out = []
    for gx in (cx - 6, cx + 1):
        for gy in (cy - 6, cy + 1):
            out.append(rect(gx, gy, 5, 5, fill="none", stroke=col, sw=sw))
    return "".join(out)


def glyph_calendar(cx, cy, col=MINT, sw=1.3):
    return (rect(cx - 7, cy - 5, 14, 12, fill="none", stroke=col, sw=sw)
            + hairline(cx - 7, cy - 1, cx + 7, cy - 1, col, sw))


def glyph_clock(cx, cy, col=MINT, sw=1.3):
    return (f'<circle cx="{cx}" cy="{cy}" r="6" fill="none" stroke="{col}" '
            f'stroke-width="{sw}"/>'
            + hairline(cx, cy, cx, cy - 4, col, sw)
            + hairline(cx, cy, cx + 3, cy + 1, col, sw))


def glyph_spark(cx, cy, col=MINT, sw=1.3):
    return (f'<path d="M {cx} {cy-7} L {cx+2} {cy-2} L {cx+7} {cy} '
            f'L {cx+2} {cy+2} L {cx} {cy+7} L {cx-2} {cy+2} L {cx-7} {cy} '
            f'L {cx-2} {cy-2} Z" fill="none" stroke="{col}" '
            f'stroke-width="{sw}" stroke-linejoin="round"/>')


def glyph_bot(cx, cy, col=MINT, sw=1.3):
    return (f'<circle cx="{cx}" cy="{cy-2}" r="5" fill="none" stroke="{col}" '
            f'stroke-width="{sw}"/>'
            + hairline(cx - 3, cy + 7, cx + 3, cy + 7, col, sw)
            + f'<circle cx="{cx}" cy="{cy-2}" r="1.4" fill="{col}"/>')


def glyph_files(cx, cy, col=MINT, sw=1.3):
    return (f'<path d="M {cx-6} {cy-7} h 7 l 5 5 v 9 h -12 Z" fill="none" '
            f'stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>')


def glyph_stats(cx, cy, col=MINT, sw=1.3):
    return (hairline(cx - 6, cy + 6, cx - 6, cy + 1, col, sw)
            + hairline(cx - 1, cy + 6, cx - 1, cy - 3, col, sw)
            + hairline(cx + 4, cy + 6, cx + 4, cy - 6, col, sw)
            + hairline(cx - 8, cy + 6, cx + 7, cy + 6, col, sw))


def glyph_settings(cx, cy, col=MINT, sw=1.3):
    return (crosshair(cx, cy, ink=col, arm=5)
            + f'<circle cx="{cx}" cy="{cy}" r="2.5" fill="none" '
            f'stroke="{col}" stroke-width="{sw}"/>')


def glyph_more(cx, cy, col=LABEL, sw=1.5):
    out = []
    for dy in (-4, 0, 4):
        out.append(f'<circle cx="{cx}" cy="{cy+dy}" r="1.3" fill="{col}"/>')
    return "".join(out)


def glyph_back(cx, cy, col=LABEL, sw=1.5):
    return (f'<path d="M {cx+3} {cy-5} L {cx-3} {cy} L {cx+3} {cy+5}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def glyph_search(cx, cy, col=LABEL, sw=1.4):
    return (f'<circle cx="{cx-1}" cy="{cy-1}" r="5" fill="none" '
            f'stroke="{col}" stroke-width="{sw}"/>'
            + hairline(cx + 2.5, cy + 2.5, cx + 6, cy + 6, col, sw))


def glyph_plus(cx, cy, col=LABEL, sw=1.5):
    return hairline(cx - 5, cy, cx + 5, cy, col, sw) + hairline(cx, cy - 5, cx, cy + 5, col, sw)


def glyph_chevron(cx, cy, col=FAINT, sw=1.4, direction="down"):
    if direction == "down":
        return (f'<path d="M {cx-4} {cy-2} L {cx} {cy+2} L {cx+4} {cy-2}" '
                f'fill="none" stroke="{col}" stroke-width="{sw}" '
                f'stroke-linecap="round" stroke-linejoin="round"/>')
    if direction == "up":
        return (f'<path d="M {cx-4} {cy+2} L {cx} {cy-2} L {cx+4} {cy+2}" '
                f'fill="none" stroke="{col}" stroke-width="{sw}" '
                f'stroke-linecap="round" stroke-linejoin="round"/>')
    if direction == "right":
        return (f'<path d="M {cx-2} {cy-4} L {cx+2} {cy} L {cx-2} {cy+4}" '
                f'fill="none" stroke="{col}" stroke-width="{sw}" '
                f'stroke-linecap="round" stroke-linejoin="round"/>')
    return (f'<path d="M {cx+2} {cy-4} L {cx-2} {cy} L {cx+2} {cy+4}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def glyph_terminal(cx, cy, col=LABEL, sw=1.4):
    return (rect(cx - 7, cy - 6, 14, 12, fill="none", stroke=col, sw=sw)
            + f'<path d="M {cx-4} {cy-2} L {cx-1} {cy+1} L {cx-4} {cy+4}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>'
            + hairline(cx + 1, cy + 4, cx + 4, cy + 4, col, sw))


# --- header ---------------------------------------------------------------

def header(x, y, w, h, *, title=None, subtitle=None, back=False,
           actions=None, status=None, mobile=False):
    """One-line header. title centred/left, subtitle under it (desktop only).

    `actions` is a list of glyph-callback-free descriptors handled by the
    caller; this draws the frame, title, back chevron and a right-side slot
    for up to two primary actions + a more-button + a status chip.
    """
    out = [rect(x, y, w, h, fill=BG, stroke="none"),
           hairline(x, y + h, x + w, y + h)]
    tx = x + (16 if back else 20)
    if back:
        out.append(glyph_back(x + 22, y + h / 2, col=LABEL))
        tx = x + 40
    if title:
        out.append(t(tx, y + (h / 2 - (3 if subtitle else 0)) + 5, title,
                     fill=FG, size=14 if not mobile else 13, weight=500,
                     family=SANS))
        if subtitle:
            out.append(t(tx, y + h / 2 + 13, subtitle, fill=FAINT, size=10,
                         family=MONO, ls=0.4))
    return "".join(out)


def header_actions(x_right, y_mid, items, *, gap=6, size=34):
    """Right-aligned action row: square icon buttons + optional more-button.

    `items` is a list of (kind, glyph_fn) where kind in {"icon","more"}.
    Returns SVG string anchored so the right edge is at x_right.
    """
    out = []
    total = len(items) * size + (len(items) - 1) * gap
    x = x_right - total
    for kind, fn in items:
        out.append(rect(x, y_mid - size / 2, size, size, fill=SURFACE,
                        stroke=BORDER))
        out.append(fn(x + size / 2, y_mid, col=LABEL))
        x += size + gap
    return "".join(out)


def status_chip(x_right, y_mid, text, *, color=MINT, size=10):
    """Compact mono status chip anchored at its right edge."""
    w = chip_w(text, size, 14)
    x = x_right - w
    out = [rect(x, y_mid - 9, w, 18, fill=MINT_SOFT if color == MINT else "#ffffff0a",
                stroke=MINT_BORDER if color == MINT else BORDER)]
    out.append(t(x + w / 2, y_mid + 3.5, text.upper(), fill=color, size=size,
                 weight=500, family=MONO, anchor="middle", ls=0.6))
    return "".join(out)


# --- rail -----------------------------------------------------------------

def rail_item(x, y, w, glyph_fn, *, active=False, touch=False):
    """One rail row: 48px wide on desktop; active = mint edge + subtle fill.

    `touch` draws a label under the glyph (mobile rail variant).
    """
    out = []
    if active:
        out.append(rect(x, y, 3, 40, fill=MINT, stroke="none"))
        out.append(rect(x + 4, y, w - 4, 40, fill="#ffffff0a", stroke="none"))
    col = MINT if active else LABEL
    out.append(glyph_fn(x + w / 2, y + 20, col=col))
    if touch:
        out.append(mono_label(x + w / 2, y + 46, " ", fill=FAINT, size=8))
    return "".join(out)


# --- sidebar sections -----------------------------------------------------

def sidebar_section(x, y, w, label, *, count=None):
    """Mono section header with optional trailing count."""
    out = [eyebrow(x + 16, y + 14, label, size=10)]
    if count is not None:
        out.append(t(x + w - 16, y + 14, str(count), fill=FAINT, size=10,
                     family=MONO, anchor="end", ls=0.4))
    out.append(hairline(x, y + 24, x + w, y + 24))
    return "".join(out)


def sidebar_row(x, y, w, h, *, label, meta=None, active=False, depth=0):
    """A sidebar list row: selection = mint edge + subtle fill, mono meta right."""
    out = []
    if active:
        out.append(rect(x, y, 3, h, fill=MINT, stroke="none"))
        out.append(rect(x + 3, y, w - 3, h, fill="#ffffff0a", stroke="none"))
    else:
        out.append(rect(x, y, w, h, fill="none", stroke=BORDER))
    lx = x + 16 + depth * 14
    out.append(t(lx, y + h / 2 + 4, label, fill=FG if active else MUTED,
                 size=12.5, weight=500 if active else 400, family=SANS))
    if meta:
        out.append(t(x + w - 14, y + h / 2 + 4, meta, fill=FAINT, size=10,
                     family=MONO, anchor="end", ls=0.3))
    return "".join(out)


# --- mobile bottom bar ----------------------------------------------------

def bottom_bar(x, y, w, h, items, *, active_index=0, safe_bottom=0):
    """Mobile bottom navigation: up to 5 icon+label targets + a more slot.

    `items` is a list of (label, glyph_fn). Active target = mint glyph +
    mint top-edge marker. 44px touch targets minimum (enforced by h>=56).
    """
    out = [rect(x, y, w, h + safe_bottom, fill=BG, stroke="none"),
           hairline(x, y, x + w, y)]
    n = len(items)
    slot = w / n
    for i, (label, fn) in enumerate(items):
        cx = x + slot * i + slot / 2
        active = i == active_index
        col = MINT if active else LABEL
        if active:
            out.append(rect(x + slot * i + slot / 2 - 12, y, 24, 2, fill=MINT,
                            stroke="none"))
        out.append(fn(cx, y + h / 2 - 6, col=col))
        out.append(t(cx, y + h - 8, label.upper(), fill=col, size=9,
                     weight=500, family=MONO, anchor="middle", ls=0.5))
    return "".join(out)


# --- stats ----------------------------------------------------------------

def stats_row(x, y, w, label, value, *, color=FG, bar=None):
    """One 44px stats row: mono label left, tabular value right, optional bar."""
    out = [hairline(x, y, x + w, y),
           t(x + 14, y + 27, label.upper(), fill=MUTED, size=10, weight=500,
             family=MONO, ls=0.6),
           t(x + w - 14, y + 28, value, fill=color, size=14, weight=500,
             family=MONO, anchor="end", ls=0.3,
             style='font-feature-settings:"tnum" 1, "lnum" 1')]
    if bar is not None:
        bw = 90
        bx = x + w - 14 - bw - 70
        out.append(rect(bx, y + 20, bw, 4, fill="#ffffff0f", stroke=BORDER))
        out.append(rect(bx, y + 20, bw * bar / 100, 4, fill=color,
                        stroke="none"))
    return "".join(out)


def stats_panel(x, y, w, *, title="// STATUS //", system_rows=None,
                session_rows=None):
    """The Status panel: two groups (system, session) in one plate."""
    out = [panel(x, y, w, 40 + (len(system_rows or []) + len(session_rows or [])) * 44 + 40,
                 title=title)]
    cy = y + 48
    if system_rows:
        out.append(mono_label(x + 14, cy, "SYSTEM", fill=FAINT, size=9))
        cy += 8
        for label, value, color, bar in system_rows:
            out.append(stats_row(x, cy, w, label, value, color=color, bar=bar))
            cy += 44
    if session_rows:
        out.append(mono_label(x + 14, cy + 8, "SESSION", fill=FAINT, size=9))
        cy += 16
        for label, value, color, bar in session_rows:
            out.append(stats_row(x, cy, w, label, value, color=color, bar=bar))
            cy += 44
    return "".join(out)


# --- popover / sheet / drawer shells --------------------------------------

def scrim(w, h, opacity=0.55):
    return f'<rect width="{w}" height="{h}" fill="#000000" opacity="{opacity}"/>'


def sheet(x, y, w, h, *, title=None, grabber=True):
    """Mobile bottom sheet: plate from y down, optional grabber + title."""
    out = [rect(x, y, w, h, fill=SURFACE, stroke=BORDER)]
    ty = y + (10 if grabber else 16)
    if grabber:
        out.append(rect(x + w / 2 - 18, y + 8, 36, 3, fill=BORDER_STRONG,
                        stroke="none"))
    if title:
        out.append(mono_label(x + 16, ty + 20, title, fill=LABEL, size=10))
        out.append(hairline(x, ty + 32, x + w, ty + 32))
    return "".join(out)


def drawer(x, y, w, h, *, title=None):
    """Side drawer (mobile nav alternative): plate from the left edge."""
    out = [rect(x, y, w, h, fill=PAGE, stroke=BORDER)]
    if title:
        out.append(eyebrow(x + 16, y + 28, title, size=10))
        out.append(hairline(x, y + 40, x + w, y + 40))
    return "".join(out)


def popover(x, y, w, h, *, arrow=None):
    """Desktop popover: plate with corner ticks; `arrow` = 'down'|'up'|None."""
    out = [rect(x, y, w, h, fill=SURFACE, stroke=BORDER_STRONG),
           corner_ticks(x, y, w, h, ink=WHITE, arm=4)]
    if arrow == "down":
        ax = x + w / 2
        out.append(f'<path d="M {ax-5} {y} L {ax} {y-5} L {ax+5} {y} Z" '
                   f'fill="{SURFACE}" stroke="{BORDER_STRONG}"/>')
    return "".join(out)


def focus_ring(x, y, w, h, color=WHITE):
    """Keyboard focus indicator: 1px ring with 2px offset (no glow)."""
    return rect(x - 2, y - 2, w + 4, h + 4, fill="none", stroke=color, sw=1)


# ====================================================================== 2026-12
# Sidebars redesign helpers. Everything below is additive: the nav primitives
# above stay untouched so earlier mocks keep rendering identically.
# ====================================================================== 2026-12

def _char_w(ch: str, family: str) -> float:
    if family == MONO:
        return 0.6
    if family == DISPLAY:
        if ch == " ":
            return 0.26
        if ch.isupper():
            return 0.62
        if ch in "iljtfr.,:;!|'":
            return 0.28
        if ch in "mw":
            return 0.78
        return 0.53
    # Inter (body/UI)
    if ch == " ":
        return 0.26
    if ch in "iljtfrI.,:;!|'":
        return 0.30
    if ch in "mwMW":
        return 0.82
    if ch.isdigit():
        return 0.58
    if ch.isupper():
        return 0.65
    if ch in "-–—":
        return 0.42
    if ch == "…":
        return 0.90
    if ch in "()[]/":
        return 0.36
    if ch in "äöüßÄÖÜ":
        return 0.55
    return 0.52


def tw(s: str, size: float, family: str = SANS, tracking: float = 0.0) -> float:
    """Rendered width estimate for the locally installed fonts.

    Calibrated against rsvg-convert glyph runs: Inter renders ~7.5 % wider
    than the per-char table, Stack Sans Notch ~3.5 %, Geist Mono matches.
    """
    if not s:
        return 0.0
    scale = 1.0
    if family == SANS:
        scale = 1.075
    elif family == DISPLAY:
        scale = 1.035
    return sum(_char_w(c, family) for c in s) * size * scale + tracking * max(0, len(s) - 1)


def fit(s: str, max_w: float, size: float, family: str = SANS,
        tracking: float = 0.0) -> str:
    """Truncate with an ellipsis so text never runs past max_w."""
    if max_w <= 0:
        return ""
    if tw(s, size, family, tracking) <= max_w:
        return s
    ell = "…"
    lo, hi = 0, len(s)
    while lo < hi:
        mid = (lo + hi + 1) // 2
        cand = s[:mid].rstrip() + ell
        if tw(cand, size, family, tracking) <= max_w:
            lo = mid
        else:
            hi = mid - 1
    if lo == 0:
        return ell
    return s[:lo].rstrip() + ell


def wrap(s: str, max_w: float, size: float, family: str = SANS,
         tracking: float = 0.0) -> list[str]:
    """Greedy word wrap using the same width estimate."""
    words = s.split()
    lines: list[str] = []
    cur = ""
    for word in words:
        cand = word if not cur else cur + " " + word
        if tw(cand, size, family, tracking) <= max_w or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def mark_cross(x: float, y: float, ink: str, opacity: float = 1.0,
               arm: float = 3.5) -> str:
    """7x7 instrument crosshair centered on (x, y)."""
    op = f' stroke-opacity="{opacity}"' if opacity != 1.0 else ""
    return (
        f'<line x1="{x - arm}" y1="{y}" x2="{x + arm}" y2="{y}" '
        f'stroke="{ink}" stroke-width="1"{op}/>'
        f'<line x1="{x}" y1="{y - arm}" x2="{x}" y2="{y + arm}" '
        f'stroke="{ink}" stroke-width="1"{op}/>'
    )


def mark_ticks(x: float, y: float, w: float, h: float, ink: str,
               opacity: float = 1.0, arm: float = 4.0) -> str:
    """4-px corner brackets on a rectangular target."""
    op = f' stroke-opacity="{opacity}"' if opacity != 1.0 else ""
    pts = [(x, y, 1, 1), (x + w, y, -1, 1),
           (x, y + h, 1, -1), (x + w, y + h, -1, -1)]
    out = []
    for px, py, sx, sy in pts:
        out.append(
            f'<path d="M {px} {py + sy * arm} L {px} {py} L {px + sx * arm} {py}" '
            f'fill="none" stroke="{ink}" stroke-width="1"{op}/>'
        )
    return "".join(out)


def stepped_path(x: float, y: float, w: float, h: float, c: float = 3) -> str:
    """1-px staircase silhouette of the OpenScale primary plate (3-px step)."""
    return (
        f"M {x + c} {y} H {x + w - c} V {y + 1} H {x + w - c + 1} "
        f"V {y + 2} H {x + w - c + 2} V {y + c} H {x + w} "
        f"V {y + h - c} H {x + w - 1} V {y + h - c + 1} "
        f"H {x + w - 2} V {y + h - c + 2} H {x + w - c} V {y + h} "
        f"H {x + c} V {y + h - 1} H {x + c - 1} V {y + h - 2} "
        f"H {x + c - 2} V {y + h - c} H {x} V {y + c} "
        f"H {x + 1} V {y + c - 1} H {x + 2} V {y + c - 2} H {x + c} Z"
    )


def stepped_plate(x: float, y: float, w: float, h: float, fill: str,
                  glyph_fn=None, label: str | None = None, ink: str = INK,
                  step: float = 3) -> str:
    """Stepped primary plate, optional centred glyph or label."""
    out = [f'<path d="{stepped_path(x, y, w, h, step)}" fill="{fill}"/>']
    if glyph_fn is not None and label is None:
        out.append(glyph_fn(x + w / 2, y + h / 2, col=ink))
    elif label is not None and glyph_fn is None:
        out.append(t(x + w / 2, y + h / 2 + 4, label, fill=ink, size=12,
                     weight=500, family=SANS, anchor="middle", ls=-0.1))
    elif glyph_fn is not None and label is not None:
        out.append(glyph_fn(x + w / 2, y + h / 2 - 7, col=ink))
        out.append(t(x + w / 2, y + h - 10, label, fill=ink, size=8,
                     weight=500, family=MONO, anchor="middle", ls=0.5))
    return "".join(out)


# --- 20-px rail / chrome glyphs (hairline, OpenScale stroke grammar) --------

def ic_plus(cx, cy, col=LABEL, sw=1.5, half=6):
    return (hairline(cx - half, cy, cx + half, cy, col, sw)
            + hairline(cx, cy - half, cx, cy + half, col, sw))


def ic_more(cx, cy, col=LABEL, horizontal=True):
    out = []
    for d in (-5, 0, 5):
        if horizontal:
            out.append(f'<circle cx="{cx + d}" cy="{cy}" r="1.3" fill="{col}"/>')
        else:
            out.append(f'<circle cx="{cx}" cy="{cy + d}" r="1.3" fill="{col}"/>')
    return "".join(out)


def ic_chevron(cx, cy, col=LABEL, sw=1.4, direction="down", half=4):
    if direction == "down":
        d = f"M {cx - half} {cy - half * 0.5} L {cx} {cy + half * 0.5} L {cx + half} {cy - half * 0.5}"
    elif direction == "up":
        d = f"M {cx - half} {cy + half * 0.5} L {cx} {cy - half * 0.5} L {cx + half} {cy + half * 0.5}"
    elif direction == "right":
        d = f"M {cx - half * 0.5} {cy - half} L {cx + half * 0.5} {cy} L {cx - half * 0.5} {cy + half}"
    else:
        d = f"M {cx + half * 0.5} {cy - half} L {cx - half * 0.5} {cy} L {cx + half * 0.5} {cy + half}"
    return (f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def ic_projects(cx, cy, col=LABEL, sw=1.4):
    out = []
    for ox in (-9, 1):
        for oy in (-9, 1):
            out.append(rect(cx + ox, cy + oy, 8, 8, fill="none", stroke=col, sw=sw))
    return "".join(out)


def ic_calendar(cx, cy, col=LABEL, sw=1.4):
    return (rect(cx - 9, cy - 8, 18, 16, fill="none", stroke=col, sw=sw)
            + hairline(cx - 9, cy - 2, cx + 9, cy - 2, col, sw)
            + hairline(cx - 4, cy - 11, cx - 4, cy - 7, col, sw)
            + hairline(cx + 4, cy - 11, cx + 4, cy - 7, col, sw))


def ic_clock(cx, cy, col=LABEL, sw=1.4):
    return (f'<circle cx="{cx}" cy="{cy}" r="8.5" fill="none" stroke="{col}" '
            f'stroke-width="{sw}"/>'
            + hairline(cx, cy, cx, cy - 5, col, sw)
            + hairline(cx, cy, cx + 4, cy + 1.5, col, sw))


def ic_skills(cx, cy, col=LABEL, sw=1.4):
    return (f'<path d="M {cx} {cy-9} L {cx+2.6} {cy-2.6} L {cx+9} {cy} '
            f'L {cx+2.6} {cy+2.6} L {cx} {cy+9} L {cx-2.6} {cy+2.6} '
            f'L {cx-9} {cy} L {cx-2.6} {cy-2.6} Z" fill="none" '
            f'stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>')


def ic_newsletter(cx, cy, col=LABEL, sw=1.4):
    return (rect(cx - 9, cy - 7, 18, 14, fill="none", stroke=col, sw=sw)
            + f'<path d="M {cx-9} {cy-7} L {cx} {cy+1} L {cx+9} {cy-7}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>')


def ic_stats(cx, cy, col=LABEL, sw=1.4):
    return (hairline(cx - 8, cy + 8, cx - 8, cy + 2, col, sw)
            + hairline(cx - 2.5, cy + 8, cx - 2.5, cy - 3, col, sw)
            + hairline(cx + 3, cy + 8, cx + 3, cy - 8, col, sw)
            + hairline(cx + 8.5, cy + 8, cx + 8.5, cy - 1, col, sw)
            + hairline(cx - 10, cy + 8, cx + 10, cy + 8, col, sw))


def ic_settings(cx, cy, col=LABEL, sw=1.4):
    out = [f'<circle cx="{cx}" cy="{cy}" r="5.5" fill="none" stroke="{col}" '
           f'stroke-width="{sw}"/>',
           f'<circle cx="{cx}" cy="{cy}" r="2" fill="none" stroke="{col}" '
           f'stroke-width="{sw}"/>']
    for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
        out.append(hairline(cx + dx * 8, cy + dy * 8, cx + dx * 10, cy + dy * 10, col, sw))
    return "".join(out)


def ic_panel(cx, cy, col=LABEL, sw=1.4, open_=True):
    out = [rect(cx - 9, cy - 7, 18, 14, fill="none", stroke=col, sw=sw),
           hairline(cx - 2.5, cy - 7, cx - 2.5, cy + 7, col, sw)]
    if open_:
        out.append(ic_chevron(cx - 5.5, cy, col=col, sw=1.2, direction="left", half=2.6))
    else:
        out.append(ic_chevron(cx - 5.5, cy, col=col, sw=1.2, direction="right", half=2.6))
    return "".join(out)


def ic_grid(cx, cy, col=LABEL, sw=1.3, cell=4, gap=2):
    out = []
    total = cell * 3 + gap * 2
    x0 = cx - total / 2
    y0 = cy - total / 2
    for i in range(3):
        for j in range(3):
            out.append(rect(x0 + i * (cell + gap), y0 + j * (cell + gap), cell, cell,
                            fill="none", stroke=col, sw=sw))
    return "".join(out)


def ic_sun(cx, cy, col=LABEL, sw=1.3):
    out = [f'<circle cx="{cx}" cy="{cy}" r="4.2" fill="none" stroke="{col}" '
           f'stroke-width="{sw}"/>']
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7)):
        out.append(hairline(cx + dx * 6.6, cy + dy * 6.6, cx + dx * 8.6, cy + dy * 8.6, col, sw))
    return "".join(out)


def ic_lang(cx, cy, col=LABEL, sw=1.3):
    return (f'<circle cx="{cx}" cy="{cy}" r="8" fill="none" stroke="{col}" '
            f'stroke-width="{sw}"/>'
            + f'<ellipse cx="{cx}" cy="{cy}" rx="3.6" ry="8" fill="none" '
            f'stroke="{col}" stroke-width="{sw}"/>'
            + hairline(cx - 8, cy, cx + 8, cy, col, sw)
            + hairline(cx - 6.8, cy - 4, cx + 6.8, cy - 4, col, sw)
            + hairline(cx - 6.8, cy + 4, cx + 6.8, cy + 4, col, sw))


def ic_search(cx, cy, col=LABEL, sw=1.4, r=5.5):
    return (f'<circle cx="{cx - 1.5}" cy="{cy - 1.5}" r="{r}" fill="none" '
            f'stroke="{col}" stroke-width="{sw}"/>'
            + hairline(cx + 2.6, cy + 2.6, cx + 7, cy + 7, col, sw))


def ic_folder(cx, cy, col=LABEL, sw=1.3, open_=False):
    if open_:
        return (f'<path d="M {cx-8} {cy-6} H {cx-3} L {cx-1} {cy-3.8} H {cx+7} '
                f'V {cy+6} H {cx-8} Z" fill="none" stroke="{col}" '
                f'stroke-width="{sw}" stroke-linejoin="round"/>')
    return (f'<path d="M {cx-8} {cy-6} H {cx-3} L {cx-1} {cy-3.8} H {cx+8} '
            f'V {cy+6.5} H {cx-8} Z" fill="none" stroke="{col}" '
            f'stroke-width="{sw}" stroke-linejoin="round"/>')


def ic_file(cx, cy, col=LABEL, sw=1.3):
    return (f'<path d="M {cx-6} {cy-8} H {cx+1.5} L {cx+6} {cy-3.5} V {cy+8} '
            f'H {cx-6} Z" fill="none" stroke="{col}" stroke-width="{sw}" '
            f'stroke-linejoin="round"/>'
            + f'<path d="M {cx+1.5} {cy-8} V {cy-3.5} H {cx+6}" fill="none" '
            f'stroke="{col}" stroke-width="{sw}"/>')


def ic_refresh(cx, cy, col=LABEL, sw=1.4):
    return (f'<path d="M {cx+6} {cy-2} A 6.5 6.5 0 1 0 {cx+2} {cy+5.8}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" stroke-linecap="round"/>'
            + f'<path d="M {cx+6.6} {cy-6.6} L {cx+6} {cy-2} L {cx+1.6} {cy-2.6}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>')


def ic_branch(cx, cy, col=LABEL, sw=1.3):
    return (f'<circle cx="{cx-4.5}" cy="{cy+4.5}" r="2.2" fill="none" '
            f'stroke="{col}" stroke-width="{sw}"/>'
            + f'<circle cx="{cx+4.5}" cy="{cy-4.5}" r="2.2" fill="none" '
            f'stroke="{col}" stroke-width="{sw}"/>'
            + f'<path d="M {cx-4.5} {cy+2.3} V {cy-2.5} H {cx+2.3}" fill="none" '
            f'stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>')


def ic_archive(cx, cy, col=LABEL, sw=1.3):
    return (rect(cx - 7, cy - 3.5, 14, 9.5, fill="none", stroke=col, sw=sw)
            + hairline(cx - 9, cy - 6, cx + 9, cy - 6, col, sw)
            + hairline(cx - 2.5, cy + 1, cx + 2.5, cy + 1, col, sw))


def ic_bot(cx, cy, col=LABEL, sw=1.3):
    return (rect(cx - 8, cy - 6, 16, 12, fill="none", stroke=col, sw=sw)
            + hairline(cx, cy - 6, cx, cy - 9.5, col, sw)
            + f'<circle cx="{cx}" cy="{cy-10.5}" r="1.4" fill="{col}"/>'
            + f'<circle cx="{cx-3.5}" cy="{cy-0.5}" r="1.2" fill="{col}"/>'
            + f'<circle cx="{cx+3.5}" cy="{cy-0.5}" r="1.2" fill="{col}"/>'
            + hairline(cx - 3.5, cy + 3, cx + 3.5, cy + 3, col, sw))


def ic_send(cx, cy, col=INK, sw=1.6):
    return (hairline(cx, cy + 6, cx, cy - 6, col, sw)
            + f'<path d="M {cx-4.5} {cy-1.5} L {cx} {cy-6} L {cx+4.5} {cy-1.5}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>')


def ic_check(cx, cy, col=MINT, sw=1.5):
    return (f'<path d="M {cx-4.5} {cy} L {cx-1.2} {cy+3.4} L {cx+5} {cy-3.6}" '
            f'fill="none" stroke="{col}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def ic_git_mark(cx, cy, col=AMBER, sw=1.4, added=False):
    if added:
        return ic_plus(cx, cy, col=col, sw=sw, half=4)
    return (hairline(cx - 5, cy, cx + 5, cy, col, sw)
            + hairline(cx, cy - 5, cx, cy + 5, col, sw))
