/**
 * Status map mode: places each hexagon's selected-year kelp area in one of five
 * categories by its percentile among the hexagon's own pre-2014 reference years,
 * following the West Coast Kelp Indicator's scoring rubric (Fig. 2 of
 * doi:10.1021/acs.est.5c07501). The % of reference median (S = C_year /
 * median(C_reference) × 100) is kept as supporting detail.
 * Only single-value sources whose record reaches far enough back support it.
 */

import { DATASETS } from './dataSources';

// The reference period is every year before the 2014–2016 marine heatwave ("the Blob")
export const REFERENCE_LAST_YEAR = 2013;
export const MIN_REFERENCE_YEARS = 5;

/** Feature properties written by `annotateStatusBaselines` */
export const STATUS_PROPS = {
  median: '_refMedian', // m², or null when the hexagon has no usable baseline
  years: '_refYears', // Observed years in the reference period
  baseline: '_refBaseline', // 'kelp' | 'ephemeral' | 'insufficient'
};

/** Property holding a year's status score (−2..2), keyed by that year's area property */
export const statusScoreKey = (yearKey) => `_status_${yearKey}`;

/**
 * Scores from lowest to highest. A percentile below `below` scores lower; the
 * bands are symmetric, so 25 and 75 both count as meeting.
 */
export const STATUS_CATEGORIES = [
  { score: -2, label: 'Far below', range: '< 10th', percentiles: [0, 10] },
  { score: -1, label: 'Below', range: '10th–25th', percentiles: [10, 25] },
  { score: 0, label: 'Meeting', range: '25th–75th', percentiles: [25, 75] },
  { score: 1, label: 'Above', range: '75th–90th', percentiles: [75, 90] },
  { score: 2, label: 'Far above', range: '> 90th', percentiles: [90, 100] },
];

export const statusCategory = (score) => STATUS_CATEGORIES.find((c) => c.score === score) ?? null;

/** Rubric score for a percentile (0–100) */
export const statusScore = (percentile) => {
  if (percentile < 10) return -2;
  if (percentile < 25) return -1;
  if (percentile <= 75) return 0;
  if (percentile <= 90) return 1;
  return 2;
};

/** Percentile rank of a value among reference values; ties count half */
export const percentileRank = (value, referenceValues) => {
  const below = referenceValues.filter((v) => v < value).length;
  const equal = referenceValues.filter((v) => v === value).length;
  return (100 * (below + equal / 2)) / referenceValues.length;
};

/** Years of a source's coverage that fall in the reference period */
export const referenceYears = (coverage) =>
  (coverage?.years ?? []).filter((year) => year <= REFERENCE_LAST_YEAR);

export const supportsStatusMap = (dataSource, coverage) =>
  DATASETS[dataSource]?.kind === 'single' && referenceYears(coverage).length >= MIN_REFERENCE_YEARS;

/** The coverage status can show: years after the reference period (scoring a year against itself is circular) */
export const statusYearCoverage = (coverage) => {
  const firstYear = REFERENCE_LAST_YEAR + 1;
  if (!Number.isFinite(coverage?.firstYear) || coverage.firstYear >= firstYear) return coverage;
  return { ...coverage, firstYear: Math.min(firstYear, coverage.lastYear ?? firstYear) };
};

/** The reference period as `{ firstYear, lastYear }`, or null when there is none */
export const referencePeriod = (coverage) => {
  const years = referenceYears(coverage);
  return years.length ? { firstYear: years[0], lastYear: years[years.length - 1] } : null;
};

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * One feature's reference baseline. Following the indicator, a hexagon with
 * canopy in fewer than half its observed reference years is ephemeral and
 * gets no status; unsurveyed (null) years are left out, zeros count.
 *
 * @returns {{median: ?number, years: number, baseline: string, values: number[]}}
 */
export function referenceBaseline(properties, years) {
  const values = years
    .map((year) => properties?.[`nKelp_Sum_${year}`])
    .filter((value) => value != null);

  if (values.length < MIN_REFERENCE_YEARS) {
    return { median: null, years: values.length, baseline: 'insufficient', values };
  }
  const withKelp = values.filter((value) => value > 0).length;
  const value = median(values);
  if (withKelp < values.length / 2 || !(value > 0)) {
    return { median: null, years: values.length, baseline: 'ephemeral', values };
  }
  return { median: value, years: values.length, baseline: 'kelp', values };
}

/**
 * A year's status against a baseline, or null when either side is missing
 *
 * @returns {?{percentile: number, score: number, percent: number}}
 */
export function yearStatus(value, baseline) {
  if (value == null || baseline?.baseline !== 'kelp') return null;
  const percentile = percentileRank(value, baseline.values);
  return {
    percentile,
    score: statusScore(percentile),
    percent: statusPercent(value, baseline.median),
  };
}

/**
 * Write each feature's reference baseline onto its properties as STATUS_PROPS,
 * and its score for every covered year under `statusScoreKey`
 */
export function annotateStatusBaselines(features, coverage) {
  const refYears = referenceYears(coverage);
  const years = coverage?.years ?? [];
  features.forEach((feature) => {
    const { properties } = feature;
    const baseline = referenceBaseline(properties, refYears);
    properties[STATUS_PROPS.median] = baseline.median;
    properties[STATUS_PROPS.years] = baseline.years;
    properties[STATUS_PROPS.baseline] = baseline.baseline;
    years.forEach((year) => {
      const yearKey = `nKelp_Sum_${year}`;
      properties[statusScoreKey(yearKey)] =
        yearStatus(properties[yearKey], baseline)?.score ?? null;
    });
  });
}

/** Status in % of the reference median, or null when either side is missing */
export const statusPercent = (value, referenceMedian) =>
  value == null || !(referenceMedian > 0) ? null : (100 * value) / referenceMedian;
