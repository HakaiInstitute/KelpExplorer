import { describe, expect, it } from 'vitest';

import { AREA_METHOD_ROWS, AREA_METHODS, areaMethodSources } from './annualArea';
import { DATASETS } from './dataSources';

describe('AREA_METHODS', () => {
  it('fills every row for every single-value dataset, hidden or not', () => {
    Object.entries(DATASETS)
      .filter(([, dataset]) => dataset.kind === 'single')
      .forEach(([key]) => {
        AREA_METHOD_ROWS.forEach(({ key: row }) => {
          expect(AREA_METHODS[key]?.[row], `${key}.${row}`).toBeTruthy();
        });
      });
  });

  it('only describes datasets that exist', () => {
    Object.keys(AREA_METHODS).forEach((key) => expect(DATASETS).toHaveProperty(key));
  });
});

describe('areaMethodSources', () => {
  it('is every visible single-value dataset, in DATASETS order', () => {
    const expected = Object.keys(DATASETS).filter(
      (key) => DATASETS[key].kind === 'single' && !DATASETS[key].hidden
    );
    expect(areaMethodSources()).toEqual(expected);
  });
});
