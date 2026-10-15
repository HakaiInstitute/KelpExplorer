import { describe, expect, it } from 'vitest';

import {
  extractYearCoverage,
  formatYearRange,
  mergeCoverage,
  speciesRecords,
  yearTicks,
} from './datasetYears';

const featureCollection = (...propertySets) => ({
  type: 'FeatureCollection',
  features: propertySets.map((properties) => ({ type: 'Feature', properties })),
});

describe('extractYearCoverage', () => {
  it('reads years off single-value properties', () => {
    const coverage = extractYearCoverage(
      featureCollection({ nKelp_Sum_2021: 5, nKelp_Sum_2022: 0, GRID_ID: 'A' })
    );
    expect(coverage.years).toEqual([2021, 2022]);
    expect(coverage.firstYear).toBe(2021);
    expect(coverage.lastYear).toBe(2022);
    expect(coverage.species).toEqual([]);
  });

  it('reads species off suffixed properties', () => {
    const coverage = extractYearCoverage(
      featureCollection({ nKelp_Sum_2020_Nereo: 1, nKelp_Sum_2020_Macro: 2 })
    );
    expect(coverage.years).toEqual([2020]);
    expect(coverage.species).toEqual(['Macro', 'Nereo']);
  });

  it('unions keys across features, since property sets vary', () => {
    const coverage = extractYearCoverage(
      featureCollection(
        { nKelp_Sum_2018_Macro: 1 },
        { nKelp_Sum_2016_Nereo: 1 },
        { nKelp_Sum_2018_Macro: 2, nKelp_Sum_2017_Macro: 3 }
      )
    );
    expect(coverage.years).toEqual([2016, 2017, 2018]);
    expect(coverage.species).toEqual(['Macro', 'Nereo']);
  });

  it('ignores properties that are not year columns', () => {
    const coverage = extractYearCoverage(
      featureCollection({ siteName: 'X', nKelp_Sum_20: 1, nKelp_Mean_2020: 1, area_2020: 1 })
    );
    expect(coverage.years).toEqual([]);
    expect(coverage.firstYear).toBeNull();
  });

  it('is null-safe', () => {
    const empty = { years: [], firstYear: null, lastYear: null, species: [] };
    expect(extractYearCoverage(null)).toEqual(empty);
    expect(extractYearCoverage(undefined)).toEqual(empty);
    expect(extractYearCoverage({})).toEqual(empty);
    expect(extractYearCoverage({ features: [null, { properties: null }] })).toEqual(empty);
  });
});

describe('yearTicks', () => {
  it.each([
    [1984, 2025, [1984, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]],
    [1985, 2024, [1985, 1989, 1994, 1999, 2004, 2009, 2014, 2019, 2024]],
    [2015, 2025, [2015, 2017, 2019, 2021, 2023, 2025]],
    [2020, 2024, [2020, 2021, 2022, 2023, 2024]],
    [2021, 2025, [2021, 2022, 2023, 2024, 2025]],
  ])('spans %i-%i', (firstYear, lastYear, expected) => {
    expect(yearTicks(firstYear, lastYear)).toEqual(expected);
  });

  it('includes both bounds and keeps the slack in the leading gap', () => {
    for (let lastYear = 1990; lastYear <= 2030; lastYear++) {
      const ticks = yearTicks(1985, lastYear);
      expect(ticks[0]).toBe(1985);
      expect(ticks[ticks.length - 1]).toBe(lastYear);
      expect(ticks.length).toBeLessThanOrEqual(9);

      const [leadingGap, ...tailGaps] = ticks.slice(1).map((year, i) => year - ticks[i]);
      if (tailGaps.length) {
        const step = tailGaps[0];
        // Every gap after the first is one uniform step
        expect(new Set(tailGaps).size).toBe(1);
        // Only the leading gap absorbs slack: at most a step over, and since a
        // crowding tick is dropped rather than kept, never tight against 1985
        expect(leadingGap).toBeLessThanOrEqual(step + 1);
        expect(leadingGap).toBeGreaterThanOrEqual(Math.min(2, step));
      }
    }
  });

  it('never crowds a label against lastYear', () => {
    const ticks = yearTicks(1985, 2026);
    expect(ticks).not.toContain(2025);
    expect(ticks[ticks.length - 1]).toBe(2026);
  });

  it('honours maxTicks', () => {
    expect(yearTicks(1985, 2024, 5).length).toBeLessThanOrEqual(5);
  });

  it('handles null and degenerate bounds', () => {
    expect(yearTicks(null, 2024)).toEqual([]);
    expect(yearTicks(2024, null)).toEqual([]);
    expect(yearTicks(2020, 2020)).toEqual([2020]);
    expect(yearTicks(2024, 2020)).toEqual([2024]);
  });
});

describe('mergeCoverage', () => {
  it('takes the widest span across coverages', () => {
    expect(
      mergeCoverage([
        { firstYear: 2015, lastYear: 2025 },
        { firstYear: 1985, lastYear: 2024 },
        { firstYear: 2020, lastYear: 2024 },
      ])
    ).toEqual({ firstYear: 1985, lastYear: 2025 });
  });

  it('skips null and empty entries', () => {
    expect(
      mergeCoverage([null, undefined, { firstYear: null, lastYear: null }, { firstYear: 2021 }])
    ).toEqual({ firstYear: 2021, lastYear: null });
  });

  it('returns null bounds for nothing to merge', () => {
    expect(mergeCoverage([])).toEqual({ firstYear: null, lastYear: null });
    expect(mergeCoverage(null)).toEqual({ firstYear: null, lastYear: null });
  });
});

describe('formatYearRange', () => {
  const coverage = { firstYear: 1985, lastYear: 2024 };

  it('renders each call site style', () => {
    expect(formatYearRange(coverage)).toBe('1985–2024');
    expect(formatYearRange(coverage, 'dash')).toBe('1985–2024');
    expect(formatYearRange(coverage, 'parens')).toBe('(1985 - 2024)');
    expect(formatYearRange(coverage, 'prose')).toBe('1985 to 2024');
  });

  it('collapses a single-year range', () => {
    expect(formatYearRange({ firstYear: 2024, lastYear: 2024 })).toBe('2024');
    expect(formatYearRange({ firstYear: 2024, lastYear: 2024 }, 'parens')).toBe('(2024)');
  });

  it('returns an empty string without bounds', () => {
    expect(formatYearRange(null)).toBe('');
    expect(formatYearRange({ firstYear: null, lastYear: null })).toBe('');
    expect(formatYearRange({ firstYear: 1985, lastYear: null }, 'prose')).toBe('');
  });
});

describe('speciesRecords', () => {
  const coverage = { years: [2023, 2024], species: ['Macro', 'Nereo'] };

  it('keeps zeros and drops unsurveyed values', () => {
    const records = speciesRecords(
      { nKelp_Sum_2023_Macro: 0, nKelp_Sum_2023_Nereo: null, nKelp_Sum_2024_Nereo: 12 },
      coverage
    );

    expect(records).toEqual([
      { year: 2023, species: 'Macro', avg_area: 0 },
      { year: 2024, species: 'Nereo', avg_area: 12 },
    ]);
  });

  it('is empty without properties or coverage', () => {
    expect(speciesRecords(null, coverage)).toEqual([]);
    expect(speciesRecords({}, null)).toEqual([]);
  });
});
