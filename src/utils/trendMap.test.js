import { describe, expect, it } from 'vitest';

import { annotateTrends, FALLBACK_TREND_MAX, supportsTrendMap, TREND_PROPS } from './trendMap';
import { applyMapUrlState, parseMapUrlState } from './urlState';

const YEARS = [2021, 2022, 2023, 2024, 2025];

const feature = (values) => ({
  properties: Object.fromEntries(YEARS.map((year, i) => [`nKelp_Sum_${year}`, values[i]])),
});

describe('annotateTrends', () => {
  it('classifies each feature and expresses the slope relative to its mean', () => {
    const up = feature([900, 0, 1179, 3285, 5976]); // Issue #123 hex
    const down = feature([500, 400, 300, 200, 100]);
    const flat = feature([100, 300, 100, 300, 100]);
    const sparse = feature([100, null, 300, 400, 500]);

    annotateTrends([up, down, flat, sparse], YEARS);

    expect(up.properties[TREND_PROPS.status]).toBe('increasing');
    expect(up.properties[TREND_PROPS.pct]).toBeCloseTo((100 * 1343.7) / 2268, 6);
    expect(down.properties[TREND_PROPS.status]).toBe('decreasing');
    expect(down.properties[TREND_PROPS.pct]).toBeCloseTo(-100 * (100 / 300), 6);
    expect(flat.properties[TREND_PROPS.status]).toBe('ns');
    expect(sparse.properties[TREND_PROPS.status]).toBe('insufficient');
  });

  it('scales to the rounded-up 95th percentile of significant trends', () => {
    const features = [feature([500, 400, 300, 200, 100])]; // −33.3 %/yr
    expect(annotateTrends(features, YEARS)).toBe(40);
  });

  it('falls back when nothing is significant', () => {
    expect(annotateTrends([feature([1, 2, 1, 2, 1])], YEARS)).toBe(FALLBACK_TREND_MAX);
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

  it('ignores unknown modes', () => {
    expect(parseMapUrlState(new URLSearchParams('mode=bogus')).mapMode).toBe('annual');
  });
});
