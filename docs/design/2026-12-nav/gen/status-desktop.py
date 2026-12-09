#!/usr/bin/env python3
"""status-desktop.svg — D4: the Status chip open.

1440x900. Same shell as D1, status chip toggled: one panel with SYSTEM
(CPU/RAM/GPU with mint bars) and SESSION (tokens, cost, context), 44 px rows,
tabular mono values (decision E).
"""
from _navdesk import DARK, compose, write_svg

write_svg("status-desktop", compose(DARK, status=True))
