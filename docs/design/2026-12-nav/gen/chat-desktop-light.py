#!/usr/bin/env python3
"""chat-desktop-light.svg — D1 in noctalia-light.

1440x900. Same structure as chat-desktop.svg with the light tokens from
app/globals.css :root: --bg #dcddea, --bg-panel #cfd2e4, --accent #5058b1,
--text #292b45; hairlines at rgba(41,43,69,0.12) (#292b451f), strong borders
--border-strong #8b91b5.
"""
from _navdesk import LIGHT, compose, write_svg

write_svg("chat-desktop-light", compose(LIGHT))
