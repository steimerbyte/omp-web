#!/usr/bin/env python3
"""session-menu-desktop.svg — D3: the "⋯" session menu open.

1440x900. Same shell as D1 with the header's overflow menu open: six 44 px
rows replace the former FULL HISTORY … SYSTEM buttons (decision B). The
trigger keeps an accent border while open; the destructive archive row is
separated by a stronger hairline.
"""
from _navdesk import DARK, compose, write_svg

write_svg("session-menu-desktop", compose(DARK, menu=True))
