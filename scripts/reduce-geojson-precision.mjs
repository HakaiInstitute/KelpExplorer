#!/usr/bin/env node
/**
 * Trim excess coordinate precision from the GeoJSON files in public/.
 *
 * The exported data carries 14-17 decimal places (~nanometre precision) on every
 * coordinate, which dominates file size: Planet's 8,405 hexagons ship as 8 MB even
 * though each feature has only 12 short properties. Six decimals is ~11 cm at this
 * latitude — far finer than the underlying imagery — and roughly halves the payload.
 *
 * Properties, feature order, ids and geometry structure are left untouched; only the
 * numeric precision of coordinates changes.
 *
 * Usage:
 *   node scripts/reduce-geojson-precision.mjs                 # report only (no writes)
 *   node scripts/reduce-geojson-precision.mjs --write         # rewrite files in place
 *   node scripts/reduce-geojson-precision.mjs --dp=5 --write  # custom precision
 *   node scripts/reduce-geojson-precision.mjs public/a.geojson --write
 */

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const PUBLIC_DIR = 'public';
const MIN_BYTES = 256 * 1024; // Skip small files; the win isn't worth the churn

const args = process.argv.slice(2);
const write = args.includes('--write');
const dpArg = args.find((a) => a.startsWith('--dp='));
const dp = dpArg ? Number(dpArg.split('=')[1]) : 6;
const explicitFiles = args.filter((a) => !a.startsWith('--'));

if (!Number.isInteger(dp) || dp < 0 || dp > 15) {
  console.error(`Invalid --dp value: ${dp}. Expected an integer 0-15.`);
  process.exit(1);
}

/**
 * Round a coordinate array of any nesting depth in place.
 * @param {Array} coords Positions, or arrays of positions
 * @returns {Array} The same array, rounded
 */
const roundCoords = (coords) => {
  if (typeof coords[0] === 'number') {
    for (let i = 0; i < coords.length; i++) {
      // parseFloat(toFixed) keeps the shortest round-trippable representation,
      // avoiding the float artefacts that (x * 1e6) / 1e6 can introduce.
      if (typeof coords[i] === 'number') coords[i] = parseFloat(coords[i].toFixed(dp));
    }
    return coords;
  }
  for (const child of coords) if (Array.isArray(child)) roundCoords(child);
  return coords;
};

/**
 * Round every coordinate in a geometry, recursing into GeometryCollections.
 * @param {Object} geometry GeoJSON geometry
 */
const roundGeometry = (geometry) => {
  if (!geometry) return;
  if (Array.isArray(geometry.geometries)) {
    geometry.geometries.forEach(roundGeometry);
    return;
  }
  if (Array.isArray(geometry.coordinates)) roundCoords(geometry.coordinates);
};

const mb = (bytes) => (bytes / 1048576).toFixed(2);

const candidates = explicitFiles.length
  ? explicitFiles
  : readdirSync(PUBLIC_DIR)
      .filter((f) => f.endsWith('.geojson') || f.endsWith('.json'))
      .map((f) => join(PUBLIC_DIR, f))
      .filter((f) => statSync(f).size >= MIN_BYTES)
      .sort();

let totalBefore = 0;
let totalAfter = 0;
let totalGzBefore = 0;
let totalGzAfter = 0;
const rows = [];

for (const file of candidates) {
  const raw = readFileSync(file, 'utf8');
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    console.warn(`skip (not valid JSON): ${file}`);
    continue;
  }

  if (json?.type !== 'FeatureCollection' || !Array.isArray(json.features)) {
    console.warn(`skip (not a FeatureCollection): ${file}`);
    continue;
  }

  for (const feature of json.features) roundGeometry(feature.geometry);

  const out = JSON.stringify(json);
  const before = Buffer.byteLength(raw);
  const after = Buffer.byteLength(out);
  const gzBefore = gzipSync(raw, { level: 6 }).length;
  const gzAfter = gzipSync(out, { level: 6 }).length;

  totalBefore += before;
  totalAfter += after;
  totalGzBefore += gzBefore;
  totalGzAfter += gzAfter;

  rows.push({
    file: file.replace(`${PUBLIC_DIR}/`, ''),
    features: json.features.length,
    before,
    after,
    gzBefore,
    gzAfter,
  });

  if (write && after < before) writeFileSync(file, out);
}

if (!rows.length) {
  console.log('No FeatureCollection files matched.');
  process.exit(0);
}

console.log(`\nCoordinate precision -> ${dp} dp  (${write ? 'WRITING' : 'dry run'})\n`);
console.log(
  `${'file'.padEnd(48)} ${'feats'.padStart(6)} ${'raw'.padStart(14)} ${'gzip'.padStart(14)}`
);
for (const r of rows) {
  const rawCol = `${mb(r.before)}→${mb(r.after)}M`;
  const gzCol = `${mb(r.gzBefore)}→${mb(r.gzAfter)}M`;
  console.log(
    `${r.file.slice(0, 48).padEnd(48)} ${String(r.features).padStart(6)} ${rawCol.padStart(14)} ${gzCol.padStart(14)}`
  );
}

const pct = (a, b) => (a ? (((a - b) / a) * 100).toFixed(1) : '0.0');
console.log(
  `\ntotal raw:  ${mb(totalBefore)}M → ${mb(totalAfter)}M  (-${pct(totalBefore, totalAfter)}%)`
);
console.log(
  `total gzip: ${mb(totalGzBefore)}M → ${mb(totalGzAfter)}M  (-${pct(totalGzBefore, totalGzAfter)}%)`
);

if (!write) console.log('\nNothing written. Re-run with --write to apply.');
