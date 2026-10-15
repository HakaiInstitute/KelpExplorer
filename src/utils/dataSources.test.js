import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { extractYearCoverage } from './datasetYears';
import { DATASETS, DEFAULT_DATA_YEARS } from './dataSources';

const readDataset = (file) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../public/${file}`, import.meta.url)), 'utf8'));

const withFile = Object.entries(DATASETS).filter(([, dataset]) => dataset.file);

describe('DATASETS fallbacks', () => {
  // Guard: the fallbacks are only a safety net if they still match the data
  it.each(withFile)('%s matches the years in its file', (_id, dataset) => {
    const coverage = extractYearCoverage(readDataset(dataset.file));

    expect(coverage.firstYear).toBe(dataset.fallbackYears.firstYear);
    expect(coverage.lastYear).toBe(dataset.fallbackYears.lastYear);

    if (dataset.kind === 'species') {
      expect(coverage.species).toEqual(dataset.fallbackSpecies);
    } else {
      expect(coverage.species).toEqual([]);
    }
  });

  it('declares a fallback range for every dataset', () => {
    Object.entries(DATASETS).forEach(([id, dataset]) => {
      expect(dataset.fallbackYears.firstYear, id).toBeLessThanOrEqual(
        dataset.fallbackYears.lastYear
      );
      expect(dataset.sourceId, id).toMatch(/-hexagons$/);
    });
  });
});

describe('DEFAULT_DATA_YEARS', () => {
  it('is shaped like the runtime dataYears', () => {
    expect(Object.keys(DEFAULT_DATA_YEARS)).toEqual(Object.keys(DATASETS));

    Object.entries(DEFAULT_DATA_YEARS).forEach(([id, entry]) => {
      const { firstYear, lastYear } = DATASETS[id].fallbackYears;

      expect(entry.firstYear, id).toBe(firstYear);
      expect(entry.lastYear, id).toBe(lastYear);
      expect(entry.species, id).toEqual(DATASETS[id].fallbackSpecies ?? []);
      // Seeded years span the fallback range, so pre-load consumers can iterate
      expect(entry.years[0], id).toBe(firstYear);
      expect(entry.years[entry.years.length - 1], id).toBe(lastYear);
      expect(entry.years.length, id).toBe(lastYear - firstYear + 1);
    });
  });
});
