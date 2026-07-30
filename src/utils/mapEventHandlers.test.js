import { describe, expect, it, vi } from 'vitest';

import {
  calculateKelpData,
  createLayerEventHandlers,
  createSimpleKelpPopupHTML,
} from './mapEventHandlers';

describe('createSimpleKelpPopupHTML', () => {
  it('shows the kelp area when a value exists', () => {
    const html = createSimpleKelpPopupHTML({
      title: 'Planet Hexagon',
      year: 2025,
      kelpValueM2: 12345.6,
    });

    expect(html).toContain('Planet Hexagon');
    expect(html).toContain('2025');
    expect(html).toContain('Kelp (m²):');
    expect(html).toContain((12346).toLocaleString());
    expect(html).not.toContain('Insufficient data');
  });

  it('shows a surveyed-but-empty area as 0 m²', () => {
    const html = createSimpleKelpPopupHTML({
      title: 'Planet Hexagon',
      year: 2025,
      kelpValueM2: 0,
    });

    expect(html).toContain('Kelp (m²):</strong> 0');
    expect(html).not.toContain('Insufficient data');
  });

  it('shows insufficient data instead of 0 when the value is null', () => {
    const html = createSimpleKelpPopupHTML({
      title: 'Planet Hexagon',
      year: 2025,
      kelpValueM2: null,
    });

    expect(html).toContain('Insufficient data in 2025');
    expect(html).not.toContain('Kelp (m²)');
  });

  it('shows insufficient data when the value is missing entirely', () => {
    const html = createSimpleKelpPopupHTML({
      title: 'Sentinel-2 Hexagon',
      year: 2021,
    });

    expect(html).toContain('Insufficient data in 2021');
    expect(html).not.toContain('Kelp (m²)');
  });

  it('renders extra rows alongside a missing value', () => {
    const html = createSimpleKelpPopupHTML({
      title: 'DFO Region: 7',
      year: 1990,
      kelpValueM2: null,
      extraRows: ['<strong>Percent Mapped:</strong> 42.0%'],
    });

    expect(html).toContain('Insufficient data in 1990');
    expect(html).toContain('Percent Mapped:');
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
      layerType: 'satellite',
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

  it('still interacts when no suppression ref is provided', () => {
    const { handlers, popup } = setup(undefined);

    handlers.handleMouseMove(hexEvent);
    expect(popup.addTo).toHaveBeenCalled();
  });
});

describe('calculateKelpData', () => {
  it('flags satellite hexagons with no value for the year as having no data', () => {
    const result = calculateKelpData('satellite', { nKelp_Sum_2016: null }, 2016);
    expect(result.hasData).toBe(false);
  });

  it('treats a satellite value of 0 as real data', () => {
    const result = calculateKelpData('satellite', { nKelp_Sum_2016: 0 }, 2016);
    expect(result.hasData).toBe(true);
    expect(result.totalKelp).toBe(0);
  });
});
