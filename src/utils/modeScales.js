/**
 * How each map mode colours a hexagon, defined once per mode. A scale states, as
 * Mapbox expressions, whether a hexagon is coloured (`visible`) and where it sits
 * on its ramp (`position`); the fill paint and the `-nodata` filter are derived
 * from those, so a hexagon is always either filled or hatched. The JS side
 * (`color`, `positionOf`, `rampStops`) is what the legend and charts sample, and
 * modeScales.test.js evaluates the expressions to pin the two together.
 *
 * Every scale method takes one context: `{ yearKey, maxKelp, dataType, species, trendMax }`.
 */

import {
  createColorSteps,
  getKelpColor,
  kelpColorScale,
  normalizedValueAtColorPosition,
} from './colorScale';
import { DIVERGING_RAMP, divergingStops } from './divergingRamp';
import { fillOpacity } from './fillOpacity';
import { STATUS_PROPS, STATUS_RATIO_LIMIT } from './statusMap';
import { TREND_PROPS } from './trendMap';

export const NOT_SIGNIFICANT_COLOR = '#8c8c8c';

// Intervals of the diverging ramp handed to Mapbox
const TREND_COLOR_STOPS = 16;
const STATUS_COLOR_STOPS = 12;

const clampUnit = (value) => Math.max(-1, Math.min(1, value));

/** Even samples of a diverging scale's ramp as [0..1, colour] */
const divergingRampStops = (samples) =>
  Array.from({ length: samples + 1 }, (_, i) => [i / samples, DIVERGING_RAMP(i / samples)]);

// Null is coalesced to -1, below every real value
const singleValueExpression = (yearKey) => ['coalesce', ['get', yearKey], -1];

// A year counts as surveyed when ANY species column is present
const speciesHasDataExpression = ({ yearKey, species }) => [
  'any',
  ...species.map((name) => ['!=', ['get', `${yearKey}_${name}`], null]),
];

// Sum the species columns at render time rather than pre-computing a total that
// can drift out of sync with the source data
const speciesSumExpression = ({ yearKey, species }) => [
  '+',
  ...species.map((name) => ['coalesce', ['get', `${yearKey}_${name}`], 0]),
];

/** Annual area on the Viridis step ladder; position is the area in m² */
const annualScale = ({ visible, position }) => ({
  visible,
  position,
  fillColor: (ctx) => ['step', position(ctx), ...createColorSteps(ctx.maxKelp, ctx.dataType)],
  color: (value, { maxKelp, dataType }) => getKelpColor(value, maxKelp, dataType),
  // Even Viridis ramp; the legend places its tick labels by the power transform
  rampStops: (samples, { dataType }) =>
    Array.from({ length: samples + 1 }, (_, i) => {
      const t = i / samples;
      return [t, kelpColorScale(normalizedValueAtColorPosition(t, dataType), dataType)];
    }),
});

/** One kelp total per year; a missing value means not surveyed */
export const ANNUAL_SCALE = annualScale({
  visible: ({ yearKey }) => ['>=', singleValueExpression(yearKey), 0],
  position: ({ yearKey }) => singleValueExpression(yearKey),
});

/** Yearly total split across species columns */
export const SPECIES_SCALE = annualScale({
  visible: speciesHasDataExpression,
  position: (ctx) => ['case', speciesHasDataExpression(ctx), speciesSumExpression(ctx), -1],
});

/** Trend as % change across the range, −trendMax..trendMax on the diverging ramp */
export const TREND_SCALE = {
  visible: () => ['!=', ['get', TREND_PROPS.status], 'insufficient'],
  position: ({ trendMax }) => ['max', -1, ['min', 1, ['/', ['get', TREND_PROPS.change], trendMax]]],
  fillColor: (ctx) => [
    'match',
    ['get', TREND_PROPS.status],
    ['increasing', 'decreasing'],
    ['interpolate', ['linear'], TREND_SCALE.position(ctx), ...divergingStops(TREND_COLOR_STOPS)],
    NOT_SIGNIFICANT_COLOR,
  ],
  positionOf: (change, { trendMax }) => clampUnit(change / trendMax),
  /** Colour of a significant trend; clamps beyond ±trendMax */
  color: (change, ctx) => DIVERGING_RAMP((TREND_SCALE.positionOf(change, ctx) + 1) / 2),
  rampStops: divergingRampStops,
};

const hasStatus = ({ yearKey }) => [
  'all',
  ['>', ['coalesce', ['get', STATUS_PROPS.median], 0], 0],
  ['>=', ['coalesce', ['get', yearKey], -1], 0],
];

/** Status in % of the reference median, log scaled: ±1 at STATUS_RATIO_LIMIT× either way */
export const STATUS_SCALE = {
  visible: hasStatus,
  // Guarded so features without a baseline never divide by zero; interpolate clamps above +1
  position: (ctx) => [
    'case',
    hasStatus(ctx),
    [
      '/',
      [
        'ln',
        ['max', ['/', ['get', ctx.yearKey], ['get', STATUS_PROPS.median]], 1 / STATUS_RATIO_LIMIT],
      ],
      Math.log(STATUS_RATIO_LIMIT),
    ],
    0,
  ],
  fillColor: (ctx) => [
    'interpolate',
    ['linear'],
    STATUS_SCALE.position(ctx),
    ...divergingStops(STATUS_COLOR_STOPS),
  ],
  positionOf: (pct) => {
    const ratio = Math.max(pct / 100, 1 / STATUS_RATIO_LIMIT);
    return clampUnit(Math.log(ratio) / Math.log(STATUS_RATIO_LIMIT));
  },
  /** Colour of a status in %; clamps beyond the ratio limit */
  color: (pct) => DIVERGING_RAMP((STATUS_SCALE.positionOf(pct) + 1) / 2),
  rampStops: divergingRampStops,
};

/** The scale a source of `kind` is drawn with in `mapMode` */
export const modeScale = (mapMode, kind) => {
  if (kind === 'species') return SPECIES_SCALE;
  if (mapMode === 'trend') return TREND_SCALE;
  if (mapMode === 'status') return STATUS_SCALE;
  return ANNUAL_SCALE;
};

/**
 * Fill paint and `-nodata` filter for a scale. The filter is the inverse of the
 * fill's visibility, so the two can neither overlap nor both be missing.
 */
export function scalePaint(scale, ctx) {
  const visible = scale.visible(ctx);
  return {
    fillPaint: { 'fill-color': scale.fillColor(ctx), 'fill-opacity': fillOpacity(visible) },
    filter: ['!', visible],
  };
}
