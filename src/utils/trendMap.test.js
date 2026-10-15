import { describe, expect, it } from 'vitest';

import {
  annotateTrends,
  FALLBACK_TREND_MAX,
  resolveTrendRange,
  supportsTrendMap,
  TREND_PROPS,
} from './trendMap';
import { applyMapUrlState, parseMapUrlState } from './urlState';

const YEARS = [2021, 2022, 2023, 2024, 2025];

const feature = (values) => ({
  properties: Object.fromEntries(YEARS.map((year, i) => [`nKelp_Sum_${year}`, values[i]])),
});

describe('annotateTrends', () => {
  it('classifies each feature and expresses the slope relative to its mean', () => {
    const down = feature([500, 400, 300, 200, 100]);
    const flat = feature([100, 300, 100, 300, 100]);
    const mostlyUp = feature([900, 0, 1179, 3285, 5976]); // Issue #123 hex: p = 0.086
    const sparse = feature([100, null, 300, 400, 500]);

    annotateTrends([down, flat, mostlyUp, sparse], YEARS);

    expect(down.properties[TREND_PROPS.status]).toBe('decreasing');
    expect(down.properties[TREND_PROPS.pct]).toBeCloseTo(-100 * (100 / 300), 6);
    expect(flat.properties[TREND_PROPS.status]).toBe('ns');
    expect(mostlyUp.properties[TREND_PROPS.status]).toBe('ns');
    expect(mostlyUp.properties[TREND_PROPS.slope]).toBeCloseTo(1455.75, 6);
    expect(sparse.properties[TREND_PROPS.status]).toBe('insufficient');

    const steady = feature([100, 200, 300, 400, 500]);
    annotateTrends([steady], YEARS);
    expect(steady.properties[TREND_PROPS.status]).toBe('increasing');
    expect(steady.properties[TREND_PROPS.pct]).toBeCloseTo(100 * (100 / 300), 6);
  });

  it('scales to the rounded-up 95th percentile of significant trends', () => {
    const features = [feature([500, 400, 300, 200, 100])]; // −33.3 %/yr
    expect(annotateTrends(features, YEARS)).toBe(40);
  });

  it('falls back when nothing is significant', () => {
    expect(annotateTrends([feature([1, 2, 1, 2, 1])], YEARS)).toBe(FALLBACK_TREND_MAX);
  });
});

describe('resolveTrendRange', () => {
  const landsat = { firstYear: 1984, lastYear: 2025 };

  it('defaults to the full record', () => {
    expect(resolveTrendRange(null, landsat)).toEqual([1984, 2025]);
  });

  it('keeps a range inside the coverage', () => {
    expect(resolveTrendRange([2000, 2020], landsat)).toEqual([2000, 2020]);
  });

  it('clamps into the coverage of another source', () => {
    expect(resolveTrendRange([2000, 2025], { firstYear: 2021, lastYear: 2025 })).toEqual([
      2021, 2025,
    ]);
  });

  it('widens to the minimum trend length, staying inside the coverage', () => {
    expect(resolveTrendRange([2000, 2001], landsat)).toEqual([2000, 2004]);
    expect(resolveTrendRange([2024, 2025], landsat)).toEqual([2021, 2025]);
  });

  it('is null without a coverage', () => {
    expect(resolveTrendRange([2000, 2020], { firstYear: null, lastYear: null })).toBeNull();
  });
});

describe('supportsTrendMap', () => {
  it('is limited to sources with one value per year', () => {
    expect(supportsTrendMap('landsat')).toBe(true);
    expect(supportsTrendMap('planet')).toBe(true);
    expect(supportsTrendMap('drone')).toBe(false);
    expect(supportsTrendMap('aco')).toBe(false);
  });
});

describe('map mode URL state', () => {
  it('round-trips trend mode and leaves the default out of the URL', () => {
    const trend = applyMapUrlState(new URLSearchParams(), {
      dataSource: 'landsat',
      year: 2020,
      mapMode: 'trend',
    });
    expect(trend.get('mode')).toBe('trend');
    expect(parseMapUrlState(trend).mapMode).toBe('trend');

    const annual = applyMapUrlState(trend, {
      dataSource: 'landsat',
      year: 2020,
      mapMode: 'annual',
    });
    expect(annual.has('mode')).toBe(false);
  });

  it('round-trips the trend range in trend mode only', () => {
    const state = { dataSource: 'landsat', year: 2020, mapMode: 'trend', trendRange: [2000, 2020] };
    const trend = applyMapUrlState(new URLSearchParams(), state);
    expect(trend.get('trend')).toBe('2000-2020');
    expect(parseMapUrlState(trend).trendRange).toEqual([2000, 2020]);

    expect(applyMapUrlState(trend, { ...state, mapMode: 'annual' }).has('trend')).toBe(false);
    expect(applyMapUrlState(trend, { ...state, trendRange: null }).has('trend')).toBe(false);
  });

  it('ignores malformed trend ranges', () => {
    ['2020-2000', '2000', 'abc-2020', '1800-2020'].forEach((raw) => {
      expect(parseMapUrlState(new URLSearchParams({ trend: raw })).trendRange).toBeNull();
    });
  });

  it('ignores unknown modes', () => {
    expect(parseMapUrlState(new URLSearchParams('mode=bogus')).mapMode).toBe('annual');
  });
});
