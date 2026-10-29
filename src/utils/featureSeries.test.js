import { describe, expect, it } from 'vitest';

import { aoiTrend } from './aoiAnalysis';
import {
  featureSeries,
  featureStatus,
  formatPValue,
  speciesTrendSummary,
  trendLabel,
  trendOf,
  yearKey,
} from './featureSeries';
import { annotateTrends, TREND_PROPS } from './trendMap';

const YEARS = [2021, 2022, 2023, 2024, 2025];
const coverage = { years: YEARS, firstYear: 2021, lastYear: 2025 };
const props = (values) => Object.fromEntries(YEARS.map((year, i) => [yearKey(year), values[i]]));

describe('trendOf', () => {
  it('keeps zero years and skips unsurveyed ones (issue #123)', () => {
    const points = (values) => YEARS.map((year, i) => ({ year, value: values[i] }));

    const withZero = trendOf(points([900, 0, 1179, 3285, 5976]));
    expect(withZero.n).toBe(5);
    expect(withZero.status).toBe('increasing');

    const withNull = trendOf(points([900, null, 1179, 3285, 5976]));
    expect(withNull.n).toBe(4);
    expect(withNull.status).toBe('insufficient');
  });

  it('fits only the years inside a range', () => {
    const points = [...YEARS, 2026, 2027].map((year, i) => ({ year, value: i < 5 ? i * 100 : 0 }));
    const trend = trendOf(points, [2021, 2025]);

    expect(trend.n).toBe(5);
    expect(trend.slope).toBeCloseTo(100, 6);
    expect(trend.change).toBeCloseTo(trend.pctPerYear * 4, 6);
  });

  it('is what annotateTrends writes onto the map', () => {
    const feature = { properties: props([500, 400, 300, 200, 100]) };
    annotateTrends([feature], YEARS);
    const trend = featureSeries(feature.properties, 'landsat', coverage).trend();

    expect(feature.properties[TREND_PROPS.status]).toBe(trend.status);
    expect(feature.properties[TREND_PROPS.change]).toBeCloseTo(trend.change, 9);
    expect(feature.properties[TREND_PROPS.pValue]).toBe(trend.pValue);
  });
});

describe('featureSeries (single value)', () => {
  const series = featureSeries(props([100, null, 0, 300, 400]), 'landsat', coverage);

  it('reads a value per year, null when not surveyed', () => {
    expect(series.points.map((point) => point.value)).toEqual([100, null, 0, 300, 400]);
    expect(series.value(2023)).toBe(0);
    expect(series.value(2022)).toBeNull();
    expect(series.value(1999)).toBeNull();
    expect(series.hasMissingData).toBe(true);
  });
});

describe('featureSeries (species)', () => {
  const species = { ...coverage, species: ['Macro', 'Nereo'] };
  const properties = {
    [yearKey(2021, 'Macro')]: 0,
    [yearKey(2021, 'Nereo')]: null,
    [yearKey(2022, 'Nereo')]: 12,
    ...Object.fromEntries(YEARS.map((year, i) => [yearKey(year, 'Macro'), (i + 1) * 10])),
  };
  const series = featureSeries(properties, 'drone', species);

  it('splits values by species, keeping zeros and dropping unsurveyed ones', () => {
    expect(series.records.filter((r) => r.species === 'Nereo')).toEqual([
      { year: 2022, species: 'Nereo', avg_area: 12 },
    ]);
    expect(series.value(2022)).toEqual({ species: { Macro: 20, Nereo: 12 } });
    expect(series.value(2030)).toBeNull();
  });

  it('fits each surveyed species on its own', () => {
    const trends = series.trend();
    expect(Object.keys(trends)).toEqual(['Macro', 'Nereo']);
    expect(trends.Macro.status).toBe('increasing');
    expect(trends.Nereo.status).toBe('insufficient');

    const summary = speciesTrendSummary(trends);
    expect(summary.significant.map((t) => t.species)).toEqual(['Macro']);
    expect(summary.insufficientData).toBe(false);
  });

  it('is empty without properties', () => {
    expect(featureSeries(null, 'drone', species).records).toEqual([]);
  });
});

describe('featureStatus', () => {
  const refCoverage = { years: [2000, 2001, 2002, 2003, 2004, 2020] };

  it('scores a year against a kelp baseline', () => {
    const properties = {
      ...Object.fromEntries([2000, 2001, 2002, 2003, 2004].map((y, i) => [yearKey(y), 100 + i])),
      [yearKey(2020)]: 10,
    };
    const { value, baseline, status } = featureStatus(properties, refCoverage, 2020);

    expect(value).toBe(10);
    expect(baseline.baseline).toBe('kelp');
    expect(baseline.median).toBe(102);
    expect(status.score).toBe(-2);
  });

  it('has no status without a baseline', () => {
    const properties = { [yearKey(2000)]: 100, [yearKey(2020)]: 10 };
    const { baseline, status } = featureStatus(properties, refCoverage, 2020);

    expect(baseline.baseline).toBe('insufficient');
    expect(status).toBeNull();
  });
});

describe('formatting', () => {
  it('prints p-values exactly, down to 0.001', () => {
    expect(formatPValue(0.0123)).toBe('p = 0.012');
    expect(formatPValue(0.0004)).toBe('p < 0.001');
  });

  it('labels each trend status', () => {
    expect(trendLabel({ status: 'increasing' })).toBe('Increasing');
    expect(trendLabel({ status: 'ns' })).toBe('No significant trend');
    expect(trendLabel(null)).toBe('Insufficient data for a trend');
  });
});

describe('aoiTrend', () => {
  it('fits the yearly sums, leaving unsurveyed years out', () => {
    const data = {
      years: YEARS.map((year, i) => ({ year, sum: i === 1 ? null : (i + 1) * 100 })),
    };
    const trend = aoiTrend(data, 'landsat', coverage);
    expect(trend.n).toBe(4);
  });

  it('fits each species of a species dataset', () => {
    const data = {
      years: YEARS.flatMap((year, i) => [
        { year, species: 'Macro', sum: (i + 1) * 100 },
        { year, species: 'Nereo', sum: null },
      ]),
    };
    const { speciesTrends } = aoiTrend(data, 'drone', coverage);
    expect(speciesTrends.Macro.status).toBe('increasing');
    expect(speciesTrends.Nereo.n).toBe(0);
  });

  it('is null without data', () => {
    expect(aoiTrend({ years: [] }, 'landsat', coverage)).toBeNull();
  });
});
