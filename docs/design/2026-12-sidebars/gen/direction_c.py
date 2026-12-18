#!/usr/bin/env python3
"""Richtung C — „Werkhalle“ (Label-Rail + Split-Pane-Sidebar).

Label-Rail 72 px (Icon + Mono-Label, 64-px-Ziele), Sidebar 320 px mit
Such-Button und zwei Panes (Sessions oben, Explorer unten, 4-px-Splitter bei
~36 % Explorer-Höhe). Dark für alle vier Viewports, Light für 1440×900.
"""
from _workbench import compose_c, write_svg

SCREENS = [
    ("c-1440x900", "dark", 1440, 900),
    ("c-1024x768", "dark", 1024, 768),
    ("c-1080x1920", "dark", 1080, 1920),
    ("c-390x844", "dark", 390, 844),
    ("c-light-1440x900", "light", 1440, 900),
]

for name, theme, W, H in SCREENS:
    write_svg(name, compose_c(theme, W, H), W, H)
