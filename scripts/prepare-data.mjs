#!/usr/bin/env node
/**
 * Write each dataset's shipped file: its source in data/, trimmed to what the
 * app reads and gzipped into public/ (see src/utils/datasetFile.js). Runs before
 * `dev` and `build`; the outputs are not committed.
 *
 * Fails if trimming changes a file's years or species, since the app derives its
 * coverage from the property names.
 *
 * Usage:
 *   node scripts/prepare-data.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { createServer } from 'vite';

// src/ uses extensionless imports, so load it through Vite as the app does
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const load = (path) => vite.ssrLoadModule(path);
const { DATASETS } = await load('/src/utils/dataSources.js');
const { extractYearCoverage } = await load('/src/utils/datasetYears.js');
const { prepareDataset, shippedFile } = await load('/src/utils/datasetFile.js');
await vite.close();

const mb = (bytes) => `${(bytes / 1e6).toFixed(2)} MB`.padStart(9);

Object.values(DATASETS)
  .filter((dataset) => dataset.file)
  .forEach(({ file, labelField }) => {
    const sourceText = readFileSync(join('data', file), 'utf8');
    const source = JSON.parse(sourceText);
    const prepared = prepareDataset(source, { labelField });

    const before = JSON.stringify(extractYearCoverage(source));
    const after = JSON.stringify(extractYearCoverage(prepared));
    if (before !== after) {
      throw new Error(`${file}: trimming changed its coverage\n  ${before}\n  ${after}`);
    }

    const json = JSON.stringify(prepared);
    const gzipped = gzipSync(json, { level: 9 });
    writeFileSync(join('public', shippedFile(file)), gzipped);

    console.log(
      `${shippedFile(file).padEnd(50)}${mb(sourceText.length)} →${mb(json.length)} →${mb(gzipped.length)} gz`
    );
  });
