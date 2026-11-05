import { describe, expect, it, vi } from 'vitest';

import { createSourceController } from './sourceController';
import { STATUS_PROPS } from './statusMap';
import { TREND_PROPS } from './trendMap';

const YEARS = Array.from({ length: 12 }, (_, i) => 2000 + i);
const coverage = { years: YEARS, firstYear: 2000, lastYear: 2011, species: [] };

// Rising kelp, so every range fits a significant trend
const landsatData = () => ({
  type: 'FeatureCollection',
  features: [1, 2, 3].map((id) => ({
    id,
    type: 'Feature',
    geometry: null,
    properties: Object.fromEntries(YEARS.map((year, i) => [`nKelp_Sum_${year}`, id * (i + 1)])),
  })),
});

/** The map methods the controller calls, recording what it does */
const fakeMap = () => {
  const layers = {};
  const sources = {};
  const images = new Set();
  return {
    layers,
    sources,
    addSource: vi.fn((id, spec) => {
      sources[id] = { spec, setData: vi.fn() };
    }),
    getSource: (id) => sources[id],
    addLayer: vi.fn((layer) => {
      layers[layer.id] = layer;
    }),
    getLayer: (id) => layers[id],
    hasImage: (id) => images.has(id),
    addImage: (id) => images.add(id),
    setPaintProperty: vi.fn(),
    setFilter: vi.fn(),
    setLayoutProperty: vi.fn(),
  };
};

const view = { year: 2005, mode: 'annual', range: null, visible: true };

// Hexagons searched without stats: no kelp values at all
const searchedData = () => ({
  type: 'FeatureCollection',
  features: [4, 5].map((id) => ({
    id,
    type: 'Feature',
    geometry: null,
    properties: { status: 'no_kelp' },
  })),
});

const setup = ({ key = 'landsat', data = landsatData(), searched, visible = true } = {}) => {
  const map = fakeMap();
  const clearHover = vi.fn();
  const controller = createSourceController(map, { key, data, coverage, searched, clearHover });
  expect(controller.build({ ...view, visible })).toBe(true);
  const setData = map.sources[controller.sourceId].setData;
  vi.clearAllMocks();
  return { map, controller, clearHover, setData, data };
};

describe('createSourceController build', () => {
  it('adds the source and its layers, visible or not', () => {
    const { map } = setup({ visible: false });

    expect(Object.keys(map.layers)).toEqual([
      'landsat-hexagons-fill',
      'landsat-hexagons-nodata',
      'landsat-hexagons-outline',
      'landsat-hexagons-selected',
    ]);
    expect(map.layers['landsat-hexagons-fill'].layout.visibility).toBe('none');
  });

  it('draws searched hexagons from their own source, under the fill', () => {
    const { map } = setup({ searched: searchedData(), visible: false });

    expect(map.sources['landsat-hexagons-searched'].spec.data.features).toHaveLength(2);
    expect(Object.keys(map.layers).slice(0, 3)).toEqual([
      'landsat-hexagons-searched-fill',
      'landsat-hexagons-searched-outline',
      'landsat-hexagons-fill',
    ]);
    expect(map.layers['landsat-hexagons-searched-outline'].layout.visibility).toBe('none');
  });

  it('builds searched hexagons hidden unless their checkbox is on', () => {
    const map = fakeMap();
    const build = (searchedVisible) =>
      createSourceController(map, {
        key: 'landsat',
        data: landsatData(),
        coverage,
        searched: searchedData(),
      }).build({ ...view, searchedVisible });

    build(false);
    expect(map.layers['landsat-hexagons-searched-fill'].layout.visibility).toBe('none');
    build(true);
    expect(map.layers['landsat-hexagons-searched-fill'].layout.visibility).toBe('visible');
  });

  it('adds no searched source when there are none', () => {
    const { map } = setup({ searched: { type: 'FeatureCollection', features: [] } });
    expect(map.sources['landsat-hexagons-searched']).toBeUndefined();
  });

  it('reports a colour-scale max', () => {
    const { controller } = setup();
    expect(controller.maxKelp).toBeGreaterThan(0);
  });

  it('annotates its own copy, leaving the GeoJSON it was given untouched', () => {
    const { map, controller, data } = setup();
    const before = JSON.stringify(data);

    controller.repaint({ ...view, range: [2002, 2009] });

    expect(JSON.stringify(data)).toBe(before);
    const copy = map.sources['landsat-hexagons'].spec.data.features[0].properties;
    expect(copy[TREND_PROPS.status]).toBe('increasing');
    expect(copy[STATUS_PROPS.baseline]).toBeDefined();
  });

  it('refuses data it cannot draw', () => {
    const controller = createSourceController(fakeMap(), {
      key: 'landsat',
      data: { features: [] },
      coverage: { years: [] },
    });
    expect(controller.build(view)).toBe(false);
  });
});

describe('createSourceController repaint', () => {
  it('only swaps the paint on a year change', () => {
    const { map, controller, setData, clearHover } = setup();

    controller.repaint({ ...view, year: 2006 });

    expect(setData).not.toHaveBeenCalled();
    expect(clearHover).not.toHaveBeenCalled();
    expect(map.setLayoutProperty).not.toHaveBeenCalled();
    expect(map.setPaintProperty).toHaveBeenCalledWith(
      'landsat-hexagons-fill',
      'fill-color',
      expect.anything()
    );
    expect(map.setFilter).toHaveBeenCalledWith('landsat-hexagons-nodata', expect.anything());
  });

  it('refits a visible source once on a range change, and drops its hover', () => {
    const { controller, setData, clearHover } = setup();

    controller.repaint({ ...view, mode: 'trend', range: [2002, 2009] });

    expect(setData).toHaveBeenCalledTimes(1);
    expect(clearHover).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the same view is applied again', () => {
    const { map, controller, setData } = setup();
    const trend = { ...view, mode: 'trend', range: [2002, 2009] };
    controller.repaint(trend);
    controller.repaint({ ...trend, range: null });
    vi.clearAllMocks();

    controller.repaint({ ...trend, range: null });
    // The full record, spelled out, is the same fit
    controller.repaint({ ...trend, range: [2000, 2011] });

    expect(setData).not.toHaveBeenCalled();
    expect(map.setPaintProperty).not.toHaveBeenCalled();
    expect(map.setFilter).not.toHaveBeenCalled();
  });

  it('leaves a hidden source alone until it is shown', () => {
    const { map, controller, setData } = setup({ visible: false });

    controller.repaint({ ...view, visible: false, year: 2006, range: [2002, 2009] });
    controller.repaint({ ...view, visible: false, year: 2007, range: [2003, 2010] });

    expect(setData).not.toHaveBeenCalled();
    expect(map.setPaintProperty).not.toHaveBeenCalled();
    expect(map.setLayoutProperty).not.toHaveBeenCalled();

    controller.repaint({ ...view, year: 2007, range: [2003, 2010] });

    expect(setData).toHaveBeenCalledTimes(1);
    expect(map.setLayoutProperty).toHaveBeenCalledWith(
      'landsat-hexagons-fill',
      'visibility',
      'visible'
    );
    expect(map.setPaintProperty).toHaveBeenCalled();
  });

  it('hides every layer and drops the hover when the source is hidden', () => {
    const { map, controller, clearHover } = setup();

    controller.repaint({ ...view, visible: false });

    expect(clearHover).toHaveBeenCalledTimes(1);
    expect(map.setLayoutProperty).toHaveBeenCalledTimes(4);
    expect(map.setLayoutProperty).toHaveBeenCalledWith(
      'landsat-hexagons-nodata',
      'visibility',
      'none'
    );
  });

  it('shows searched hexagons only while both the source and their checkbox are on', () => {
    const { map, controller, clearHover } = setup({ searched: searchedData() });
    const searchedVisibility = () =>
      map.setLayoutProperty.mock.calls
        .filter(([id]) => id === 'landsat-hexagons-searched-fill')
        .map(([, , value]) => value);

    controller.repaint({ ...view, searchedVisible: true });
    controller.repaint({ ...view, visible: false, searchedVisible: true });
    controller.repaint({ ...view, searchedVisible: true });
    controller.repaint({ ...view, searchedVisible: false });

    expect(searchedVisibility()).toEqual(['visible', 'none', 'visible', 'none']);
    expect(clearHover).toHaveBeenCalled();
  });

  it('never repaints the searched layers on a year, mode or range change', () => {
    const { map, controller } = setup({ searched: searchedData() });

    controller.repaint({ ...view, year: 2006, mode: 'trend', range: [2002, 2009] });

    const touched = [...map.setPaintProperty.mock.calls, ...map.setFilter.mock.calls];
    expect(touched.some(([id]) => id.includes('searched'))).toBe(false);
  });

  it('records the view it was asked for, for the popups', () => {
    const { controller } = setup();
    controller.repaint({ ...view, mode: 'trend', range: [2002, 2009] });
    expect(controller.state).toEqual({ year: 2005, mode: 'trend', range: [2002, 2009] });
  });

  it('never refits a species source', () => {
    const map = fakeMap();
    const controller = createSourceController(map, {
      key: 'drone',
      data: {
        features: [{ properties: { _featureId: 0, nKelp_Sum_2005_Macro: 10 } }],
      },
      coverage: { ...coverage, species: ['Macro'] },
    });
    controller.build(view);

    controller.repaint({ ...view, range: [2002, 2009] });

    expect(map.sources['drone-hexagons'].spec.promoteId).toBe('_featureId');
    expect(map.sources['drone-hexagons'].setData).not.toHaveBeenCalled();
  });
});
