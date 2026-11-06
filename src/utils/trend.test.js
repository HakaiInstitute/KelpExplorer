import { describe, expect, it } from 'vitest';

import fixtures from './fixtures/gls-fixtures.json';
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
    // Zero stays an observation: dropping it would leave four points, no trend
    expect(trend.phi).toBeCloseTo(0.99, 6);
    expect(trend.slope).toBeCloseTo(1269.02, 1);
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

  it('matches nlme::gls with corCAR1 and REML', () => {
    for (const [name, ref] of Object.entries(fixtures)) {
      const points = ref.year.map((year, i) => ({ year, value: ref.value[i] }));
      const trend = linearTrend(points);
      const rel = (got, want) => Math.abs(got - want) / Math.abs(want);
      expect(trend.n, name).toBe(ref.n);
      expect(rel(trend.slope, ref.slope), `${name} slope`).toBeLessThan(1e-4);
      expect(rel(trend.intercept, ref.intercept), `${name} intercept`).toBeLessThan(1e-4);
      expect(Math.abs(trend.pValue - ref.p) / Math.max(ref.p, 1e-3), `${name} p`).toBeLessThan(
        1e-3
      );
      // nlme's own optimiser stops near its tolerance, and pins phi at 0 as ~1e-5
      expect(Math.abs(trend.phi - ref.phi), `${name} phi`).toBeLessThan(2e-3);
    }
  });

  it('caps phi at 0.99 where nlme runs to the boundary', () => {
    const capped = Object.entries(fixtures).filter(([, ref]) => ref.capped);
    expect(capped.length).toBeGreaterThan(0);
    for (const [, ref] of capped) {
      const points = ref.year.map((year, i) => ({ year, value: ref.value[i] }));
      expect(linearTrend(points).phi).toBe(0.99);
    }
  });

  it('fits an exact line with p = 0 and no autocorrelation', () => {
    const trend = linearTrend([3, 5, 7, 9, 11].map((value, i) => ({ year: 2000 + i, value })));
    expect(trend.slope).toBeCloseTo(2, 8);
    expect(trend.pValue).toBe(0);
    expect(trend.phi).toBe(0);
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
