#!/usr/bin/env python3
"""chat-desktop.svg — D1: Rail + Sidebar + Header + Transcript + Composer.

1440x900. Core desktop screen. Decisions B/C/D/E are visible: two header
actions plus the "⋯" menu, a 48 px rail with tooltip and mint active edge,
one sidebar scroll with sticky mono sections, and the status chip right.
"""
from _navdesk import DARK, compose, write_svg

write_svg("chat-desktop", compose(DARK))
