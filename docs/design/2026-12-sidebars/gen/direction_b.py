#!/usr/bin/env python3
"""Richtung B — „Ein Blatt“ (eine linke Spalte, Tabs).

Eine Spalte 296 px (bg) ohne Rail: Kopfstreifen 48 px mit π, „Ansichten“,
Collapse; Tabs Chats | Dateien; Workspace-Kopf, Suche, ein Scroll. Dark für
alle vier Viewports, Light für 1440×900.
"""
from _workbench import compose_b, write_svg

SCREENS = [
    ("b-1440x900", "dark", 1440, 900),
    ("b-1024x768", "dark", 1024, 768),
    ("b-1080x1920", "dark", 1080, 1920),
    ("b-390x844", "dark", 390, 844),
    ("b-light-1440x900", "light", 1440, 900),
]

for name, theme, W, H in SCREENS:
    write_svg(name, compose_b(theme, W, H), W, H)
