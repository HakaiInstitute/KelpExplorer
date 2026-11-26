import { describe, expect, it, vi } from 'vitest';

import {
  calculateKelpData,
  createKelpPopupHTML,
  createLayerEventHandlers,
  createTapDetector,
  mobileSelectOffset,
} from './mapEventHandlers';

describe('createKelpPopupHTML', () => {
  it('shows the kelp area when a value exists', () => {
    const html = createKelpPopupHTML({
      layerType: 'planet',
      year: 2025,
      kelpValueM2: 12345.6,
    });

    expect(html).toContain('Planet');
    expect(html).toContain('2025');
    expect(html).toContain(`${(12346).toLocaleString()} m²`);
    expect(html).not.toContain('Insufficient data');
  });

  it('shows a surveyed-but-empty area as 0 m²', () => {
    const html = createKelpPopupHTML({
      layerType: 'planet',
      year: 2025,
      kelpValueM2: 0,
    });

    expect(html).toContain('0 m²');
    expect(html).not.toContain('Insufficient data');
  });

  it('shows insufficient data instead of 0 when the value is null', () => {
    const html = createKelpPopupHTML({
      layerType: 'planet',
      year: 2025,
      kelpValueM2: null,
    });

    expect(html).toContain('Insufficient data in 2025');
    expect(html).not.toContain('m²');
  });

  it('shows insufficient data when the value is missing entirely', () => {
    const html = createKelpPopupHTML({ layerType: 'sentinel', year: 2021 });

    expect(html).toContain('Sentinel-2');
    expect(html).toContain('Insufficient data in 2021');
  });

  it('renders extra rows alongside a missing value', () => {
    const html = createKelpPopupHTML({
      layerType: 'landsat',
      title: 'Hexagon 7',
      year: 1990,
      kelpValueM2: null,
      extraRows: ['Percent mapped: 42.0%'],
    });

    expect(html).toContain('Hexagon 7');
    expect(html).toContain('Insufficient data in 1990');
    expect(html).toContain('Percent mapped: 42.0%');
  });

  it('lists the species breakdown under the total', () => {
    const html = createKelpPopupHTML({
      layerType: 'drone',
      year: 2024,
      kelpValueM2: 300,
      species: ['<i>Macrocystis pyrifera</i>: 300 m²'],
    });

    expect(html).toContain('300 m²');
    expect(html).toContain('<i>Macrocystis pyrifera</i>');
  });

  it('drops the species breakdown when the total rounds to zero', () => {
    const html = createKelpPopupHTML({
      layerType: 'drone',
      year: 2024,
      kelpValueM2: 0.2,
      species: ['<i>Macrocystis pyrifera</i>: 0 m²'],
    });

    expect(html).toContain('0 m²');
    expect(html).not.toContain('Macrocystis');
  });

  it('gives each dataset its own accent colour', () => {
    const accents = ['landsat', 'sentinel', 'planet', 'aco', 'drone'].map(
      (layerType) =>
        createKelpPopupHTML({ layerType, year: 2024, kelpValueM2: 1 }).match(
          /border-left: 3px solid light-dark\((#[0-9a-f]{6})/
        )[1]
    );

    expect(new Set(accents).size).toBe(accents.length);
  });

  it('uses the same layout for every dataset', () => {
    const shapes = ['landsat', 'drone', 'aco'].map((layerType) =>
      createKelpPopupHTML({ layerType, year: 2024, kelpValueM2: 1 })
        .replace(/#[0-9a-f]{6}/g, 'COLOR')
        .replace(/>[^<>]*·[^<>]*</, '>TITLE<')
    );

    expect(shapes[1]).toBe(shapes[0]);
    expect(shapes[2]).toBe(shapes[0]);
  });
});

describe('createLayerEventHandlers interaction suppression', () => {
  const setup = (interactionsDisabledRef) => {
    const canvas = { style: { cursor: '' } };
    const map = {
      getCanvas: () => canvas,
      setFeatureState: vi.fn(),
      queryRenderedFeatures: vi.fn(() => []),
      getLayoutProperty: vi.fn(() => 'visible'),
      flyTo: vi.fn(),
    };
    const popup = {
      setLngLat: vi.fn().mockReturnThis(),
      setHTML: vi.fn().mockReturnThis(),
      addTo: vi.fn().mockReturnThis(),
      remove: vi.fn(),
    };
    const onSelect = vi.fn();
    const handlers = createLayerEventHandlers({
      map,
      layerType: 'landsat',
      sourceId: 'landsat-hexagons',
      selectedYearRef: { current: 2020 },
      popup,
      hoverState: { current: null },
      selectionState: { current: null },
      callbacks: { onSelect },
      interactionsDisabledRef,
    });

    return { handlers, map, popup, canvas, onSelect };
  };

  const hexEvent = {
    point: { x: 10, y: 10 },
    lngLat: { lng: -128, lat: 52 },
    features: [
      {
        id: 7,
        properties: { _featureId: 7, nKelp_Sum_2020: 100 },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [-128, 52],
              [-127, 52],
              [-127, 53],
            ],
          ],
        },
      },
    ],
  };

  it('shows a popup on hover and selects on click when enabled', () => {
    const { handlers, popup, canvas, onSelect } = setup({ current: false });

    handlers.handleMouseMove(hexEvent);
    expect(popup.addTo).toHaveBeenCalled();
    expect(canvas.style.cursor).toBe('pointer');

    handlers.handleClick(hexEvent);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('ignores hover and clicks while interactions are disabled', () => {
    const { handlers, popup, canvas, onSelect, map } = setup({ current: true });

    handlers.handleMouseMove(hexEvent);
    expect(popup.addTo).not.toHaveBeenCalled();
    expect(canvas.style.cursor).toBe('');

    handlers.handleClick(hexEvent);
    expect(onSelect).not.toHaveBeenCalled();
    expect(map.flyTo).not.toHaveBeenCalled();
  });

  it('clears an existing hover highlight and popup when interactions become disabled', () => {
    const interactionsDisabledRef = { current: false };
    const { handlers, popup, map, canvas } = setup(interactionsDisabledRef);

    handlers.handleMouseMove(hexEvent);
    expect(canvas.style.cursor).toBe('pointer');

    interactionsDisabledRef.current = true;
    const result = handlers.handleMouseMove(hexEvent);

    expect(result.hoverId).toBeNull();
    expect(canvas.style.cursor).toBe('');
    expect(popup.remove).toHaveBeenCalled();
    expect(map.setFeatureState).toHaveBeenCalledWith(
      { source: 'landsat-hexagons', id: 7 },
      { hover: false }
    );
  });

  it('drops the hover popup but keeps click selection when hover is disabled', () => {
    const hoverDisabledRef = { current: false };
    const canvas = { style: { cursor: '' } };
    const map = {
      getCanvas: () => canvas,
      setFeatureState: vi.fn(),
      queryRenderedFeatures: vi.fn(() => []),
      getLayoutProperty: vi.fn(() => 'visible'),
      flyTo: vi.fn(),
    };
    const popup = {
      setLngLat: vi.fn().mockReturnThis(),
      setHTML: vi.fn().mockReturnThis(),
      addTo: vi.fn().mockReturnThis(),
      remove: vi.fn(),
    };
    const onSelect = vi.fn();
    const handlers = createLayerEventHandlers({
      map,
      layerType: 'landsat',
      sourceId: 'landsat-hexagons',
      selectedYearRef: { current: 2020 },
      popup,
      hoverState: { current: null },
      selectionState: { current: null },
      callbacks: { onSelect },
      hoverDisabledRef,
    });

    handlers.handleMouseMove(hexEvent);
    expect(popup.addTo).toHaveBeenCalledTimes(1);

    hoverDisabledRef.current = true;
    const result = handlers.handleMouseMove(hexEvent);
    expect(result.hoverId).toBeNull();
    expect(popup.remove).toHaveBeenCalled();
    expect(popup.addTo).toHaveBeenCalledTimes(1);

    handlers.handleClick(hexEvent);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(map.setFeatureState).toHaveBeenCalledWith(
      { source: 'landsat-hexagons', id: 7 },
      { selected: true }
    );
  });

  it('still interacts when no suppression ref is provided', () => {
    const { handlers, popup } = setup(undefined);

    handlers.handleMouseMove(hexEvent);
    expect(popup.addTo).toHaveBeenCalled();
  });
});

describe('createLayerEventHandlers layer configuration', () => {
  const setup = (overrides = {}) => {
    const canvas = { style: { cursor: '' } };
    const map = {
      getCanvas: () => canvas,
      setFeatureState: vi.fn(),
      queryRenderedFeatures: vi.fn(() => [{ id: 1 }]),
      getLayoutProperty: vi.fn(() => 'visible'),
      getLayer: vi.fn(() => ({})),
      flyTo: vi.fn(),
    };
    const popup = {
      setLngLat: vi.fn().mockReturnThis(),
      setHTML: vi.fn().mockReturnThis(),
      addTo: vi.fn().mockReturnThis(),
      remove: vi.fn(),
    };
    const onSelect = vi.fn();
    const handlers = createLayerEventHandlers({
      map,
      layerType: 'planet',
      sourceId: 'planet-hexagons',
      selectedYearRef: { current: 2024 },
      popup,
      hoverState: { current: null },
      selectionState: { current: null },
      callbacks: { onSelect },
      ...overrides,
    });

    return { handlers, map, popup, canvas, onSelect };
  };

  const hexEvent = {
    point: { x: 10, y: 10 },
    lngLat: { lng: -128, lat: 52 },
    features: [
      {
        id: 7,
        properties: { nKelp_Sum_2024: 100 },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [-128, 52],
              [-127, 52],
              [-127, 53],
            ],
          ],
        },
      },
    ],
  };

  it('overrides the popup title and appends extra rows from the feature', () => {
    const { handlers, popup } = setup({
      popupTitle: (properties) => `Hexagon ${properties.hexId}`,
      popupExtraRows: (properties) => [`Percent mapped: ${properties.percentMapped}%`],
    });

    handlers.handleMouseMove({
      ...hexEvent,
      features: [
        {
          ...hexEvent.features[0],
          properties: { nKelp_Sum_2024: 100, hexId: '7', percentMapped: 42 },
        },
      ],
    });

    const html = popup.setHTML.mock.calls[0][0];
    expect(html).toContain('Hexagon 7');
    expect(html).toContain('Percent mapped: 42%');
  });

  it('skips the fly-to when flyToOnSelect is off but still selects', () => {
    const { handlers, map, onSelect } = setup({ flyToOnSelect: false });

    handlers.handleClick(hexEvent);

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(map.flyTo).not.toHaveBeenCalled();
  });

  it('ignores a higher-priority layer that was never added', () => {
    const { handlers, map, popup } = setup({
      layerConfigs: [{ layerType: 'drone', sourceId: 'drone-hexagons' }],
    });
    map.getLayer.mockReturnValue(undefined); // Drone data failed to load

    handlers.handleMouseMove(hexEvent);

    expect(map.getLayoutProperty).not.toHaveBeenCalled();
    expect(popup.addTo).toHaveBeenCalled();
  });

  it('lets a visible higher-priority layer block the hover', () => {
    const { handlers, popup } = setup({
      layerConfigs: [{ layerType: 'drone', sourceId: 'drone-hexagons' }],
    });

    handlers.handleMouseMove(hexEvent);

    expect(popup.addTo).not.toHaveBeenCalled();
  });

  it('clears other layers before setting the pointer cursor', () => {
    const { handlers, canvas } = setup({
      hoverState: { current: null, clearOthers: () => (canvas.style.cursor = '') },
    });

    handlers.handleMouseMove(hexEvent);

    expect(canvas.style.cursor).toBe('pointer');
  });
});

describe('calculateKelpData', () => {
  it('flags Landsat hexagons with no value for the year as having no data', () => {
    const result = calculateKelpData('landsat', { nKelp_Sum_2016: null }, 2016);
    expect(result.hasData).toBe(false);
  });

  it('treats a Landsat value of 0 as real data', () => {
    const result = calculateKelpData('landsat', { nKelp_Sum_2016: 0 }, 2016);
    expect(result.hasData).toBe(true);
    expect(result.totalKelp).toBe(0);
  });

  it.each(['sentinel', 'planet'])('reads %s hexagons as a single yearly value', (layerType) => {
    const result = calculateKelpData(layerType, { nKelp_Sum_2024: 250 }, 2024);
    expect(result).toEqual({ totalKelp: 250, species: [], hasData: true });
  });

  it('sums only the species columns it is given', () => {
    const properties = { nKelp_Sum_2024_Macro: 100, nKelp_Sum_2024_Nereo: 50 };

    expect(calculateKelpData('drone', properties, 2024, ['Macro', 'Nereo']).totalKelp).toBe(150);
    expect(calculateKelpData('drone', properties, 2024, ['Macro']).totalKelp).toBe(100);
  });

  it('reports no data for a species layer with no species list', () => {
    const result = calculateKelpData('aco', { nKelp_Sum_2024_Macro: 100 }, 2024);
    expect(result).toEqual({ totalKelp: 0, species: [], hasData: false });
  });
});

describe('createTapDetector', () => {
  const touch = (x, y, n = 1) => ({ point: { x, y }, points: Array(n).fill({ x, y }) });
  const detector = () => {
    let t = 0;
    const clock = { tick: (ms) => (t += ms) };
    return { tap: createTapDetector({ now: () => t }), clock };
  };

  it('counts a short touch with a few pixels of drift as a tap', () => {
    const { tap, clock } = detector();
    tap.start(touch(100, 100));
    clock.tick(120);
    expect(tap.end(touch(106, 104))).toBe(true);
  });

  it('ignores a drag', () => {
    const { tap } = detector();
    tap.start(touch(100, 100));
    expect(tap.end(touch(130, 100))).toBe(false);
  });

  it('ignores a long press', () => {
    const { tap, clock } = detector();
    tap.start(touch(100, 100));
    clock.tick(800);
    expect(tap.end(touch(100, 100))).toBe(false);
  });

  it('ignores multi-finger gestures and touchends without a start', () => {
    const { tap } = detector();
    tap.start(touch(100, 100, 2));
    expect(tap.end(touch(100, 100))).toBe(false);
    expect(tap.end(touch(100, 100))).toBe(false);
  });
});

describe('mobileSelectOffset', () => {
  it('centres between the top bar and the opened sheet', () => {
    // Sheet + slider capped at 65% of 700 = 455px; (94 - 455) / 2
    expect(mobileSelectOffset(700)).toEqual([0, -180]);
    expect(mobileSelectOffset(900)).toEqual([0, -188]);
  });

  it('caps the sheet estimate on short screens', () => {
    expect(mobileSelectOffset(375)).toEqual([0, -75]);
  });
});
