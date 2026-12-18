#!/usr/bin/env python3
"""Richtung A — „Leitstand“ (empfohlen).

Rail 56 px (bg-panel) + Sidebar 288 px (bg) + Chat. Desktop 1440/1024,
Portrait 1080×1920 als Overlay 320 px neben der Rail, Mobil 390×844 als
Drawer 340 px; Dark für alle vier Viewports, Light für alle vier, plus
eingeklappter Desktop (nur Rail, Toggle zeigt „öffnen“).
"""
from _workbench import compose_a, write_svg

SCREENS = [
    ("a-1440x900", "dark", 1440, 900, {}),
    ("a-1024x768", "dark", 1024, 768, {}),
    ("a-1080x1920", "dark", 1080, 1920, {}),
    ("a-390x844", "dark", 390, 844, {}),
    ("a-light-1440x900", "light", 1440, 900, {}),
    ("a-light-1024x768", "light", 1024, 768, {}),
    ("a-light-1080x1920", "light", 1080, 1920, {}),
    ("a-light-390x844", "light", 390, 844, {}),
    ("a-collapsed-1440x900", "dark", 1440, 900, {"collapsed": True}),
    ("a-explorer-open-1440x900", "dark", 1440, 900, {"explorer_open": True}),
]

for name, theme, W, H, kw in SCREENS:
    write_svg(name, compose_a(theme, W, H, **kw), W, H)
