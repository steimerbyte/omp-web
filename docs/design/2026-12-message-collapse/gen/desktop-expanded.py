#!/usr/bin/env python3
"""desktop-expanded.svg — D2: chat desktop, history head expanded."""
from _chat import compose_desktop, write_svg
write_svg("desktop-expanded", compose_desktop(True))
