#!/usr/bin/env python3
"""mobile-expanded.svg — M2: chat 390, history head expanded."""
from _chat import compose_mobile, write_svg, MOBILE_W, MOBILE_H
write_svg("mobile-expanded", compose_mobile(True), MOBILE_W, MOBILE_H)
