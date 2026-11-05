import { describe, expect, it } from 'vitest';

import { chosenTrendRange, clampYear, resolveTimeSelection } from './timeSelection';

const landsat = { firstYear: 1984, lastYear: 2025, years: [] };
const drone = { firstYear: 2015, lastYear: 2025, years: [] };

describe('clampYear', () => {
  it('keeps a year inside the coverage', () => {
    expect(clampYear(2000, landsat)).toBe(2000);
  });

  it('clamps a year a source switch left out of range', () => {
    expect(clampYear(1990, drone)).toBe(2015);
    expect(clampYear(2030, drone)).toBe(2025);
  });

  it('leaves the year alone without a coverage', () => {
    expect(clampYear(1990, { firstYear: null, lastYear: null })).toBe(1990);
  });
});

describe('chosenTrendRange', () => {
  it('keeps a range wide enough to fit', () => {
    expect(chosenTrendRange([2000, 2010], landsat)).toEqual([2000, 2010]);
  });

  it('holds a narrow range to the minimum span by pushing the end that did not move', () => {
    expect(chosenTrendRange([2000, 2002], landsat, 'start')).toEqual([2000, 2004]);
    expect(chosenTrendRange([2000, 2002], landsat, 'end')).toEqual([1998, 2002]);
  });

  it('stops at the edge of the coverage', () => {
    expect(chosenTrendRange([2024, 2025], landsat, 'start')).toEqual([2021, 2025]);
    expect(chosenTrendRange([1984, 1985], landsat, 'end')).toEqual([1984, 1988]);
  });

  it('stores the full record as null', () => {
    expect(chosenTrendRange([1984, 2025], landsat)).toBeNull();
  });
});

describe('resolveTimeSelection', () => {
  const selection = { year: 1990, range: [2000, 2010], coverage: landsat, mode: 'annual' };

  it('resolves the year, range, reference period and slider kind', () => {
    expect(
      resolveTimeSelection({ ...selection, coverage: { ...landsat, years: [1984, 2000, 2013] } })
    ).toEqual({
      year: 1990,
      yearCoverage: { ...landsat, years: [1984, 2000, 2013] },
      range: [2000, 2010],
      referencePeriod: { firstYear: 1984, lastYear: 2013 },
      sliderKind: 'year',
    });
  });

  it('clamps both choices to a source switched to', () => {
    const view = resolveTimeSelection({ ...selection, coverage: drone, mode: 'trend' });
    expect(view.year).toBe(2015);
    expect(view.range).toEqual([2015, 2019]);
    expect(view.sliderKind).toBe('range');
  });

  it('resolves a null range to the full record', () => {
    expect(resolveTimeSelection({ ...selection, range: null }).range).toEqual([1984, 2025]);
  });

  it('has no reference period without reference years', () => {
    expect(resolveTimeSelection({ ...selection, coverage: drone }).referencePeriod).toBeNull();
  });

  it('resolves a year before the reference period to 2014 in status mode', () => {
    const view = resolveTimeSelection({ ...selection, mode: 'status' });
    expect(view.year).toBe(2014);
    expect(view.yearCoverage.firstYear).toBe(2014);
    expect(resolveTimeSelection({ ...selection, mode: 'annual' }).year).toBe(1990);
  });

  it('keeps a year after the reference period in status mode', () => {
    expect(resolveTimeSelection({ ...selection, year: 2020, mode: 'status' }).year).toBe(2020);
  });
});
