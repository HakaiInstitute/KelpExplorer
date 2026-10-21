import { describe, expect, it } from 'vitest';

import { resolveMapMode } from './mapModes';
import {
  annotateStatusBaselines,
  referenceBaseline,
  referencePeriod,
  referenceYears,
  STATUS_PROPS,
  STATUS_RATIO_LIMIT,
  statusBarPosition,
  statusColor,
  statusPercent,
  supportsStatusMap,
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
    expect(referenceBaseline(props([100, 300, 200, 400, 0, 500]), YEARS)).toEqual({
      median: 250,
      years: 6,
      baseline: 'kelp',
    });
  });

  it('skips unsurveyed years but counts zeros', () => {
    expect(referenceBaseline(props([100, null, 200, 0, 300, 400]), YEARS).median).toBe(200);
  });

  it('marks kelp present in fewer than half the years as ephemeral', () => {
    expect(referenceBaseline(props([0, 0, 0, 0, 100, 200]), YEARS)).toEqual({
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

describe('annotateStatusBaselines', () => {
  it('writes the baseline onto each feature', () => {
    const feature = { properties: props([100, 200, 300, 400, 500, 600]) };
    annotateStatusBaselines([feature], YEARS);
    expect(feature.properties[STATUS_PROPS.median]).toBe(350);
    expect(feature.properties[STATUS_PROPS.baseline]).toBe('kelp');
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

describe('status colour scale', () => {
  it('is centred on the reference and symmetric on a log scale', () => {
    expect(statusBarPosition(100)).toBe(0);
    expect(statusBarPosition(50)).toBeCloseTo(-statusBarPosition(200), 10);
  });

  it('clamps beyond the ratio limit, including zero', () => {
    expect(statusBarPosition(100 / STATUS_RATIO_LIMIT)).toBeCloseTo(-1, 10);
    expect(statusBarPosition(0)).toBe(-1);
    expect(statusBarPosition(100 * STATUS_RATIO_LIMIT * 10)).toBe(1);
    expect(statusColor(0)).toBe(statusColor(100 / STATUS_RATIO_LIMIT));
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
