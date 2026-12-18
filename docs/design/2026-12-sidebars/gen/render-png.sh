#!/usr/bin/env bash
# Renders every svg/*.svg to png/<name>@2x.png with rsvg-convert -z 2,
# sequentially (one job). Global build slot: run under flock:
#   flock /tmp/omp-global-build.lock -c 'bash gen/render-png.sh'
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p png
for svg in svg/*.svg; do
  [ -f "$svg" ] || continue
  base="$(basename "$svg" .svg)"
  rsvg-convert -z 2 "$svg" -o "png/${base}@2x.png"
  echo "png/${base}@2x.png"
done
echo "--- IHDR check (PNG must be 2x the SVG viewBox) ---"
python3 - <<'PY'
import glob, os, re, struct, sys
bad = 0
for svg in sorted(glob.glob("svg/*.svg")):
    base = os.path.basename(svg)[:-4]
    head = open(svg, encoding="utf-8").read(400)
    m = re.search(r'viewBox="0 0 (\d+) (\d+)"', head)
    vw, vh = int(m.group(1)), int(m.group(2))
    png = f"png/{base}@2x.png"
    d = open(png, "rb").read(33)
    if d[:8] != b"\x89PNG\r\n\x1a\n":
        print(f"BAD SIG {png}")
        bad += 1
        continue
    w, h = struct.unpack(">II", d[16:24])
    ok = (w, h) == (2 * vw, 2 * vh)
    if not ok:
        bad += 1
    print(f"{png} {w}x{h} viewBox {vw}x{vh} {'OK' if ok else 'MISMATCH'}")
print(f"--- {len(glob.glob('svg/*.svg'))} SVGs / {len(glob.glob('png/*@2x.png'))} PNGs, {bad} mismatches ---")
sys.exit(1 if bad else 0)
PY
