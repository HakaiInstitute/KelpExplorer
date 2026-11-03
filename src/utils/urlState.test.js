import { describe, expect, it } from 'vitest';

import { applyMapUrlState, parseMapUrlState } from './urlState';

const state = { dataSource: 'landsat', view: null, year: 2020, mapMode: 'annual' };

describe('searched areas in the URL', () => {
  it('are on unless the URL turns them off', () => {
    expect(parseMapUrlState(new URLSearchParams('')).searchedVisible).toBe(true);
    expect(parseMapUrlState(new URLSearchParams('searched=0')).searchedVisible).toBe(false);
  });

  it('only write the param when turned off', () => {
    const on = applyMapUrlState(new URLSearchParams('searched=0'), {
      ...state,
      searchedVisible: true,
    });
    const off = applyMapUrlState(new URLSearchParams(''), { ...state, searchedVisible: false });

    expect(on.has('searched')).toBe(false);
    expect(off.get('searched')).toBe('0');
  });
});
