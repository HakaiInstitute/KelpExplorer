import { describe, expect, it } from 'vitest';

import { mannKendallTrend, normalUpperTail, percentPerYear } from './trend';

const series = (values, firstYear = 2021) =>
  values.map((value, i) => ({ year: firstYear + i, value }));

describe('normalUpperTail', () => {
  it('matches standard normal tail probabilities', () => {
    expect(normalUpperTail(0)).toBeCloseTo(0.5, 7);
    expect(normalUpperTail(1.959964)).toBeCloseTo(0.025, 6);
    expect(normalUpperTail(-1.959964)).toBeCloseTo(0.975, 6);
    expect(normalUpperTail(3)).toBeCloseTo(0.0013499, 6);
  });
});

// Reference values from pymannkendall.original_test
describe('mannKendallTrend', () => {
  it('keeps zero-kelp years in the test (issue #123, Planet hex 573_476)', () => {
    const trend = mannKendallTrend(series([900, 0, 1179, 3285, 5976]));
    expect(trend.n).toBe(5);
    expect(trend.tau).toBeCloseTo(0.8, 6);
    expect(trend.pValue).toBeCloseTo(0.086411, 5);
    expect(trend.slope).toBeCloseTo(1455.75, 6);
    // Sen's line passes through (median year, median value)
    expect(trend.intercept + trend.slope * 2023).toBeCloseTo(1179, 6);
    // Four rising years out of five is not enough on its own
    expect(trend.isSignificant).toBe(false);
  });

  it('finds a steady five-year decline', () => {
    const trend = mannKendallTrend(series([500, 400, 300, 200, 100]));
    expect(trend.tau).toBe(-1);
    expect(trend.pValue).toBeCloseTo(0.027486, 5);
    expect(trend.slope).toBe(-100);
    expect(trend.isSignificant).toBe(true);
  });

  it('corrects the variance for ties, such as runs of zero kelp', () => {
    const trend = mannKendallTrend(series([0, 0, 0, 5, 0, 7, 9, 0, 12, 15]));
    expect(trend.tau).toBeCloseTo(0.6, 6);
    expect(trend.pValue).toBeCloseTo(0.01249, 5);
    expect(trend.slope).toBeCloseTo(5 / 3, 6);
  });

  it('matches a reference fit', () => {
    const trend = mannKendallTrend(series([2, 4, 5, 4, 5, 7], 1));
    expect(trend.tau).toBeCloseTo(0.733333, 6);
    expect(trend.pValue).toBeCloseTo(0.05133, 5);
    expect(trend.slope).toBe(0.75);
  });

  it('uses the real year gaps for the slope', () => {
    const trend = mannKendallTrend([
      { year: 2000, value: 0 },
      { year: 2002, value: 20 },
      { year: 2004, value: 40 },
      { year: 2006, value: 60 },
      { year: 2008, value: 80 },
    ]);
    expect(trend.slope).toBe(10);
  });

  it('skips null years and needs five observations', () => {
    const trend = mannKendallTrend(series([900, null, 1179, 3285, 5976]));
    expect(trend.n).toBe(4);
    expect(trend.isSignificant).toBe(false);
    expect(trend.trendLine).toEqual([]);
  });

  it('reports no trend for a flat series', () => {
    const trend = mannKendallTrend(series([0, 0, 0, 0, 0]));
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
