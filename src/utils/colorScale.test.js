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

  it('returns different colors for landsat vs drone at same value', () => {
    const landsat = kelpColorScale(0.5, 'landsat');
    const drone = kelpColorScale(0.5, 'drone');
    expect(landsat).not.toBe(drone);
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
    // Channels can differ by 1 from rounding in the pow round-trip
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
          expect(Math.abs(channel - expected[i])).toBeLessThanOrEqual(1)
        );
      }
    }
  });

  it('places the mid colour lower in the data range as the power grows', () => {
    const landsat = normalizedValueAtColorPosition(0.5, 'landsat'); // power 10
    const drone = normalizedValueAtColorPosition(0.5, 'drone'); // power 0.5
    expect(landsat).toBeLessThan(drone);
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

  it('includes a 0.001 threshold for drone data', () => {
    const steps = createColorSteps(1000, 'drone');
    expect(steps).toContain(0.001);
  });

  it('does not include a 0.001 threshold for landsat data', () => {
    const steps = createColorSteps(50000, 'landsat');
    expect(steps).not.toContain(0.001);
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
