#!/usr/bin/env python3
"""projects-desktop.svg — D2: the Projects view inside the same shell.

1440x900. Identical rail, header slots and status chip; the middle column is a
mono table with hairlines, the sidebar's PROJECTS section is expanded
(decision D, one scroll). Rail: Projects is the active destination.
"""
from _navdesk import DARK, compose, write_svg

write_svg("projects-desktop", compose(DARK, projects=True))
