#!/usr/bin/env python3
"""sidebar-collapsed-desktop.svg — D5: sidebar collapsed, chat at full width.

1440x900. Only the 48 px rail and the chat column; the header's left toggle is
the way back, the transcript sits in a centred measure and the wafer leaks at
the right frame edge.
"""
from _navdesk import DARK, compose, write_svg

write_svg("sidebar-collapsed-desktop", compose(DARK, collapsed=True))
