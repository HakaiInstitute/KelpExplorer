import { describe, expect,it } from 'vitest';

import {
  createColorSteps,
  getKelpColor,
  getPixelToM2,
  getSpeciesColor,
  getSpeciesDisplayName,
  kelpColorScale,
  SPECIES_COLORS,
} from './colorScale';

describe('getPixelToM2', () => {
  it('returns 900 for regions (DFO pixel conversion)', () => {
    expect(getPixelToM2('regions')).toBe(900);
  });

  it('returns 1 for all pre-scaled data types', () => {
    expect(getPixelToM2('satellite')).toBe(1);
    expect(getPixelToM2('sentinel')).toBe(1);
    expect(getPixelToM2('planet')).toBe(1);
    expect(getPixelToM2('drone')).toBe(1);
    expect(getPixelToM2('aco')).toBe(1);
  });
});

describe('kelpColorScale', () => {
  it('returns a valid CSS color string', () => {
    const color = kelpColorScale(0.5, 'satellite');
    expect(color).toMatch(/^rgb\(|^#/);
  });

  it('returns different colors for different normalized values', () => {
    const low = kelpColorScale(0.1, 'satellite');
    const high = kelpColorScale(0.9, 'satellite');
    expect(low).not.toBe(high);
  });

  it('returns different colors for satellite vs drone at same value', () => {
    const satellite = kelpColorScale(0.5, 'satellite');
    const drone = kelpColorScale(0.5, 'drone');
    expect(satellite).not.toBe(drone);
  });

  it('uses the same transformation for sentinel and planet', () => {
    const sentinel = kelpColorScale(0.5, 'sentinel');
    const planet = kelpColorScale(0.5, 'planet');
    expect(sentinel).toBe(planet);
  });

  it('uses the same transformation for drone, aco, and regions', () => {
    const drone = kelpColorScale(0.5, 'drone');
    const aco = kelpColorScale(0.5, 'aco');
    const regions = kelpColorScale(0.5, 'regions');
    expect(drone).toBe(aco);
    expect(aco).toBe(regions);
  });

  it('defaults to satellite when no dataType provided', () => {
    const defaultColor = kelpColorScale(0.5);
    const satellite = kelpColorScale(0.5, 'satellite');
    expect(defaultColor).toBe(satellite);
  });
});

describe('createColorSteps', () => {
  it('starts with white for zero kelp', () => {
    const steps = createColorSteps(10000, 'satellite');
    expect(steps[0]).toBe('#ffffff');
  });

  it('returns fallback steps when maxValue is 0', () => {
    const steps = createColorSteps(0, 'satellite');
    expect(steps[0]).toBe('#ffffff');
    expect(steps.length).toBeGreaterThan(1);
  });

  it('returns fallback steps when maxValue is null', () => {
    const steps = createColorSteps(null, 'drone');
    expect(steps[0]).toBe('#ffffff');
    expect(steps.length).toBeGreaterThan(1);
  });

  it('produces thresholds in ascending order', () => {
    const steps = createColorSteps(50000, 'satellite');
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

  it('does not include a 0.001 threshold for satellite data', () => {
    const steps = createColorSteps(50000, 'satellite');
    expect(steps).not.toContain(0.001);
  });
});

describe('getKelpColor', () => {
  it('returns white for zero value', () => {
    expect(getKelpColor(0, 10000, 'satellite')).toBe('#ffffff');
  });

  it('returns a color for non-zero values', () => {
    const color = getKelpColor(5000, 10000, 'satellite');
    expect(color).not.toBe('#ffffff');
    expect(color).toMatch(/^rgb\(|^#/);
  });

  it('returns consistent colors with createColorSteps bucketing', () => {
    // A value at 50% of max should get the same color from both functions
    const maxValue = 10000;
    const dataType = 'satellite';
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
