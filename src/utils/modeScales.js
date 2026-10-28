/**
 * How each map mode colours a hexagon, defined once per mode. A scale states, as
 * Mapbox expressions, whether a hexagon is coloured (`visible`) and where it sits
 * on its ramp (`position`); the fill paint and the `-nodata` filter are derived
 * from those, so a hexagon is always either filled or hatched. The JS side
 * (`color`, `positionOf`, `rampStops`) is what the legend and charts sample, and
 * modeScales.test.js evaluates the expressions to pin the two together.
 *
 * Every scale method takes one context: `{ yearKey, maxKelp, dataType, species }`.
 */

import {
  createColorSteps,
  getKelpColor,
  kelpColorScale,
  normalizedValueAtColorPosition,
} from './colorScale';
import { fillOpacity } from './fillOpacity';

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
