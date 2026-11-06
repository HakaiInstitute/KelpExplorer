import { describe, expect, it } from 'vitest';

import { resolveMapMode } from './mapModes';
import {
  annotateStatusBaselines,
  percentileRank,
  referenceBaseline,
  referencePeriod,
  referenceYears,
  STATUS_CATEGORIES,
  STATUS_PROPS,
  statusPercent,
  statusScore,
  statusScoreKey,
  supportsStatusMap,
  yearStatus,
} from './statusMap';
import { applyMapUrlState, parseMapUrlState } from './urlState';

const YEARS = [2008, 2009, 2010, 2011, 2012, 2013];

const props = (values) =>
  Object.fromEntries(YEARS.map((year, i) => [`nKelp_Sum_${year}`, values[i]]));

const landsat = { firstYear: 1984, lastYear: 2025, years: [] };
for (let year = 1984; year <= 2025; year++) landsat.years.push(year);
const planet = {
  firstYear: 2020,
  lastYear: 2026,
  years: [2020, 2021, 2022, 2023, 2024, 2025, 2026],
};

describe('referenceBaseline', () => {
  it('is the median of the observed reference years', () => {
    expect(referenceBaseline(props([100, 300, 200, 400, 0, 500]), YEARS)).toMatchObject({
      median: 250,
      years: 6,
      baseline: 'kelp',
    });
  });

  it('skips unsurveyed years but counts zeros', () => {
    expect(referenceBaseline(props([100, null, 200, 0, 300, 400]), YEARS).median).toBe(200);
  });

  it('marks kelp present in fewer than half the years as ephemeral', () => {
    expect(referenceBaseline(props([0, 0, 0, 0, 100, 200]), YEARS)).toMatchObject({
      median: null,
      years: 6,
      baseline: 'ephemeral',
    });
  });

  it('needs enough reference years', () => {
    expect(referenceBaseline(props([100, null, null, 200, null, 300]), YEARS).baseline).toBe(
      'insufficient'
    );
  });
});

describe('statusScore', () => {
  it('follows the indicator rubric, with 25 and 75 meeting', () => {
    expect([0, 9.9, 10, 24.9, 25, 50, 75, 75.1, 90, 90.1, 100].map(statusScore)).toEqual([
      -2, -2, -1, -1, 0, 0, 0, 1, 1, 2, 2,
    ]);
  });

  it('scores the middle of each category band as that category', () => {
    STATUS_CATEGORIES.forEach(({ score, percentiles: [from, to] }) => {
      expect(statusScore((from + to) / 2)).toBe(score);
    });
  });

  it('has category bands that tile 0–100', () => {
    const bounds = STATUS_CATEGORIES.flatMap(({ percentiles }) => percentiles);
    expect(bounds[0]).toBe(0);
    expect(bounds.at(-1)).toBe(100);
    for (let i = 1; i < bounds.length - 1; i += 2) expect(bounds[i]).toBe(bounds[i + 1]);
  });
});

describe('percentileRank', () => {
  const values = [100, 200, 300, 400];

  it('runs 0–100 across the reference values', () => {
    expect(percentileRank(50, values)).toBe(0);
    expect(percentileRank(250, values)).toBe(50);
    expect(percentileRank(500, values)).toBe(100);
  });

  it('counts ties as half', () => {
    expect(percentileRank(100, values)).toBe(12.5);
    expect(percentileRank(0, [0, 0, 100, 200])).toBe(25);
  });
});

describe('yearStatus', () => {
  const baseline = referenceBaseline(props([100, 200, 300, 400, 500, 600]), YEARS);

  it('scores a year against the reference values', () => {
    expect(yearStatus(0, baseline)).toEqual({ percentile: 0, score: -2, percent: 0 });
    expect(yearStatus(350, baseline)).toMatchObject({ percentile: 50, score: 0 });
    expect(yearStatus(1000, baseline).score).toBe(2);
  });

  it('is null without a value or a kelp baseline', () => {
    expect(yearStatus(null, baseline)).toBeNull();
    expect(yearStatus(100, referenceBaseline(props([0, 0, 0, 0, 100, 200]), YEARS))).toBeNull();
  });
});

describe('annotateStatusBaselines', () => {
  it("writes the baseline and every covered year's score onto each feature", () => {
    const feature = {
      properties: { ...props([100, 200, 300, 400, 500, 600]), nKelp_Sum_2014: 0 },
    };
    annotateStatusBaselines([feature], { years: [...YEARS, 2014, 2015] });
    expect(feature.properties[STATUS_PROPS.median]).toBe(350);
    expect(feature.properties[STATUS_PROPS.baseline]).toBe('kelp');
    expect(feature.properties[statusScoreKey('nKelp_Sum_2014')]).toBe(-2);
    expect(feature.properties[statusScoreKey('nKelp_Sum_2013')]).toBe(2);
    expect(feature.properties[statusScoreKey('nKelp_Sum_2015')]).toBeNull();
  });
});

describe('statusPercent', () => {
  it('is the value as a percentage of the reference median', () => {
    expect(statusPercent(50, 200)).toBe(25);
    expect(statusPercent(0, 200)).toBe(0);
  });

  it('is null without a value or a baseline', () => {
    expect(statusPercent(null, 200)).toBeNull();
    expect(statusPercent(50, null)).toBeNull();
    expect(statusPercent(50, 0)).toBeNull();
  });
});

describe('supportsStatusMap', () => {
  it('needs a single-value record reaching back before 2014', () => {
    expect(supportsStatusMap('landsat', landsat)).toBe(true);
    expect(supportsStatusMap('planet', planet)).toBe(false);
    expect(supportsStatusMap('drone', landsat)).toBe(false);
  });

  it('takes its reference period from the coverage', () => {
    expect(referenceYears(landsat)).toHaveLength(30);
    expect(referencePeriod(landsat)).toEqual({ firstYear: 1984, lastYear: 2013 });
    expect(referencePeriod(planet)).toBeNull();
  });

  it('falls back to annual for unsupported sources', () => {
    expect(resolveMapMode('status', 'landsat', landsat)).toBe('status');
    expect(resolveMapMode('status', 'planet', planet)).toBe('annual');
    expect(resolveMapMode('trend', 'planet', planet)).toBe('trend');
  });

  it('round-trips status mode in the URL', () => {
    const url = applyMapUrlState(new URLSearchParams(), {
      dataSource: 'landsat',
      year: 2024,
      mapMode: 'status',
    });
    expect(url.get('mode')).toBe('status');
    expect(parseMapUrlState(url).mapMode).toBe('status');
  });
});
