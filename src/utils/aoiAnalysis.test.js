import { describe, expect, it } from 'vitest';

import { analyzeAOI, yearlyTotals } from './aoiAnalysis';

const square = (x, properties) => ({
  type: 'Feature',
  properties,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, 0],
        [x + 0.01, 0],
        [x + 0.01, 0.01],
        [x, 0.01],
        [x, 0],
      ],
    ],
  },
});

const sums = (rows) => rows.map(({ year, sum }) => ({ year, sum }));

describe('yearlyTotals', () => {
  it('keeps null years and zero years', () => {
    const years = [
      { year: 2020, sum: 5 },
      { year: 2021, sum: null },
      { year: 2022, sum: 0 },
    ];
    expect(sums(yearlyTotals({ years }))).toEqual([
      { year: 2020, sum: 5 },
      { year: 2021, sum: null },
      { year: 2022, sum: 0 },
    ]);
  });

  it('sums species and is null only when every species is', () => {
    const years = [
      { year: 2020, species: 'Macro', sum: 2 },
      { year: 2020, species: 'Nereo', sum: null },
      { year: 2021, species: 'Macro', sum: null },
      { year: 2021, species: 'Nereo', sum: null },
      { year: 2022, species: 'Macro', sum: 1 },
      { year: 2022, species: 'Nereo', sum: 3 },
    ];
    expect(sums(yearlyTotals({ years }))).toEqual([
      { year: 2020, sum: 2 },
      { year: 2021, sum: null },
      { year: 2022, sum: 4 },
    ]);
  });

  it('counts only the hexagons with data each year', () => {
    const aoi = { features: [square(-0.005, {})] };
    aoi.features[0].geometry.coordinates[0] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ];
    const landsat = {
      features: [
        square(0, { nKelp_Sum_2020: 10, nKelp_Sum_2021: 4 }),
        square(0.02, { nKelp_Sum_2020: 20, nKelp_Sum_2021: null }),
      ],
    };
    const result = analyzeAOI(aoi, { landsat }, { landsat: { years: [2020, 2021] } });
    const [y2020, y2021] = yearlyTotals(result.landsat);

    expect(result.landsat.hexCount).toBe(2);
    expect(y2020).toMatchObject({ sum: 30, hexes: 2 });
    expect(y2021).toMatchObject({ sum: 4, hexes: 1 });
    expect(y2021.area).toBeCloseTo(y2020.area / 2);
  });

  it('counts a species hexagon when any species has data', () => {
    const aoi = { features: [square(0, {})] };
    const aco = {
      features: [square(0, { nKelp_Sum_2020_Macro: null, nKelp_Sum_2020_Nereo: 0 })],
    };
    const result = analyzeAOI(
      aoi,
      { aco },
      { aco: { years: [2020], species: ['Macro', 'Nereo'] } }
    );
    expect(yearlyTotals(result.aco)[0]).toMatchObject({ sum: 0, hexes: 1 });
  });

  it('returns an empty series without data', () => {
    expect(yearlyTotals(null)).toEqual([]);
  });
});
