/**
 * Status map mode: shades each hexagon by the selected year's kelp area as a
 * percentage of its pre-2014 reference median, following the West Coast Kelp
 * Indicator (Status S = C_year / median(C_reference) × 100; doi:10.1021/acs.est.5c07501).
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

// Colour is clamped at 1/RATIO_LIMIT and RATIO_LIMIT times the reference median
export const STATUS_RATIO_LIMIT = 5;
export const STATUS_TICKS = [20, 50, 100, 200, 500];

/** Years of a source's coverage that fall in the reference period */
export const referenceYears = (coverage) =>
  (coverage?.years ?? []).filter((year) => year <= REFERENCE_LAST_YEAR);

export const supportsStatusMap = (dataSource, coverage) =>
  DATASETS[dataSource]?.kind === 'single' && referenceYears(coverage).length >= MIN_REFERENCE_YEARS;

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
 * @returns {{median: ?number, years: number, baseline: string}}
 */
export function referenceBaseline(properties, years) {
  const values = years
    .map((year) => properties?.[`nKelp_Sum_${year}`])
    .filter((value) => value != null);

  if (values.length < MIN_REFERENCE_YEARS) {
    return { median: null, years: values.length, baseline: 'insufficient' };
  }
  const withKelp = values.filter((value) => value > 0).length;
  const value = median(values);
  if (withKelp < values.length / 2 || !(value > 0)) {
    return { median: null, years: values.length, baseline: 'ephemeral' };
  }
  return { median: value, years: values.length, baseline: 'kelp' };
}

/** Write each feature's reference baseline onto its properties as STATUS_PROPS */
export function annotateStatusBaselines(features, years) {
  features.forEach((feature) => {
    const { median: value, years: n, baseline } = referenceBaseline(feature.properties, years);
    feature.properties[STATUS_PROPS.median] = value;
    feature.properties[STATUS_PROPS.years] = n;
    feature.properties[STATUS_PROPS.baseline] = baseline;
  });
}

/** Status in % of the reference median, or null when either side is missing */
export const statusPercent = (value, referenceMedian) =>
  value == null || !(referenceMedian > 0) ? null : (100 * value) / referenceMedian;
