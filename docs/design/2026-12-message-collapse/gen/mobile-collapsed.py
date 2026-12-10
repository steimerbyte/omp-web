#!/usr/bin/env python3
"""mobile-collapsed.svg — M1: chat 390, history head collapsed."""
from _chat import compose_mobile, write_svg, MOBILE_W, MOBILE_H
write_svg("mobile-collapsed", compose_mobile(False), MOBILE_W, MOBILE_H)
