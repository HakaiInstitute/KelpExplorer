import { describe, expect, it } from 'vitest';

import { MODE_LEGENDS } from '../components/Legend';
import { DATASETS, DEFAULT_DATA_YEARS } from './dataSources';
import {
  DEFAULT_MAP_MODE,
  MAP_MODE_IDS,
  MAP_MODES,
  modeScale,
  resolveMapMode,
  supportsMapMode,
  urlMapMode,
} from './mapModes';
import { ANNUAL_SCALE, SPECIES_SCALE } from './modeScales';

const landsat = DEFAULT_DATA_YEARS.landsat;

describe('MAP_MODES entries', () => {
  // Guard: everything that loops over MAP_MODES relies on these being present
  it.each(Object.entries(MAP_MODES))('%s is complete', (_id, mode) => {
    expect(mode.label).toEqual(expect.any(String));
    expect(mode.tooltip.available).toEqual(expect.any(String));
    expect(mode.tooltip.unavailable).toEqual(expect.any(String));
    expect(mode.supports).toEqual(expect.any(Function));
    ['visible', 'position', 'fillColor', 'color', 'rampStops'].forEach((field) =>
      expect(mode.scale[field], field).toEqual(expect.any(Function))
    );
    expect(mode.popup).toEqual(expect.any(Function));
    Object.values(mode.urlParams).forEach((write) => expect(write).toEqual(expect.any(Function)));
  });

  it('gives every mode a legend', () => {
    expect(Object.keys(MODE_LEGENDS).sort()).toEqual([...MAP_MODE_IDS].sort());
  });

  it('falls back to a mode every dataset supports', () => {
    Object.keys(DATASETS).forEach((key) => {
      expect(supportsMapMode(DEFAULT_MAP_MODE, key, DEFAULT_DATA_YEARS[key]), key).toBe(true);
    });
  });
});

describe('map mode lookups', () => {
  it('resolves unknown modes to annual', () => {
    expect(resolveMapMode('bogus', 'landsat', landsat)).toBe('annual');
    expect(resolveMapMode('annual', 'drone', DEFAULT_DATA_YEARS.drone)).toBe('annual');
  });

  it('picks the scale by mode, with species sources always annual', () => {
    expect(modeScale('annual', 'single')).toBe(ANNUAL_SCALE);
    expect(modeScale('annual', 'species')).toBe(SPECIES_SCALE);
  });

  it('writes the mode shown to the URL', () => {
    expect(urlMapMode('bogus', 'annual')).toBe('annual');
  });
});

describe('map mode popups', () => {
  const ctx = { layerType: 'landsat', year: 2020, coverage: landsat };

  it('leaves features without the mode props to the kelp popup', () => {
    MAP_MODE_IDS.forEach((id) =>
      expect(MAP_MODES[id].popup({ ...ctx, properties: {} })).toBe(null)
    );
  });
});
