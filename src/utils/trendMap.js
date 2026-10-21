/**
 * Trend map mode: shades each hexagon by its kelp trend over a chosen range of
 * years instead of one year's area. Only sources with one value per year support it.
 */

import { DATASETS } from './dataSources';
import { DIVERGING_RAMP, divergingStops } from './divergingRamp';
import { fillOpacity } from './fillOpacity';
import { linearTrend, MIN_TREND_YEARS, percentPerYear } from './trend';

export const MAP_MODES = ['annual', 'trend'];
export const DEFAULT_MAP_MODE = 'annual';

/** Feature properties written by `annotateTrends` */
export const TREND_PROPS = {
  status: '_trendStatus', // 'increasing' | 'decreasing' | 'ns' | 'insufficient'
  pct: '_trendPct', // Slope as % of the feature's mean area per year
  slope: '_trendSlope', // m²/yr
  pValue: '_trendP',
};

/** Filter for a source's `-nodata` layer in trend mode: too few years to fit */
export const TREND_NO_DATA_FILTER = ['==', ['get', TREND_PROPS.status], 'insufficient'];

export const NOT_SIGNIFICANT_COLOR = '#8c8c8c';
export const FALLBACK_TREND_MAX = 10;

// −maxPct → 0 → +maxPct across the shared diverging ramp
const COLOR_STOPS = 16;

export const supportsTrendMap = (dataSource) => DATASETS[dataSource]?.kind === 'single';

/**
 * The years a trend is fitted over: `range` clamped into the coverage and widened
 * to at least MIN_TREND_YEARS. A null range means the full record.
 *
 * @param {?number[]} range - [start, end] as chosen, or null
 * @param {{firstYear: ?number, lastYear: ?number}} coverage
 * @returns {?number[]} [start, end], or null when the coverage has no bounds
 */
export function resolveTrendRange(range, coverage) {
  const { firstYear, lastYear } = coverage ?? {};
  if (!Number.isFinite(firstYear) || !Number.isFinite(lastYear)) return null;
  if (!range) return [firstYear, lastYear];

  const clamp = (year) => Math.max(firstYear, Math.min(lastYear, year));
  let start = clamp(range[0]);
  let end = clamp(range[1]);
  const minSpan = MIN_TREND_YEARS - 1;
  if (end - start < minSpan) {
    end = Math.min(lastYear, start + minSpan);
    start = Math.max(firstYear, end - minSpan);
  }
  return [start, end];
}

/**
 * Fit a trend to every feature and write the TREND_PROPS onto its properties.
 *
 * @returns {number} Colour-scale max in %/yr: the 95th percentile of significant
 *   |trend|, rounded up to one significant digit
 */
export function annotateTrends(features, years) {
  const significantPct = [];

  features.forEach((feature) => {
    const props = feature.properties;
    const points = years.map((year) => ({ year, value: props[`nKelp_Sum_${year}`] }));
    const trend = linearTrend(points);
    const pct = percentPerYear(points, trend.slope);

    let status;
    if (trend.n < MIN_TREND_YEARS) status = 'insufficient';
    else if (!trend.isSignificant) status = 'ns';
    else status = trend.slope > 0 ? 'increasing' : 'decreasing';

    props[TREND_PROPS.status] = status;
    props[TREND_PROPS.pct] = pct;
    props[TREND_PROPS.slope] = trend.slope;
    props[TREND_PROPS.pValue] = trend.pValue;

    if (status === 'increasing' || status === 'decreasing') significantPct.push(Math.abs(pct));
  });

  return roundUpNice(percentile(significantPct, 0.95)) || FALLBACK_TREND_MAX;
}

/** Colour for a significant trend; clamps beyond ±maxPct */
export const trendColor = (pct, maxPct) =>
  DIVERGING_RAMP((Math.max(-1, Math.min(1, pct / maxPct)) + 1) / 2);

/** Fill paint for a single-value source in trend mode */
export function trendFillPaint(maxPct) {
  const status = ['get', TREND_PROPS.status];

  const position = ['max', -1, ['min', 1, ['/', ['get', TREND_PROPS.pct], maxPct]]];

  return {
    'fill-color': [
      'match',
      status,
      ['increasing', 'decreasing'],
      ['interpolate', ['linear'], position, ...divergingStops(COLOR_STOPS)],
      NOT_SIGNIFICANT_COLOR,
    ],
    'fill-opacity': fillOpacity(['!=', status, 'insufficient']),
  };
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(p * (sorted.length - 1))];
}

function roundUpNice(value) {
  if (!(value > 0)) return 0;
  const step = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / step) * step;
}
