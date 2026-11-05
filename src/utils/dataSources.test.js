import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { extractYearCoverage } from './datasetYears';
import {
  aoiTitle,
  DATASET_SERIES,
  DATASETS,
  DEFAULT_DATA_YEARS,
  LOADED_DATASETS,
} from './dataSources';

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

describe('DATASETS descriptors', () => {
  // Guard: everything that loops over DATASETS relies on these being present
  it.each(Object.entries(DATASETS))('%s is complete', (_id, dataset) => {
    ['name', 'label', 'popupTitle', 'panelTitle'].forEach((field) =>
      expect(dataset[field], field).toEqual(expect.any(String))
    );
    expect(['single', 'species']).toContain(dataset.kind);
    expect(dataset.priority).toEqual(expect.any(Number));
    expect(dataset.color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(dataset.popup.accent).toMatch(/^#[0-9a-f]{6}$/i);
    expect(dataset.popup.bg).toMatch(/^#[0-9a-f]{6}$/i);
    if (dataset.kind === 'single') expect(dataset.trendMax).toBeGreaterThan(0);
  });

  it('gives every dataset its own source id', () => {
    const sourceIds = Object.values(DATASETS).map((d) => d.sourceId);
    expect(new Set(sourceIds).size).toBe(sourceIds.length);
  });

  it('loads exactly the datasets that ship a file and are not hidden', () => {
    expect(LOADED_DATASETS).toEqual(
      withFile.filter(([, dataset]) => !dataset.hidden).map(([id]) => id)
    );
    expect(DATASET_SERIES.map((s) => s.key)).toEqual(LOADED_DATASETS);
  });

  it('titles AOI sections by kind', () => {
    expect(aoiTitle('planet')).toBe('Planet Satellite');
    expect(aoiTitle('drone')).toBe('Drone Survey');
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
