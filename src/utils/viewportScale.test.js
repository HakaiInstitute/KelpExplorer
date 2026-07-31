import { describe, expect, it } from 'vitest';

import { computeSigmaClippedMax } from './colorScale';
import { buildViewportIndex, maxInBounds } from './viewportScale';

// Source configs as Map.jsx passes them, from SINGLE_VALUE_SOURCES / SPECIES_SOURCES
const PLANET = { firstYear: 2021, lastYear: 2025, suffixes: [''] };
const DRONE = { firstYear: 2015, lastYear: 2025, suffixes: ['_Macro', '_Nereo', '_Mixed'] };

/** Square polygon feature centred on (lng, lat) with the given yearly values */
const hexAt = (lng, lat, properties) => ({
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [lng - 0.1, lat - 0.1],
        [lng + 0.1, lat - 0.1],
        [lng + 0.1, lat + 0.1],
        [lng - 0.1, lat + 0.1],
        [lng - 0.1, lat - 0.1],
      ],
    ],
  },
  properties,
});

describe('buildViewportIndex', () => {
  it('collects one entry per feature with kelp, keyed by bbox', () => {
    const index = buildViewportIndex(
      [
        hexAt(-128, 51, { nKelp_Sum_2021: 100, nKelp_Sum_2022: 200 }),
        hexAt(-125, 49, { nKelp_Sum_2021: 300 }),
      ],
      PLANET
    );

    expect(index).toHaveLength(2);
    expect(index[0].values).toEqual([100, 200]);
    expect(index[0].bbox[0]).toBeCloseTo(-128.1);
    expect(index[0].bbox[2]).toBeCloseTo(-127.9);
  });

  it('skips features with no positive values in any year', () => {
    const index = buildViewportIndex(
      [
        hexAt(-128, 51, { nKelp_Sum_2021: 0, nKelp_Sum_2022: null }),
        hexAt(-125, 49, { nKelp_Sum_2021: 5 }),
      ],
      PLANET
    );

    expect(index).toHaveLength(1);
    expect(index[0].values).toEqual([5]);
  });

  it('sums species suffixes into a single per-year total for drone data', () => {
    const index = buildViewportIndex(
      [
        hexAt(-128, 51, {
          nKelp_Sum_2020_Macro: 10,
          nKelp_Sum_2020_Nereo: 20,
          nKelp_Sum_2020_Mixed: 30,
        }),
      ],
      DRONE
    );

    expect(index[0].values).toEqual([60]);
  });

  it('ignores years outside the source range', () => {
    const index = buildViewportIndex([hexAt(-128, 51, { nKelp_Sum_2019: 999 })], PLANET);
    expect(index).toHaveLength(0);
  });
});

describe('maxInBounds', () => {
  const index = buildViewportIndex(
    [
      hexAt(-128, 51, { nKelp_Sum_2021: 100, nKelp_Sum_2022: 120 }),
      hexAt(-125, 49, { nKelp_Sum_2021: 50000 }),
    ],
    PLANET
  );

  // Sigma is passed explicitly throughout so these assert the bounds filtering
  // rather than whatever clip the app is currently tuned to
  it('scales to the whole dataset when bounds are null', () => {
    expect(maxInBounds(index, null, 2)).toBe(computeSigmaClippedMax([100, 120, 50000], 2));
  });

  it('excludes features whose bbox lies outside the bounds', () => {
    // A view around the first hexagon only
    expect(maxInBounds(index, [-129, 50, -127, 52], 2)).toBe(computeSigmaClippedMax([100, 120], 2));
  });

  it('includes features that merely overlap the bounds edge', () => {
    // Bounds clip the first hexagon's left half — it still counts
    expect(maxInBounds(index, [-128, 50, -127, 52], 2)).toBe(computeSigmaClippedMax([100, 120], 2));
  });

  it('narrows the max as sigma tightens', () => {
    const wide = maxInBounds(index, null, 2);
    const tight = maxInBounds(index, null, 1);
    expect(tight).toBeLessThan(wide);
  });

  it('returns 0 when no feature is in view', () => {
    expect(maxInBounds(index, [0, 0, 1, 1])).toBe(0);
  });

  it('returns 0 for a missing index', () => {
    expect(maxInBounds(null, [-129, 50, -127, 52])).toBe(0);
  });
});
