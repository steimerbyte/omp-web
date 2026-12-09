#!/usr/bin/env bash
# Renders all nav mockup SVGs to png/<screen>@2x.png via rsvg-convert.
# Run after the SVGs exist: bash docs/design/2026-12-nav/gen/render-png.sh
set -euo pipefail
cd "$(dirname "$0")/.."

for svg in *.svg; do
  [ -f "$svg" ] || continue
  name="${svg%.svg}"
  rsvg-convert -z 2 "$svg" -o "png/${name}@2x.png"
  echo "png/${name}@2x.png"
done

echo "---"
for f in png/*@2x.png; do
  python3 -c "
import struct
d = open('$f','rb').read(33)
w, h = struct.unpack('>II', d[16:24])
print(f'$f {w}x{h}')
"
done