import { interpolateViridis } from 'd3-scale-chromatic';
import { describe, expect, it } from 'vitest';

import {
  createColorSteps,
  getKelpColor,
  getPixelToM2,
  getSpeciesColor,
  getSpeciesDisplayName,
  kelpColorScale,
  normalizedValueAtColorPosition,
} from './colorScale';

describe('getPixelToM2', () => {
  it('returns 900 for regions (DFO pixel conversion)', () => {
    expect(getPixelToM2('regions')).toBe(900);
  });

  it('returns 1 for all pre-scaled data types', () => {
    expect(getPixelToM2('landsat')).toBe(1);
    expect(getPixelToM2('sentinel')).toBe(1);
    expect(getPixelToM2('planet')).toBe(1);
    expect(getPixelToM2('drone')).toBe(1);
    expect(getPixelToM2('aco')).toBe(1);
  });
});

describe('kelpColorScale', () => {
  it('returns a valid CSS color string', () => {
    const color = kelpColorScale(0.5, 'landsat');
    expect(color).toMatch(/^rgb\(|^#/);
  });

  it('returns different colors for different normalized values', () => {
    const low = kelpColorScale(0.1, 'landsat');
    const high = kelpColorScale(0.9, 'landsat');
    expect(low).not.toBe(high);
  });

  // Powers are tuned per data type, so only the shape of the ramp is asserted
  it.each(['landsat', 'sentinel', 'planet', 'drone', 'aco', 'regions'])(
    'ramps from the yellow to the purple end of viridis for %s',
    (dataType) => {
      expect(kelpColorScale(0, dataType)).toBe(interpolateViridis(1));
      expect(kelpColorScale(1, dataType)).toBe(interpolateViridis(0));
    }
  );

  it('defaults to landsat when no dataType provided', () => {
    const defaultColor = kelpColorScale(0.5);
    const landsat = kelpColorScale(0.5, 'landsat');
    expect(defaultColor).toBe(landsat);
  });
});

describe('normalizedValueAtColorPosition', () => {
  it('pins the ends of the ramp to the ends of the data range', () => {
    expect(normalizedValueAtColorPosition(0, 'landsat')).toBeCloseTo(0);
    expect(normalizedValueAtColorPosition(1, 'landsat')).toBeCloseTo(1);
  });

  it('inverts kelpColorScale so an even ramp spans all of viridis', () => {
    // Channels can differ by a couple of steps from rounding in the pow
    // round-trip; a broken inverse would be off by tens
    const TOLERANCE = 2;
    const channels = (color) => {
      const rgb = color.startsWith('#')
        ? [color.slice(1, 3), color.slice(3, 5), color.slice(5, 7)].map((c) => parseInt(c, 16))
        : color.match(/\d+/g).map(Number);
      return rgb;
    };

    for (const dataType of ['landsat', 'drone', 'sentinel']) {
      for (const position of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const value = normalizedValueAtColorPosition(position, dataType);
        // Sampling the scale at these values walks viridis at an even pace,
        // regardless of the power the data type uses
        const actual = channels(kelpColorScale(value, dataType));
        const expected = channels(interpolateViridis(1 - position));
        actual.forEach((channel, i) =>
          expect(Math.abs(channel - expected[i])).toBeLessThanOrEqual(TOLERANCE)
        );
      }
    }
  });

  it('increases monotonically along the ramp', () => {
    const positions = [0, 0.2, 0.4, 0.6, 0.8, 1];
    for (const dataType of ['landsat', 'planet', 'drone', 'regions']) {
      const values = positions.map((p) => normalizedValueAtColorPosition(p, dataType));
      for (let i = 1; i < values.length; i++) {
        expect(values[i]).toBeGreaterThan(values[i - 1]);
      }
    }
  });
});

describe('createColorSteps', () => {
  it('starts with white for zero kelp', () => {
    const steps = createColorSteps(10000, 'landsat');
    expect(steps[0]).toBe('#ffffff');
  });

  it('returns fallback steps when maxValue is 0', () => {
    const steps = createColorSteps(0, 'landsat');
    expect(steps[0]).toBe('#ffffff');
    expect(steps.length).toBeGreaterThan(1);
  });

  it('returns fallback steps when maxValue is null', () => {
    const steps = createColorSteps(null, 'drone');
    expect(steps[0]).toBe('#ffffff');
    expect(steps.length).toBeGreaterThan(1);
  });

  it('produces thresholds in ascending order', () => {
    const steps = createColorSteps(50000, 'landsat');
    // Steps alternate: color, threshold, color, threshold...
    // First element is the default color, then pairs of [threshold, color]
    const thresholds = [];
    for (let i = 1; i < steps.length; i += 2) {
      thresholds.push(steps[i]);
    }
    for (let i = 1; i < thresholds.length; i++) {
      expect(thresholds[i]).toBeGreaterThan(thresholds[i - 1]);
    }
  });

  it('uses the same thresholds for every data type', () => {
    const thresholdsFor = (dataType) =>
      createColorSteps(50000, dataType).filter((_, i) => i % 2 === 1);
    const landsat = thresholdsFor('landsat');
    for (const dataType of ['sentinel', 'planet', 'drone', 'aco', 'regions']) {
      expect(thresholdsFor(dataType)).toEqual(landsat);
    }
  });

  it('colours any value above zero', () => {
    // The first threshold sits just above 0, so sparse kelp is never white
    const steps = createColorSteps(50000, 'landsat');
    expect(steps[1]).toBeGreaterThan(0);
    expect(steps[1]).toBeLessThan(1);
    expect(getKelpColor(0.5, 50000, 'landsat')).not.toBe('#ffffff');
  });
});

describe('getKelpColor', () => {
  it('returns white for zero value', () => {
    expect(getKelpColor(0, 10000, 'landsat')).toBe('#ffffff');
  });

  it('returns a color for non-zero values', () => {
    const color = getKelpColor(5000, 10000, 'landsat');
    expect(color).not.toBe('#ffffff');
    expect(color).toMatch(/^rgb\(|^#/);
  });

  it('returns consistent colors with createColorSteps bucketing', () => {
    // A value at 50% of max should get the same color from both functions
    const maxValue = 10000;
    const dataType = 'landsat';
    const steps = createColorSteps(maxValue, dataType);
    const directColor = getKelpColor(5000, maxValue, dataType);

    // Find which bucket 5000 falls into in the steps array
    let expectedColor = steps[0]; // default (white)
    for (let i = 1; i < steps.length; i += 2) {
      if (steps[i] <= 5000) {
        expectedColor = steps[i + 1];
      }
    }
    expect(directColor).toBe(expectedColor);
  });
});

describe('getSpeciesColor', () => {
  it('returns correct colors for known species', () => {
    expect(getSpeciesColor('Macro')).toBe('#ef4444');
    expect(getSpeciesColor('Nereo')).toBe('#3b82f6');
    expect(getSpeciesColor('Mixed')).toBe('#10b981');
  });

  it('returns orange fallback for unknown species', () => {
    expect(getSpeciesColor('Unknown')).toBe('#f59e0b');
  });
});

describe('getSpeciesDisplayName', () => {
  it('returns full scientific names by default', () => {
    expect(getSpeciesDisplayName('Macro')).toBe('Macrocystis pyrifera');
    expect(getSpeciesDisplayName('Nereo')).toBe('Nereocystis luetkeana');
    expect(getSpeciesDisplayName('Mixed')).toBe('Mixed');
  });

  it('returns short names when short=true', () => {
    expect(getSpeciesDisplayName('Macro', true)).toBe('M. pyrifera');
    expect(getSpeciesDisplayName('Nereo', true)).toBe('N. luetkeana');
  });

  it('returns the input string for unknown species', () => {
    expect(getSpeciesDisplayName('Unknown')).toBe('Unknown');
    expect(getSpeciesDisplayName('Unknown', true)).toBe('Unknown');
  });
});
