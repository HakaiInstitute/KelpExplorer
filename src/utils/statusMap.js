/**
 * Status map mode: shades each hexagon by the selected year's kelp area as a
 * percentage of its pre-2014 reference median, following the West Coast Kelp
 * Indicator (Status S = C_year / median(C_reference) × 100; doi:10.1021/acs.est.5c07501).
 * Only single-value sources whose record reaches far enough back support it.
 */

import { DATASETS } from './dataSources';
import { DIVERGING_RAMP, divergingStops } from './divergingRamp';
import { fillOpacity } from './fillOpacity';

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

// Far below → at reference → far above on a log scale; the pale midpoint is the reference
const COLOR_STOPS = 12;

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

// −1 at 1/RATIO_LIMIT of the reference, 0 at the reference, +1 at RATIO_LIMIT
const ratioPosition = (pct) => {
  const ratio = Math.max(pct / 100, 1 / STATUS_RATIO_LIMIT);
  return Math.max(-1, Math.min(1, Math.log(ratio) / Math.log(STATUS_RATIO_LIMIT)));
};

/** Colour for a status in %; clamps beyond the ratio limit */
export const statusColor = (pct) => DIVERGING_RAMP((ratioPosition(pct) + 1) / 2);

/** Position of a status in % along a −1..1 legend bar */
export const statusBarPosition = ratioPosition;

const hasStatus = (yearKey) => [
  'all',
  ['>', ['coalesce', ['get', STATUS_PROPS.median], 0], 0],
  ['>=', ['coalesce', ['get', yearKey], -1], 0],
];

/** Filter for a source's `-nodata` layer in status mode */
export const statusNoDataFilter = (yearKey) => ['!', hasStatus(yearKey)];

/** Fill paint for a single-value source in status mode */
export function statusFillPaint(yearKey) {
  const visible = hasStatus(yearKey);
  // Guarded so features without a baseline never divide by zero
  const position = [
    'case',
    visible,
    [
      '/',
      [
        'ln',
        ['max', ['/', ['get', yearKey], ['get', STATUS_PROPS.median]], 1 / STATUS_RATIO_LIMIT],
      ],
      Math.log(STATUS_RATIO_LIMIT),
    ],
    0,
  ];

  return {
    'fill-color': ['interpolate', ['linear'], position, ...divergingStops(COLOR_STOPS)],
    'fill-opacity': fillOpacity(visible),
  };
}
