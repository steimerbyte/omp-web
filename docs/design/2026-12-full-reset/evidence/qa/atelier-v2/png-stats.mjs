// Independent PNG inspector for the Atelier v2 QA validator (Item #114).
// Parses IHDR for dimensions and uses sharp (repo node_modules) to decode raw pixels
// and compute non-blank / variance / brightness statistics. Standalone copy; does not
// touch or import from the builder's concept directory.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../../../..');
const require = createRequire(path.join(repoRoot, 'package.json'));
let sharp = null;
try {
  sharp = require('sharp');
} catch (e) {
  sharp = null;
}

export async function analyzePng(file) {
  const out = { file: path.basename(file), path: file, exists: false, error: null };
  let buf;
  try {
    buf = fs.readFileSync(file);
  } catch (e) {
    out.error = `read: ${e.message}`;
    return out;
  }
  out.exists = true;
  out.bytes = buf.length;
  const sig = buf.length >= 24 ? buf.subarray(0, 8).toString('hex') : '';
  if (sig !== '89504e470d0a1a0a') {
    out.error = 'not a PNG (bad signature)';
    return out;
  }
  out.width = buf.readUInt32BE(16);
  out.height = buf.readUInt32BE(20);
  out.bitDepth = buf[24];
  out.colorType = buf[25];
  out.pngValidHeader = out.width > 0 && out.height > 0;

  if (!sharp) {
    out.error = 'sharp not available; pixel stats skipped';
    return out;
  }
  try {
    const meta = await sharp(buf, { limitInputPixels: false }).metadata();
    out.metaWidth = meta.width;
    out.metaHeight = meta.height;
    out.metaFormat = meta.format;
    out.metaSpace = meta.space;
    out.hasAlpha = !!meta.hasAlpha;
    const { data, info } = await sharp(buf, { limitInputPixels: false })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const w = info.width;
    const h = info.height;
    const channels = info.channels;
    const stride = Math.max(1, Math.floor(Math.sqrt((w * h) / 60000))); // sample ~60k px max
    let n = 0;
    let sumL = 0;
    let sumL2 = 0;
    let sumR = 0, sumR2 = 0, sumG = 0, sumG2 = 0, sumB = 0, sumB2 = 0;
    let white = 0, black = 0;
    const colorCounts = new Map();
    let edgeSum = 0, edgeN = 0;
    let prevRowL = null;
    for (let y = 0; y < h; y += stride) {
      let prevL = null;
      for (let x = 0; x < w; x += stride) {
        const i = (y * w + x) * channels;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        n++;
        sumL += l; sumL2 += l * l;
        sumR += r; sumR2 += r * r;
        sumG += g; sumG2 += g * g;
        sumB += b; sumB2 += b * b;
        if (r >= 250 && g >= 250 && b >= 250) white++;
        if (r <= 5 && g <= 5 && b <= 5) black++;
        const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
        colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
        if (prevL !== null) { edgeSum += Math.abs(l - prevL) > 10 ? 1 : 0; edgeN++; }
        prevL = l;
      }
    }
    let vEdge = 0, vN = 0;
    let lastRow = null;
    for (let y = 0; y < h; y += stride * 2) {
      const row = [];
      for (let x = 0; x < w; x += stride * 2) {
        const i = (y * w + x) * channels;
        row.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
      }
      if (lastRow) {
        for (let k = 0; k < row.length; k++) { vEdge += Math.abs(row[k] - lastRow[k]) > 10 ? 1 : 0; vN++; }
      }
      lastRow = row;
    }
    const meanL = sumL / n;
    const varL = Math.max(0, sumL2 / n - meanL * meanL);
    const std = (s, s2) => Math.sqrt(Math.max(0, s2 / n - (s / n) * (s / n)));
    let maxCount = 0;
    for (const c of colorCounts.values()) if (c > maxCount) maxCount = c;
    out.meanLum = +meanL.toFixed(1);
    out.stddevLum = +Math.sqrt(varL).toFixed(1);
    out.stddevRGB = +((std(sumR, sumR2) + std(sumG, sumG2) + std(sumB, sumB2)) / 3).toFixed(1);
    out.uniqueQuantColors = colorCounts.size;
    out.dominantShare = +(maxCount / n).toFixed(3);
    out.whiteShare = +(white / n).toFixed(3);
    out.blackShare = +(black / n).toFixed(3);
    out.edgeRate = +(((edgeSum / Math.max(1, edgeN)) + (vEdge / Math.max(1, vN))) / 2).toFixed(3);
    out.sampledPixels = n;
    out.blank = out.stddevLum < 2.5 || out.uniqueQuantColors < 4 || out.dominantShare > 0.992;
    out.blankReason = out.blank
      ? `stddevLum=${out.stddevLum}, uniqueColors=${out.uniqueQuantColors}, dominantShare=${out.dominantShare}`
      : null;
  } catch (e) {
    out.error = `decode: ${e.message}`;
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const f of process.argv.slice(2)) {
    analyzePng(f).then((r) => console.log(JSON.stringify(r)));
  }
}
