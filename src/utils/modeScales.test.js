import { color as d3Color } from 'd3';
import { expression, featureFilter } from 'mapbox-gl/dist/style-spec/index.es.js';
import { describe, expect, it } from 'vitest';

import {
  ANNUAL_SCALE,
  modeScale,
  NOT_SIGNIFICANT_COLOR,
  scalePaint,
  SPECIES_SCALE,
  STATUS_SCALE,
  TREND_SCALE,
} from './modeScales';
import { STATUS_PROPS, STATUS_RATIO_LIMIT } from './statusMap';
import { TREND_PROPS } from './trendMap';

const YEAR_KEY = 'nKelp_Sum_2020';
const CTX = {
  yearKey: YEAR_KEY,
  maxKelp: 5000,
  dataType: 'landsat',
  species: ['Macro', 'Nereo'],
  trendMax: 200,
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

// Mapbox interpolates between ramp stops in RGB, the JS ramp in Lab; positions are
// compared exactly, so this only absorbs that
const RAMP_TOLERANCE = 8;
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

  it('trend: position and colour match for significant trends', () => {
    [-1000, -200, -137, -50, -4, 0, 4, 30, 125, 199, 200, 550].forEach((change) => {
      const properties = {
        [TREND_PROPS.status]: change < 0 ? 'decreasing' : 'increasing',
        [TREND_PROPS.change]: change,
      };
      expect(evaluate(TREND_SCALE.position(CTX), properties, 'number')).toBeCloseTo(
        TREND_SCALE.positionOf(change, CTX),
        10
      );
      expectColor(
        paintedColor(TREND_SCALE, properties),
        TREND_SCALE.color(change, CTX),
        RAMP_TOLERANCE
      );
    });
  });

  it('trend: non-significant is grey whatever the slope', () => {
    const properties = { [TREND_PROPS.status]: 'ns', [TREND_PROPS.change]: 15 };
    expectColor(paintedColor(TREND_SCALE, properties), NOT_SIGNIFICANT_COLOR, 0.5);
  });

  it('status: position and colour match across the ratio range', () => {
    const median = 400;
    [0, 1, 20, 35, 50, 99, 100, 101, 180, 200, 500, 2000].forEach((pct) => {
      const properties = { [YEAR_KEY]: (pct / 100) * median, [STATUS_PROPS.median]: median };
      // interpolate clamps its input, so only the clamped position must agree
      const position = Math.min(1, evaluate(STATUS_SCALE.position(CTX), properties, 'number'));
      expect(position).toBeCloseTo(STATUS_SCALE.positionOf(pct), 10);
      expectColor(paintedColor(STATUS_SCALE, properties), STATUS_SCALE.color(pct), RAMP_TOLERANCE);
    });
  });

  it('status: ±1 at the ratio limit, 0 at the reference', () => {
    expect(STATUS_SCALE.positionOf(100)).toBe(0);
    expect(STATUS_SCALE.positionOf(50)).toBeCloseTo(-STATUS_SCALE.positionOf(200), 10);
    expect(STATUS_SCALE.positionOf(100 / STATUS_RATIO_LIMIT)).toBeCloseTo(-1, 10);
    expect(STATUS_SCALE.positionOf(0)).toBe(-1);
    expect(STATUS_SCALE.positionOf(100 * STATUS_RATIO_LIMIT * 10)).toBe(1);
    expect(STATUS_SCALE.color(0)).toBe(STATUS_SCALE.color(100 / STATUS_RATIO_LIMIT));
  });
});

describe('legend ramp', () => {
  it('diverging ramps run from the −1 to the +1 colour of the map', () => {
    [
      [TREND_SCALE, -1],
      [TREND_SCALE, 1],
      [STATUS_SCALE, -1],
      [STATUS_SCALE, 1],
    ].forEach(([scale, end]) => {
      const stops = scale.rampStops(8, CTX);
      const [, css] = end < 0 ? stops[0] : stops[stops.length - 1];
      const properties =
        scale === TREND_SCALE
          ? { [TREND_PROPS.status]: 'increasing', [TREND_PROPS.change]: end * CTX.trendMax }
          : { [YEAR_KEY]: STATUS_RATIO_LIMIT ** end * 100, [STATUS_PROPS.median]: 100 };
      expectColor(paintedColor(scale, properties), css, 0.5);
    });
  });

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
    ['trend, insufficient', TREND_SCALE, { [TREND_PROPS.status]: 'insufficient' }, false],
    [
      'trend, not significant',
      TREND_SCALE,
      { [TREND_PROPS.status]: 'ns', [TREND_PROPS.change]: 1 },
      true,
    ],
    [
      'trend, increasing',
      TREND_SCALE,
      { [TREND_PROPS.status]: 'increasing', [TREND_PROPS.change]: 4 },
      true,
    ],
    [
      'status, ephemeral baseline',
      STATUS_SCALE,
      { [STATUS_PROPS.median]: null, [STATUS_PROPS.baseline]: 'ephemeral', [YEAR_KEY]: 50 },
      false,
    ],
    [
      'status, null year',
      STATUS_SCALE,
      { [STATUS_PROPS.median]: 100, [STATUS_PROPS.baseline]: 'kelp', [YEAR_KEY]: null },
      false,
    ],
    [
      'status, zero',
      STATUS_SCALE,
      { [STATUS_PROPS.median]: 100, [STATUS_PROPS.baseline]: 'kelp', [YEAR_KEY]: 0 },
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

describe('modeScale', () => {
  it('picks the scale by mode, with species sources always annual', () => {
    expect(modeScale('annual', 'single')).toBe(ANNUAL_SCALE);
    expect(modeScale('trend', 'single')).toBe(TREND_SCALE);
    expect(modeScale('status', 'single')).toBe(STATUS_SCALE);
    expect(modeScale('trend', 'species')).toBe(SPECIES_SCALE);
  });
});
