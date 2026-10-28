import { color as d3Color } from 'd3';
import { expression, featureFilter } from 'mapbox-gl/dist/style-spec/index.es.js';
import { describe, expect, it } from 'vitest';

import { ANNUAL_SCALE, scalePaint, SPECIES_SCALE } from './modeScales';

const YEAR_KEY = 'nKelp_Sum_2020';
const CTX = {
  yearKey: YEAR_KEY,
  maxKelp: 5000,
  dataType: 'landsat',
  species: ['Macro', 'Nereo'],
};
const ZOOM = 10;

// Evaluate Mapbox expressions the way the map does
const evaluate = (expr, properties, type) => {
  const parsed = expression.createExpression(expr, { type });
  if (parsed.result !== 'success') throw new Error(JSON.stringify(parsed.value));
  return parsed.value.evaluate({ zoom: ZOOM }, { type: 'Polygon', properties });
};
const evaluateFilter = (filter, properties) =>
  featureFilter(filter).filter({ zoom: ZOOM }, { type: 3, properties });

const rgb = (css) => {
  const { r, g, b } = d3Color(css).rgb();
  return [r, g, b];
};
const mapRgb = (mapColor) => [mapColor.r * 255, mapColor.g * 255, mapColor.b * 255];

const expectColor = (mapColor, css, tolerance) =>
  mapRgb(mapColor).forEach((channel, i) =>
    expect(Math.abs(channel - rgb(css)[i])).toBeLessThanOrEqual(tolerance)
  );

const paintedColor = (scale, properties) => evaluate(scale.fillColor(CTX), properties, 'color');

describe('expression vs JS colour', () => {
  it('annual: every value lands on the same Viridis step', () => {
    [0, 1e-7, 1e-6, 1, 77, 1250, 2499.9, 2500, 4999, 5000, 12000].forEach((value) => {
      expectColor(
        paintedColor(ANNUAL_SCALE, { [YEAR_KEY]: value }),
        ANNUAL_SCALE.color(value, CTX),
        0.5
      );
    });
  });

  it('annual species: the summed columns land on the same Viridis step', () => {
    [
      [0, null],
      [100, null],
      [null, 2600],
      [1200, 3400],
      [9000, 9000],
    ].forEach(([macro, nereo]) => {
      const properties = { [`${YEAR_KEY}_Macro`]: macro, [`${YEAR_KEY}_Nereo`]: nereo };
      expectColor(
        paintedColor(SPECIES_SCALE, properties),
        SPECIES_SCALE.color((macro ?? 0) + (nereo ?? 0), CTX),
        0.5
      );
    });
  });
});

describe('legend ramp', () => {
  it('annual ramp spans the colours of the zero and max steps', () => {
    const stops = ANNUAL_SCALE.rampStops(8, CTX);
    expect(stops[0][1]).toBe(ANNUAL_SCALE.color(1e-6, CTX));
    expect(stops[stops.length - 1][1]).toBe(ANNUAL_SCALE.color(CTX.maxKelp, CTX));
  });
});

describe('fill vs no-data hatch', () => {
  const CASES = [
    ['annual, null year', ANNUAL_SCALE, { [YEAR_KEY]: null }, false],
    ['annual, missing year', ANNUAL_SCALE, {}, false],
    ['annual, zero', ANNUAL_SCALE, { [YEAR_KEY]: 0 }, true],
    ['annual, kelp', ANNUAL_SCALE, { [YEAR_KEY]: 300 }, true],
    ['species, no columns', SPECIES_SCALE, {}, false],
    ['species, null columns', SPECIES_SCALE, { [`${YEAR_KEY}_Macro`]: null }, false],
    ['species, one column', SPECIES_SCALE, { [`${YEAR_KEY}_Nereo`]: 0 }, true],
    [
      'species, both columns',
      SPECIES_SCALE,
      { [`${YEAR_KEY}_Macro`]: 10, [`${YEAR_KEY}_Nereo`]: 5 },
      true,
    ],
  ];

  it.each(CASES)('%s: exactly one of fill or hatch', (_, scale, properties, filled) => {
    const { fillPaint, filter } = scalePaint(scale, CTX);
    const opacity = evaluate(fillPaint['fill-opacity'], properties, 'number');
    expect(opacity > 0).toBe(filled);
    expect(evaluateFilter(filter, properties)).toBe(!filled);
  });
});
