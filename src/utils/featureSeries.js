/**
 * One feature's kelp series: its yearly values, the value for a year, its trend
 * over a range and its status against the reference period. Popups, the detail
 * panel, AOI sections and the map's trend annotation all read it, so charts only
 * draw.
 *
 * A null (or missing) value means not surveyed; zero is a real observation.
 */

import { DATASETS } from './dataSources';
import { referenceBaseline, referenceYears, yearStatus } from './statusMap';
import { linearTrend, MIN_TREND_YEARS, percentPerYear } from './trend';

/** Property holding a year's area, or one species' share of it */
export const yearKey = (year, species = null) =>
  species ? `nKelp_Sum_${year}_${species}` : `nKelp_Sum_${year}`;

const inRange = (range) => (point) => !range || (point.year >= range[0] && point.year <= range[1]);

/**
 * Linear trend of `points` over `range`, plus what every display needs from it.
 *
 * - `pctPerYear`: slope as % of the mean surveyed area per year
 * - `change`: fitted change across the range, % of mean — what the trend map colours
 * - `status`: 'increasing' | 'decreasing' | 'ns' | 'insufficient'
 *
 * @param {Array<{year: number, value: ?number}>} points
 * @param {?number[]} [range] - [start, end] to fit over; null = every point
 */
export function trendOf(points, range = null) {
  const fitted = points.filter(inRange(range));
  const trend = linearTrend(fitted);
  const pctPerYear = percentPerYear(fitted, trend.slope);
  const span = fitted.length ? fitted.at(-1).year - fitted[0].year : 0;

  let status;
  if (trend.n < MIN_TREND_YEARS) status = 'insufficient';
  else if (!trend.isSignificant) status = 'ns';
  else status = trend.slope > 0 ? 'increasing' : 'decreasing';

  return { ...trend, pctPerYear, change: pctPerYear * span, status };
}

const TREND_LABELS = {
  increasing: 'Increasing',
  decreasing: 'Decreasing',
  ns: 'No significant trend',
  insufficient: 'Insufficient data for a trend',
};

/** Label for a trend's status, e.g. "Increasing" */
export const trendLabel = (trend) => TREND_LABELS[trend?.status] ?? TREND_LABELS.insufficient;

/** Trend colour token: up, down or none */
export const trendColor = (trend) =>
  trend?.slope > 0 ? 'var(--trend-up)' : trend?.slope < 0 ? 'var(--trend-down)' : 'var(--ink-3)';

/** Hover text explaining the trend stats, shared by the popup and the detail panel */
export const TREND_HELP =
  "Trend is a generalized least squares fit with a continuous-time AR(1) term, which accounts for year-to-year autocorrelation. Change is the fitted change across the selected years as a % of the hexagon's mean area over those years. Significant when p < 0.05.";

/** Path (under the app's base) of the About page's Methods section */
export const METHODS_PATH = 'about#methods';

/** Exact p-value to three places; below 0.001 it stops being informative */
export const formatPValue = (p) => (p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(3)}`);

/**
 * A single-value feature's status in `year` against its reference years.
 *
 * @returns {{value: ?number, baseline: Object, status: ?Object}} `status` is null when
 *   the year or the baseline is missing (see yearStatus)
 */
export function featureStatus(properties, coverage, year) {
  const value = properties?.[yearKey(year)] ?? null;
  const baseline = referenceBaseline(properties, referenceYears(coverage));
  return { value, baseline, status: yearStatus(value, baseline) };
}

/**
 * @param {?Object} properties - Feature properties
 * @param {string} datasetKey - Dataset id in DATASETS
 * @param {Object} coverage - The dataset's coverage (`years`, and `species` for species sources)
 */
export function featureSeries(properties, datasetKey, coverage) {
  const props = properties ?? {};
  const years = coverage?.years ?? [];
  const valueAt = (year, species) => props[yearKey(year, species)] ?? null;

  if (DATASETS[datasetKey]?.kind === 'species') {
    const species = coverage?.species ?? [];
    // Chart records: one per surveyed species-year
    const records = years.flatMap((year) =>
      species
        .filter((name) => valueAt(year, name) !== null)
        .map((name) => ({ year, species: name, avg_area: valueAt(year, name) }))
    );
    const present = species.filter((name) => records.some((r) => r.species === name));
    const pointsOf = (name) => years.map((year) => ({ year, value: valueAt(year, name) }));

    return {
      kind: 'species',
      records,
      hasMissingData: years.some((year) => species.every((name) => valueAt(year, name) === null)),
      /** `{ species: { name: m² } }` for the surveyed species, or null */
      value: (year) => {
        const entries = species
          .filter((name) => valueAt(year, name) !== null)
          .map((name) => [name, valueAt(year, name)]);
        return entries.length ? { species: Object.fromEntries(entries) } : null;
      },
      /** trendOf per species that was ever surveyed */
      trend: (range = null) =>
        Object.fromEntries(present.map((name) => [name, trendOf(pointsOf(name), range)])),
      status: () => null,
    };
  }

  const points = years.map((year) => ({ year, value: valueAt(year) }));
  return {
    kind: 'single',
    points,
    hasMissingData: points.some((point) => point.value === null),
    /** m², or null when not surveyed */
    value: (year) => valueAt(year),
    trend: (range = null) => trendOf(points, range),
    status: (year) => featureStatus(props, coverage, year),
  };
}

/** Summary of per-species trends for the panel headers */
export const speciesTrendSummary = (trends) => {
  const all = Object.entries(trends ?? {}).map(([species, trend]) => ({ species, ...trend }));
  const significant = all.filter((trend) => trend.isSignificant);
  return {
    significant,
    insufficientData: Math.max(0, ...all.map((trend) => trend.n)) < MIN_TREND_YEARS,
  };
};
