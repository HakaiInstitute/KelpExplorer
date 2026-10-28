import { describe, expect, it } from 'vitest';

import { linearTrend, percentPerYear, tTestPValue } from './trend';

describe('tTestPValue', () => {
  it('matches two-tailed t-table critical values at p = 0.05', () => {
    expect(tTestPValue(12.706, 1)).toBeCloseTo(0.05, 4);
    expect(tTestPValue(3.182, 3)).toBeCloseTo(0.05, 4);
    expect(tTestPValue(2.228, 10)).toBeCloseTo(0.05, 4);
    expect(tTestPValue(2.042, 30)).toBeCloseTo(0.05, 4);
  });

  it('is 1 at t = 0 and symmetric in t', () => {
    expect(tTestPValue(0, 5)).toBeCloseTo(1, 10);
    expect(tTestPValue(-2.5, 7)).toBeCloseTo(tTestPValue(2.5, 7), 12);
  });
});

describe('linearTrend', () => {
  it('keeps zero-kelp years in the fit (issue #123, Planet hex 573_476)', () => {
    const trend = linearTrend([
      { year: 2021, value: 900 },
      { year: 2022, value: 0 },
      { year: 2023, value: 1179 },
      { year: 2024, value: 3285 },
      { year: 2025, value: 5976 },
    ]);
    expect(trend.n).toBe(5);
    // scipy.stats.linregress: slope 1343.7, p 0.04523
    expect(trend.slope).toBeCloseTo(1343.7, 6);
    expect(trend.pValue).toBeCloseTo(0.04523, 5);
    expect(trend.isSignificant).toBe(true);
  });

  it('skips null years and needs five observations', () => {
    const trend = linearTrend([
      { year: 2021, value: 900 },
      { year: 2022, value: null },
      { year: 2023, value: 1179 },
      { year: 2024, value: 3285 },
      { year: 2025, value: 5976 },
    ]);
    expect(trend.n).toBe(4);
    expect(trend.isSignificant).toBe(false);
    expect(trend.regressionLine).toEqual([]);
  });

  it('matches a reference OLS fit', () => {
    // scipy.stats.linregress([1,2,3,4,5,6], [2,4,5,4,5,7])
    const trend = linearTrend([2, 4, 5, 4, 5, 7].map((value, i) => ({ year: i + 1, value })));
    expect(trend.slope).toBeCloseTo(0.7714286, 6);
    expect(trend.intercept).toBeCloseTo(1.8, 6);
    expect(trend.rSquared).toBeCloseTo(0.8783101 ** 2, 6);
    expect(trend.pValue).toBeCloseTo(0.0213116, 6);
  });

  it('reports no trend for a flat series', () => {
    const trend = linearTrend([0, 0, 0, 0, 0].map((value, i) => ({ year: 2020 + i, value })));
    expect(trend.slope).toBe(0);
    expect(trend.pValue).toBe(1);
    expect(trend.isSignificant).toBe(false);
  });
});

describe('percentPerYear', () => {
  it('divides the slope by the mean of the surveyed points', () => {
    const points = [
      { year: 2000, value: 100 },
      { year: 2001, value: null },
      { year: 2002, value: 300 },
    ];
    expect(percentPerYear(points, 20)).toBe(10);
  });

  it('is 0 when the mean is 0', () => {
    expect(percentPerYear([{ year: 2000, value: 0 }], 5)).toBe(0);
  });
});
