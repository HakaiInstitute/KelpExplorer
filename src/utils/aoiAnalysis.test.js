import { describe, expect, it } from 'vitest';

import { yearlyTotals } from './aoiAnalysis';

describe('yearlyTotals', () => {
  it('keeps null years and zero years', () => {
    const years = [
      { year: 2020, sum: 5 },
      { year: 2021, sum: null },
      { year: 2022, sum: 0 },
    ];
    expect(yearlyTotals({ years })).toEqual([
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
    expect(yearlyTotals({ years })).toEqual([
      { year: 2020, sum: 2 },
      { year: 2021, sum: null },
      { year: 2022, sum: 4 },
    ]);
  });

  it('returns an empty series without data', () => {
    expect(yearlyTotals(null)).toEqual([]);
  });
});
