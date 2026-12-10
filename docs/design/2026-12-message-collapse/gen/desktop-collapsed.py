#!/usr/bin/env python3
"""desktop-collapsed.svg — D1: chat desktop, history head collapsed."""
from _chat import compose_desktop, write_svg
write_svg("desktop-collapsed", compose_desktop(False))
