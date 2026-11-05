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
import { ANNUAL_SCALE, SPECIES_SCALE, STATUS_SCALE, TREND_SCALE } from './modeScales';
import { STATUS_PROPS } from './statusMap';
import { TREND_PROPS } from './trendMap';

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
    expect(mode.yearCoverage).toEqual(expect.any(Function));
    expect(['year', 'range']).toContain(mode.slider);
    expect(mode.popup).toEqual(expect.any(Function));
    expect(Object.keys(mode.detail({ trendRange: null, referencePeriod: null })).sort()).toEqual([
      'referencePeriod',
      'trendMax',
      'trendRange',
    ]);
    Object.values(mode.urlParams).forEach((write) => expect(write).toEqual(expect.any(Function)));
    if ('annotate' in mode) expect(mode.annotate).toEqual(expect.any(Function));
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
  it('resolves unsupported modes to annual', () => {
    expect(resolveMapMode('trend', 'drone', DEFAULT_DATA_YEARS.drone)).toBe('annual');
    expect(resolveMapMode('status', 'aco', DEFAULT_DATA_YEARS.aco)).toBe('annual');
    expect(resolveMapMode('trend', 'landsat', landsat)).toBe('trend');
  });

  it('picks the scale by mode, with species sources always annual', () => {
    expect(modeScale('annual', 'single')).toBe(ANNUAL_SCALE);
    expect(modeScale('trend', 'single')).toBe(TREND_SCALE);
    expect(modeScale('status', 'single')).toBe(STATUS_SCALE);
    expect(modeScale('trend', 'species')).toBe(SPECIES_SCALE);
  });

  it('writes the mode shown to the URL', () => {
    expect(urlMapMode('status', 'annual')).toBe('annual');
    expect(urlMapMode('trend', 'trend')).toBe('trend');
  });
});

describe('map mode popups', () => {
  const ctx = { layerType: 'landsat', year: 2020, coverage: landsat, trendRange: [2000, 2020] };

  it('leaves features without the mode props to the kelp popup', () => {
    MAP_MODE_IDS.forEach((id) =>
      expect(MAP_MODES[id].popup({ ...ctx, properties: {} })).toBe(null)
    );
  });

  it('labels the trend popup with the fitted range', () => {
    const properties = { [TREND_PROPS.status]: 'ns', [TREND_PROPS.pValue]: 0.4 };
    expect(MAP_MODES.trend.popup({ ...ctx, properties })).toContain('Trend 2000–2020');
  });

  it('labels the status popup with the reference period', () => {
    const properties = {
      [STATUS_PROPS.baseline]: 'kelp',
      [STATUS_PROPS.median]: 100,
      nKelp_Sum_2020: 50,
    };
    expect(MAP_MODES.status.popup({ ...ctx, properties })).toContain('2020 vs 1984–2013');
  });
});

describe('map mode detail panel', () => {
  it('passes the trend range only in trend mode, the reference period only in status', () => {
    const args = {
      trendRange: [2000, 2020],
      trendMax: 12,
      referencePeriod: { firstYear: 1984, lastYear: 2013 },
    };
    expect(MAP_MODES.annual.detail(args)).toEqual({
      trendRange: null,
      trendMax: null,
      referencePeriod: null,
    });
    expect(MAP_MODES.trend.detail(args)).toEqual({
      trendRange: [2000, 2020],
      trendMax: 12,
      referencePeriod: null,
    });
    expect(MAP_MODES.status.detail(args)).toEqual({
      trendRange: null,
      trendMax: null,
      referencePeriod: { firstYear: 1984, lastYear: 2013 },
    });
  });
});

describe('yearCoverage', () => {
  const coverage = { firstYear: 1984, lastYear: 2025, years: [1984, 2013, 2014] };

  it('leaves annual and trend coverage whole', () => {
    expect(MAP_MODES.annual.yearCoverage(coverage)).toBe(coverage);
    expect(MAP_MODES.trend.yearCoverage(coverage)).toBe(coverage);
  });

  it('starts status after the reference period', () => {
    expect(MAP_MODES.status.yearCoverage(coverage)).toEqual({ ...coverage, firstYear: 2014 });
  });

  it('leaves a status coverage that starts later or has no bounds', () => {
    const late = { firstYear: 2015, lastYear: 2025, years: [] };
    expect(MAP_MODES.status.yearCoverage(late)).toBe(late);
    const none = { firstYear: null, lastYear: null, years: [] };
    expect(MAP_MODES.status.yearCoverage(none)).toBe(none);
  });
});
