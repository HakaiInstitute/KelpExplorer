/**
 * Trend map mode: shades each hexagon by its kelp trend over a chosen range of
 * years instead of one year's area. Only sources with one value per year support it.
 */

import { DATASETS } from './dataSources';
import { linearTrend, MIN_TREND_YEARS, percentPerYear } from './trend';

/** Feature properties written by `annotateTrends` */
export const TREND_PROPS = {
  status: '_trendStatus', // 'increasing' | 'decreasing' | 'ns' | 'insufficient'
  pct: '_trendPct', // Slope as % of the feature's mean area per year
  change: '_trendChange', // Fitted change across the range, as % of the feature's mean area
  slope: '_trendSlope', // m²/yr
  pValue: '_trendP',
};

export const supportsTrendMap = (dataSource) => DATASETS[dataSource]?.kind === 'single';

/**
 * The years a trend is fitted over: `range` clamped into the coverage and widened
 * to at least MIN_TREND_YEARS. A null range means the full record.
 *
 * @param {?number[]} range - [start, end] as chosen, or null
 * @param {{firstYear: ?number, lastYear: ?number}} coverage
 * @param {'start'|'end'} [keep] - end held in place while widening; the other is pushed
 * @returns {?number[]} [start, end], or null when the coverage has no bounds
 */
export function resolveTrendRange(range, coverage, keep = 'start') {
  const { firstYear, lastYear } = coverage ?? {};
  if (!Number.isFinite(firstYear) || !Number.isFinite(lastYear)) return null;
  if (!range) return [firstYear, lastYear];

  const clamp = (year) => Math.max(firstYear, Math.min(lastYear, year));
  let start = clamp(range[0]);
  let end = clamp(range[1]);
  const minSpan = MIN_TREND_YEARS - 1;
  if (end - start < minSpan) {
    if (keep === 'end') {
      start = Math.max(firstYear, end - minSpan);
      end = Math.min(lastYear, start + minSpan);
    } else {
      end = Math.min(lastYear, start + minSpan);
      start = Math.max(firstYear, end - minSpan);
    }
  }
  return [start, end];
}

/**
 * Fit a trend to every feature and write the TREND_PROPS onto its properties.
 */
export function annotateTrends(features, years) {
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
    props[TREND_PROPS.change] = pct * (years.at(-1) - years[0]);
    props[TREND_PROPS.slope] = trend.slope;
    props[TREND_PROPS.pValue] = trend.pValue;
  });
}
