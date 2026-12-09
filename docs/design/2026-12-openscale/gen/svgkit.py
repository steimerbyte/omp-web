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
