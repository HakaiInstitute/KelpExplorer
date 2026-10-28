#!/usr/bin/env node
/**
 * Report how far each single-value dataset's significant trends change across a
 * range, to choose its `trendMax` in DATASETS.
 *
 * The trend map colours a hexagon by its fitted change across the range (% of its
 * mean area). Unlike %/yr, that stays about the same however many years the range
 * spans, so one max per dataset fits every range. For each range length the slider
 * allows, this fits every window with `annotateTrends` and prints percentiles of
 * |change| over the significant trends; pick a round number near the p95 column.
 *
 * Usage:
 *   node scripts/fit-trend-max.mjs                       # every loaded single-value dataset
 *   node scripts/fit-trend-max.mjs path/to/file.geojson  # one file, e.g. from another branch
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createServer } from 'vite';

// src/ uses extensionless imports, so load it through Vite as the app does
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const load = (path) => vite.ssrLoadModule(path);
const { extractYearCoverage } = await load('/src/utils/datasetYears.js');
const { DATASETS } = await load('/src/utils/dataSources.js');
const { MIN_TREND_YEARS } = await load('/src/utils/trend.js');
const { annotateTrends, TREND_PROPS } = await load('/src/utils/trendMap.js');

const quantile = (sorted, p) => sorted[Math.floor(p * (sorted.length - 1))] ?? NaN;
const fmt = (value) => value.toFixed(0).padStart(6);

function report(path, trendMax) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const { years } = extractYearCoverage(data);
  const [first, last] = [years[0], years.at(-1)];
  console.log(`\n${path}: ${data.features.length} hexagons, ${first}–${last}`);
  if (trendMax) console.log(`trendMax in DATASETS: ${trendMax}`);
  console.log('years  ranges  trends    p50    p90    p95    p99  clamped');

  const pooled = [];
  for (let span = MIN_TREND_YEARS; span <= last - first + 1; span++) {
    const changes = [];
    for (let start = first; start + span - 1 <= last; start++) {
      const range = years.filter((year) => year >= start && year <= start + span - 1);
      annotateTrends(data.features, range);
      data.features.forEach(({ properties }) => {
        const status = properties[TREND_PROPS.status];
        if (status === 'increasing' || status === 'decreasing') {
          changes.push(Math.abs(properties[TREND_PROPS.change]));
        }
      });
    }
    changes.sort((a, b) => a - b);
    pooled.push(...changes);
    const clamped = trendMax ? changes.filter((c) => c > trendMax).length / changes.length : NaN;
    console.log(
      `${String(span).padStart(5)} ${String(last - first + 2 - span).padStart(7)} ${String(changes.length).padStart(7)}` +
        `${fmt(quantile(changes, 0.5))} ${fmt(quantile(changes, 0.9))} ${fmt(quantile(changes, 0.95))} ${fmt(quantile(changes, 0.99))}` +
        `${trendMax ? `${(100 * clamped).toFixed(0).padStart(8)}%` : ''}`
    );
  }
  pooled.sort((a, b) => a - b);
  console.log(`every range: p50 ${fmt(quantile(pooled, 0.5))}, p95 ${fmt(quantile(pooled, 0.95))}`);
}

const files = process.argv.slice(2);
if (files.length) {
  files.forEach((path) => report(path));
} else {
  Object.values(DATASETS)
    .filter((dataset) => dataset.kind === 'single' && dataset.file)
    .forEach((dataset) => report(join('public', dataset.file), dataset.trendMax));
}
await vite.close();
