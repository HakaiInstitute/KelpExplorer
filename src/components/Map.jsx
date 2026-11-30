import 'mapbox-gl/dist/mapbox-gl.css';
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';

import MapboxDraw from '@mapbox/mapbox-gl-draw';
import bbox from '@turf/bbox';
import mapboxWorkerUrl from 'mapbox-gl/dist/esm/worker.js?worker&url';
import * as mapboxgl from 'mapbox-gl/esm';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useColorMode } from '../hooks/useColorMode';
import { useDevice } from '../hooks/useDevice';
import { DATASETS, DEFAULT_DATA_YEARS, LOADED_DATASETS } from '../utils/dataSources';
import { EXTENT_TILESETS } from '../utils/extentTilesets';
import {
  createLayerEventHandlers,
  createSearchedPopupHTML,
  createTapDetector,
  mobileSelectOffset,
} from '../utils/mapEventHandlers';
import { DEFAULT_MAP_MODE, MAP_MODE_IDS, MAP_MODES } from '../utils/mapModes';
import { applyMapColorMode } from '../utils/mapTheme';
import { searchedSourceId } from '../utils/searchStatus';
import { createSourceController } from '../utils/sourceController';
import { DATA_SOURCES, DEFAULT_DATA_SOURCE, DEFAULT_VIEW, DEFAULT_YEAR } from '../utils/urlState';

// Vite can't see the worker Mapbox's ESM build creates, so it's bundled here
mapboxgl.setWorkerUrl(mapboxWorkerUrl);
// Start the workers now rather than when the map is created
mapboxgl.prewarm();

// Set your Mapbox access token
mapboxgl.setAccessToken(
  'pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg'
);

// Passed to every layer's handlers so higher-priority layers (drone over ACO
// over the coastal sources) keep winning hover and clicks where they overlap
const LAYER_CONFIGS = Object.entries(DATASETS).map(([key, { sourceId }]) => ({
  layerType: key,
  sourceId,
}));

const INTERACTIVE_FILL_LAYERS = LAYER_CONFIGS.map(({ sourceId }) => `${sourceId}-fill`);

const AOI_SOURCE = 'aoi-polygon';
const AOI_FILL = 'aoi-polygon-fill';
const AOI_OUTLINE = 'aoi-polygon-outline';

/**
 * Add a vector-tile extent outline layer, hidden until the Legend checkbox enables it.
 * @param {Object} map Mapbox GL map instance
 * @param {string} layerId Key in EXTENT_TILESETS
 */
const addExtentTileLayer = (map, layerId) => {
  if (map.getLayer(layerId)) return;

  const { sourceId, url, sourceLayer, beforeId, minzoom } = EXTENT_TILESETS[layerId];

  if (!map.getSource(sourceId)) {
    map.addSource(sourceId, { type: 'vector', url });
  }

  // Without a beforeId Mapbox appends on top — the opposite of what we want
  const hasBeforeLayer = map.getLayer(beforeId);
  if (!hasBeforeLayer) {
    console.warn(`${layerId}: ${beforeId} not found, outline will draw above the hexagon fill`);
  }

  map.addLayer(
    {
      id: layerId,
      type: 'line',
      source: sourceId,
      'source-layer': sourceLayer,
      minzoom,
      paint: {
        'line-color': '#000',
        'line-width': 1,
        'line-opacity': 0.6,
      },
      layout: {
        visibility: 'none', // Start hidden; controlled by the Legend checkbox
      },
    },
    hasBeforeLayer ? beforeId : undefined
  );
};

// A tap's own click arrives this soon (ms) after its touchend
const TAP_CLICK_WINDOW = 800;

/**
 * Run `handler` on a click, or on touch devices on a tap recognised from Mapbox's touch
 * events: the browser's click is lost when a finger drifts past Mapbox's pan threshold.
 * A click right after a touch is that tap's and is skipped; any other (a mouse) still
 * selects. `layerId` null listens on the whole map. Touch starts are heard map-wide:
 * a pinch's midpoint can miss the layer, which would leave its first finger looking like a tap.
 */
const onTapOrClick = (map, layerId, isTouchRef, handler) => {
  const tap = createTapDetector();
  let lastTouchEnd = -Infinity;
  const on = (type, fn) => (layerId ? map.on(type, layerId, fn) : map.on(type, fn));
  on('click', (e) => {
    if (!isTouchRef.current || Date.now() - lastTouchEnd > TAP_CLICK_WINDOW) handler(e);
  });
  map.on('touchstart', (e) => tap.start(e));
  on('touchend', (e) => {
    lastTouchEnd = Date.now();
    if (isTouchRef.current && tap.end(e)) handler(e);
  });
};

/** A px custom property on :root, as a number */
const rootPx = (name) =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;

/** Bounds of every polygon in a FeatureCollection */
const featureBounds = (data) => {
  const bounds = new mapboxgl.LngLatBounds();
  data?.features.forEach(({ geometry }) => {
    const polygons =
      geometry?.type === 'Polygon'
        ? [geometry.coordinates]
        : geometry?.type === 'MultiPolygon'
          ? geometry.coordinates
          : [];
    polygons.forEach((polygon) => polygon[0].forEach((coord) => bounds.extend(coord)));
  });
  return bounds;
};

const Map = ({
  mapRef,
  setMapLoaded,
  setMapError,
  datasets = {}, // Loaded GeoJSON per dataset id
  searched = {}, // Hexagons searched without stats, per dataset id
  dataYears = DEFAULT_DATA_YEARS, // Year/species coverage per dataset id
  setSelection, // Receives { key, properties } for the clicked feature, or null
  setSidebarType,
  setShowSidebar,
  showSidebar,
  selectedYear = DEFAULT_YEAR,
  dataSource = DEFAULT_DATA_SOURCE, // Dataset whose layers are shown
  extentVisible = false, // Footprint outline of the active dataset
  searchedVisible = false, // Hexagons of the active dataset searched without stats
  setMaxKelp, // Reports (key, m²) once a dataset's colour-scale max is known
  mapMode = DEFAULT_MAP_MODE, // A MAP_MODES id, already resolved for the active source
  trendRange = null, // [start, end] the trend is fitted over, clamped per source; null = full record
  initialView = null, // Center/zoom from the URL; null means fit to the data
  onViewChange, // Reports center/zoom once a pan or zoom settles
  isTimeSliderPlaying = false, // Add this prop to control tooltip visibility
  aoiGeojson = null, // Uploaded AOI polygon GeoJSON
  drawMode = null, // null | 'draw' | 'edit'
  setDrawMode: _setDrawMode, // Callback to change draw mode
  drawRef, // Ref to store MapboxDraw instance
  onDrawComplete, // Callback when polygon drawing finishes
  onDrawUpdate, // Callback when polygon is edited
  onDrawDelete, // Callback when polygon is deleted
}) => {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const initializingRef = useRef(false);
  // The map is created once, so only the first view matters; the listener is
  // registered once too, so it reads the current callback through a ref
  const initialViewRef = useRef(initialView);
  const onViewChangeRef = useRef(onViewChange);
  // Datasets whose source has been built (or failed to), in the order their data arrived
  const builtSourcesRef = useRef(new Set());
  const [builtCount, setBuiltCount] = useState(0);
  // The default dataset is built and has framed the map
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const { mode: colorMode } = useColorMode();
  const { isTouch, isMobile } = useDevice();
  const isMobileRef = useRef(isMobile);
  // Read by the map's event handlers: on touch a tap selects instead of hovering
  const isTouchRef = useRef(isTouch);

  useEffect(() => {
    onViewChangeRef.current = onViewChange;
  }, [onViewChange]);

  // Track the previous dataset to detect switching to a fitOnSelect one
  const prevDataSourceRef = useRef(dataSource);

  // Store selectedYear in a ref so it's accessible in event handlers
  const selectedYearRef = useRef(selectedYear);

  // One source controller per built dataset (sourceController.js)
  const controllersRef = useRef({});

  // Store isTimeSliderPlaying in a ref so it's accessible in event handlers
  const isTimeSliderPlayingRef = useRef(isTimeSliderPlaying);

  // True while an AOI is being drawn or edited. Individual feature
  // interactions (hover popups and click-to-select) are suppressed then so
  // clicks on the map only reach MapboxDraw.
  const aoiDrawingRef = useRef(drawMode === 'draw' || drawMode === 'edit');

  // Which feature is selected per source, and how to tear down each source's
  // hover (highlight, popup and cursor). One registry per concern is what lets
  // any layer — or the basemap — clear the others without knowing how they track
  // their own state.
  const selectedIdsRef = useRef({});
  const hoverCleanupsRef = useRef({});

  /** Drop the hover highlight and popup of one source. */
  const clearSourceHover = useCallback((sourceId) => {
    try {
      hoverCleanupsRef.current[sourceId]?.();
    } catch {
      // Layer may already be gone
    }
  }, []);

  /** Drop the hover highlight and popup of every source but one. */
  const clearSourceHovers = useCallback(
    (exceptSourceId = null) => {
      Object.keys(hoverCleanupsRef.current).forEach((sourceId) => {
        if (sourceId !== exceptSourceId) clearSourceHover(sourceId);
      });
    },
    [clearSourceHover]
  );

  /** Drop the selection highlight of every source but one. */
  const clearFeatureSelections = useCallback((exceptSourceId = null) => {
    if (!map.current) return;

    Object.entries(selectedIdsRef.current).forEach(([sourceId, featureId]) => {
      if (sourceId === exceptSourceId || featureId == null) return;
      if (!map.current.getSource(sourceId)) return;

      map.current.setFeatureState({ source: sourceId, id: featureId }, { selected: false });
      selectedIdsRef.current[sourceId] = null;
    });
  }, []);

  /** Reset the parent state backing the detail panel. */
  const clearSelectionPanels = useCallback(() => setSelection(null), [setSelection]);

  /** Open the detail panel for a feature of one dataset. */
  const showSelectionPanel = useCallback(
    (key, properties) => {
      setSelection({ key, properties });
      setSidebarType(key);
      setShowSidebar(true);
    },
    [setSelection, setShowSidebar, setSidebarType]
  );

  /**
   * Wire hover, mouse-leave and click for one source's fill layer. Every
   * interactive source goes through here, so they all get the same suppression
   * while an AOI is being drawn, the same cross-layer clearing, and the same
   * layer-priority handling.
   */
  const wireSourceInteractions = useCallback(
    ({
      sourceId,
      layerType,
      species,
      popupTitle,
      popupExtraRows,
      flyToOnSelect = true,
      modePopup,
      onSelect,
    }) => {
      const mapInstance = map.current;
      const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false });

      const handlers = createLayerEventHandlers({
        map: mapInstance,
        layerType,
        sourceId,
        species,
        selectedYearRef,
        popup,
        popupTitle,
        popupExtraRows,
        flyToOnSelect,
        hoverState: { current: null, clearOthers: () => clearSourceHovers(sourceId) },
        selectionState: { current: null, clearOthers: () => clearFeatureSelections(sourceId) },
        callbacks: { onSelect },
        layerConfigs: LAYER_CONFIGS,
        isTimeSliderPlayingRef,
        interactionsDisabledRef: aoiDrawingRef,
        hoverDisabledRef: isTouchRef,
        selectOffset: () =>
          isMobileRef.current
            ? mobileSelectOffset(window.innerHeight, {
                // Header, top bar and the legend strip under it, plus a gap
                topCover:
                  rootPx('--header-height') +
                  rootPx('--mobile-top-bar-height') +
                  rootPx('--mobile-legend-height') +
                  6,
              })
            : [0, -50],
        modePopup,
      });

      const fillId = `${sourceId}-fill`;
      const clearHover = () => handlers.handleMouseLeave();
      hoverCleanupsRef.current[sourceId] = clearHover;

      mapInstance.on('mousemove', fillId, (e) => handlers.handleMouseMove(e));
      mapInstance.on('mouseleave', fillId, clearHover);
      onTapOrClick(mapInstance, fillId, isTouchRef, (e) => {
        selectedIdsRef.current[sourceId] = handlers.handleClick(e)?.selectionId ?? null;
      });
    },
    [clearFeatureSelections, clearSourceHovers]
  );

  /**
   * Hover popup and highlight for one source's searched hexagons; on touch a
   * tap shows them instead. No selection: they have no series for the detail panel.
   */
  const wireSearchedHover = useCallback(
    (key, sourceId) => {
      const mapInstance = map.current;
      const id = searchedSourceId(sourceId);
      const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false });
      let hoverId = null;

      const setHover = (featureId) => {
        if (hoverId != null)
          mapInstance.setFeatureState({ source: id, id: hoverId }, { hover: false });
        hoverId = featureId ?? null;
        if (hoverId != null)
          mapInstance.setFeatureState({ source: id, id: hoverId }, { hover: true });
      };
      const clearHover = () => {
        setHover(null);
        popup.remove();
      };
      hoverCleanupsRef.current[id] = clearHover;

      const show = (e) => {
        if (aoiDrawingRef.current) return clearHover();
        clearSourceHovers(id);
        const feature = e.features[0];
        setHover(feature?.id);
        if (feature && !isTimeSliderPlayingRef.current) {
          const html = createSearchedPopupHTML({
            layerType: key,
            status: feature.properties.status,
          });
          popup.setLngLat(e.lngLat).setHTML(html).addTo(mapInstance);
        }
      };

      mapInstance.on('mousemove', `${id}-fill`, (e) => {
        if (!isTouchRef.current) show(e);
      });
      mapInstance.on('mouseleave', `${id}-fill`, () => {
        if (!isTouchRef.current) clearHover();
      });
      // On touch a tap shows it; the basemap handler runs first, so a tap elsewhere closes it
      onTapOrClick(mapInstance, `${id}-fill`, isTouchRef, (e) => {
        if (isTouchRef.current) show(e);
      });
    },
    [clearSourceHovers]
  );

  /** The active map mode's popup for a feature of one source, or null for the kelp popup. */
  const modePopup = useCallback(
    (key, coverage) => (properties, year) => {
      const { mode, range } = controllersRef.current[key].state;
      return MAP_MODES[mode].popup({
        layerType: key,
        properties,
        year,
        coverage,
        trendRange: range,
      });
    },
    []
  );

  /**
   * Build one dataset's source and layers through its controller, painted for
   * `view`, and wire its handlers. Returns false when the data is missing or
   * setup threw, so the caller can decide whether that source is essential.
   */
  const addSource = useCallback(
    (key, data, coverage, view, searchedData) => {
      const { sourceId, kind } = DATASETS[key];
      try {
        const controller = createSourceController(map.current, {
          key,
          data,
          coverage,
          searched: searchedData,
          clearHover: () => {
            clearSourceHover(sourceId);
            clearSourceHover(searchedSourceId(sourceId));
          },
        });
        if (!controller.build(view)) return false;

        controllersRef.current[key] = controller;
        setMaxKelp?.(key, controller.maxKelp);

        wireSourceInteractions({
          sourceId,
          layerType: key,
          species: kind === 'species' ? coverage.species : undefined,
          modePopup: modePopup(key, coverage),
          onSelect: (feature) => showSelectionPanel(key, feature.properties),
        });
        if (map.current.getSource(searchedSourceId(sourceId))) wireSearchedHover(key, sourceId);
        return true;
      } catch (error) {
        console.error(`Error setting up the ${sourceId} layers:`, error);
        return false;
      }
    },
    [
      clearSourceHover,
      modePopup,
      setMaxKelp,
      showSelectionPanel,
      wireSearchedHover,
      wireSourceInteractions,
    ]
  );

  // Update the ref when selectedYear changes
  useEffect(() => {
    selectedYearRef.current = selectedYear;
  }, [selectedYear]);

  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);

  // Touch: pinch-zoom and pan only, no rotate or pitch
  useEffect(() => {
    isTouchRef.current = isTouch;
    const mapInstance = map.current;
    if (!mapInstance || !isMapReady) return;
    if (isTouch) {
      mapInstance.touchZoomRotate.disableRotation();
      mapInstance.touchPitch.disable();
    } else {
      mapInstance.touchZoomRotate.enableRotation();
      mapInstance.touchPitch.enable();
    }
  }, [isTouch, isMapReady]);

  // Update the ref when isTimeSliderPlaying changes
  useEffect(() => {
    isTimeSliderPlayingRef.current = isTimeSliderPlaying;
  }, [isTimeSliderPlaying]);

  // Update the ref when draw mode changes
  useEffect(() => {
    const drawing = drawMode === 'draw' || drawMode === 'edit';
    aoiDrawingRef.current = drawing;

    // Nothing is hoverable while drawing, so drop any leftover highlight/popup
    if (drawing) {
      clearSourceHovers();
    }
  }, [drawMode, clearSourceHovers]);

  // Clear map selections when sidebar is closed
  useEffect(() => {
    if (showSidebar || !map.current) return;

    clearFeatureSelections();
    clearSelectionPanels();
  }, [showSidebar, clearFeatureSelections, clearSelectionPanels]);

  // Bring every source in line with the year, map mode, trend range and active
  // dataset. Controllers only touch the map where something changed.
  useEffect(() => {
    if (!isDataLoaded) return;

    Object.entries(controllersRef.current).forEach(([key, controller]) =>
      controller.repaint({
        year: selectedYear,
        mode: mapMode,
        range: trendRange,
        visible: key === dataSource,
        searchedVisible,
      })
    );
  }, [selectedYear, mapMode, trendRange, dataSource, searchedVisible, isDataLoaded]);

  // Zoom to a sparse dataset (drone sites) when it's picked from far out, where
  // its features would be too small to find
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;
    const data = datasets[dataSource];
    const switchedTo = prevDataSourceRef.current !== dataSource;
    prevDataSourceRef.current = dataSource;

    if (switchedTo && DATASETS[dataSource]?.fitOnSelect && data) {
      const TRIGGER_ZOOM_THRESHOLD = 8;
      const currentZoom = mapInstance.getZoom();

      // Only auto-zoom when quite zoomed out — at zoom >= threshold the user can
      // already see the features and we shouldn't disturb their view.
      if (currentZoom >= TRIGGER_ZOOM_THRESHOLD) return;

      const bounds = featureBounds(data);
      if (!bounds.isEmpty()) {
        mapInstance.fitBounds(bounds, { padding: 50, duration: 3000 });
      }
    }
  }, [dataSource, isDataLoaded, datasets]);

  // Show only the extent outline matching the active data source. All are
  // vector-tile layers, so a hidden one costs no tile requests.
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    Object.entries(EXTENT_TILESETS).forEach(([layerId, { dataSources }]) => {
      if (!map.current.getLayer(layerId)) return;

      const visible = extentVisible && dataSources.includes(dataSource);
      map.current.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
    });
  }, [extentVisible, dataSource, isDataLoaded, builtCount]);

  // Repaint the basemap and outlines for the colour mode. Runs again as data
  // layers are built so they pick it up too.
  useEffect(() => {
    if (!map.current || !isMapReady) return;
    applyMapColorMode(map.current, colorMode);
  }, [colorMode, isMapReady, builtCount]);

  // Build each source once, as its data arrives. The default dataset frames the
  // map, so the others wait for it; after that they're built in arrival order.
  useEffect(() => {
    if (!map.current || !isMapReady) return;
    const built = builtSourcesRef.current;
    if (!built.has(DEFAULT_DATA_SOURCE) && !datasets[DEFAULT_DATA_SOURCE]) return;

    const build = (key) => {
      built.add(key);
      return addSource(
        key,
        datasets[key],
        dataYears[key],
        {
          year: selectedYear,
          mode: mapMode,
          range: trendRange,
          visible: key === dataSource,
          searchedVisible,
        },
        searched[key]
      );
    };

    if (!built.has(DEFAULT_DATA_SOURCE)) {
      // The default dataset frames the map, so a failure here is fatal
      if (!build(DEFAULT_DATA_SOURCE)) {
        setMapError('Failed to setup kelp layers');
        return;
      }

      // Fit the map to the default dataset before revealing it, unless the URL
      // asked for a specific view
      if (!initialViewRef.current) {
        const bounds = featureBounds(datasets[DEFAULT_DATA_SOURCE]);
        if (!bounds.isEmpty()) {
          map.current.fitBounds(bounds, { padding: 50, duration: 0 });
        }
      }

      // Now that bounds are set, show the map
      setIsDataLoaded(true);
    }

    const arrived = LOADED_DATASETS.filter((key) => datasets[key] && !built.has(key));
    arrived.forEach(build);

    // Each extent outline once its sources are built, so its beforeId hexagon
    // fill exists. They stay hidden until the Legend checkbox enables them, and
    // a source whose hexagons failed to load still gets its outline.
    Object.entries(EXTENT_TILESETS).forEach(([layerId, { dataSources }]) => {
      if (dataSources.every((key) => built.has(key))) addExtentTileLayer(map.current, layerId);
    });

    // A late source would otherwise draw over the AOI polygon
    if (map.current.getLayer(AOI_FILL)) {
      map.current.moveLayer(AOI_FILL);
      map.current.moveLayer(AOI_OUTLINE);
    }

    // Marks the new layers for the effects that style them
    setBuiltCount(built.size);
  }, [
    isMapReady,
    datasets,
    searched,
    dataYears,
    addSource,
    setMapError,
    // Read when each source is built; the repaint effect follows them after
    selectedYear,
    mapMode,
    trendRange,
    dataSource,
    searchedVisible,
  ]);

  // Map initialization effect
  useEffect(() => {
    // Prevent re-initialization
    if (map.current || initializingRef.current) return;

    // Ensure container is available
    if (!mapContainer.current) {
      console.error('Map container not available');
      return;
    }

    // Set initialization flag to prevent race conditions
    initializingRef.current = true;

    try {
      // Retry logic for map initialization
      let retryCount = 0;
      const maxRetries = 3;

      const initializeMap = () => {
        try {
          map.current = new mapboxgl.Map({
            container: mapContainer.current,
            style: 'mapbox://styles/hakai/ckwpei0yq08cj15nthgd4ql45',
            center: (initialViewRef.current ?? DEFAULT_VIEW).center,
            zoom: (initialViewRef.current ?? DEFAULT_VIEW).zoom,
            attributionControl: false,
            preserveDrawingBuffer: true,
            failIfMajorPerformanceCaveat: false,
          });

          // Share the map instance with parent
          if (mapRef) {
            mapRef.current = map.current;
          }

          // Add custom attribution control without "Improve this map"
          map.current.addControl(
            new mapboxgl.AttributionControl({
              customAttribution: '',
              compact: true,
            }),
            'bottom-right'
          );

          // Add navigation controls
          map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
          const scale = new mapboxgl.ScaleControl({
            maxWidth: 55,
          });

          map.current.addControl(scale, 'bottom-left');

          // Track all events for debugging
          map.current.on('error', (e) => {
            console.error('Mapbox error details:', e);
            console.error('Error object:', e.error);
            console.error('Source ID:', e.sourceId);

            // Check if it's a style loading error specifically
            if (e.error && (e.error.message?.includes('Failed to fetch') || e.error.status === 0)) {
              console.error('Style loading network error - possibly temporary');
              // For style loading errors, don't immediately show error to user
              // as these often resolve on retry
              return;
            }

            // Don't always show error to user for tile loading issues
            if (!e.sourceId || !e.sourceId.includes('tiles')) {
              setMapError(e.error?.message || 'Unknown map error');
            }
          });
        } catch (initError) {
          console.error('Map initialization attempt failed:', initError);
          if (retryCount < maxRetries) {
            retryCount++;

            setTimeout(initializeMap, 1000 * retryCount); // Exponential backoff
          } else {
            throw initError;
          }
        }
      };

      // Start initialization
      initializeMap();

      map.current.on('style.load', () => {
        initializingRef.current = false; // Reset initialization flag on success
      });

      map.current.on('load', async () => {
        setMapLoaded(true);
        setIsMapReady(true); // Trigger layer setup effect
        // Initialize MapboxDraw for polygon drawing/editing
        const draw = new MapboxDraw({
          displayControlsDefault: false,
          controls: {},
          defaultMode: 'simple_select',
          styles: [
            {
              id: 'gl-draw-polygon-fill',
              type: 'fill',
              filter: ['all', ['==', '$type', 'Polygon']],
              paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.15 },
            },
            {
              id: 'gl-draw-polygon-stroke-active',
              type: 'line',
              filter: ['all', ['==', '$type', 'Polygon']],
              paint: {
                'line-color': '#3b82f6',
                'line-width': 2,
                'line-dasharray': [2, 2],
              },
            },
            {
              id: 'gl-draw-polygon-and-line-vertex-active',
              type: 'circle',
              filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'vertex']],
              paint: {
                'circle-radius': 6,
                'circle-color': '#3b82f6',
                'circle-stroke-color': '#ffffff',
                'circle-stroke-width': 2,
              },
            },
            {
              id: 'gl-draw-polygon-midpoint',
              type: 'circle',
              filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'midpoint']],
              paint: {
                'circle-radius': 4,
                'circle-color': '#93c5fd',
                'circle-stroke-color': '#ffffff',
                'circle-stroke-width': 1,
              },
            },
          ],
        });
        map.current.addControl(draw);
        if (drawRef) drawRef.current = draw;

        // Wire draw events
        map.current.on('draw.create', () => {
          const all = draw.getAll();
          if (all.features.length > 0 && onDrawComplete) {
            const fc = { type: 'FeatureCollection', features: [all.features[0]] };
            onDrawComplete(fc);
          }
        });
        map.current.on('draw.update', () => {
          const all = draw.getAll();
          if (all.features.length > 0 && onDrawUpdate) {
            const fc = { type: 'FeatureCollection', features: [all.features[0]] };
            onDrawUpdate(fc);
          }
        });
        map.current.on('draw.delete', () => {
          if (onDrawDelete) onDrawDelete();
        });
      });

      // Report the view once the gesture settles — 'move' would rewrite the URL
      // on every animation frame
      map.current.on('moveend', () => {
        if (!map.current) return;
        const { lng, lat } = map.current.getCenter();
        onViewChangeRef.current?.({ center: [lng, lat], zoom: map.current.getZoom() });
      });

      // A click that misses every interactive layer is a click on the basemap,
      // which clears all selections
      onTapOrClick(map.current, null, isTouchRef, (e) => {
        if (!e.point) return;
        // Drawing/editing an AOI — leave selections alone
        if (aoiDrawingRef.current) return;
        // Touch popups stay up until the next tap; a searched hexagon's own handler reopens its
        if (isTouchRef.current) clearSourceHovers();

        const layers = [...INTERACTIVE_FILL_LAYERS, AOI_FILL].filter((layerId) =>
          map.current.getLayer(layerId)
        );
        if (map.current.queryRenderedFeatures(e.point, { layers }).length > 0) return;

        clearFeatureSelections();
        clearSelectionPanels();
        setShowSidebar(false);
      });

      // Check if WebGL is supported
      if (!mapboxgl.supported()) {
        console.error('WebGL is not supported in this browser');
        setMapError('Your browser does not support WebGL, which is required for Mapbox GL JS');
      }
    } catch (error) {
      console.error('Error creating map:', error);
      setMapError(error.message);
    }

    // Cleanup
    return () => {
      initializingRef.current = false; // Reset flag on cleanup
      builtSourcesRef.current = new Set();
      hoverCleanupsRef.current = {};
      selectedIdsRef.current = {};
      controllersRef.current = {};
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
    // This effect owns the lifetime of the Mapbox instance: it must run exactly
    // once, and its cleanup destroys the map. Listing the ~18 props it closes
    // over would tear down and recreate the whole map the moment any one of them
    // changed identity, so the empty dep array is deliberate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // AOI polygon layer management — skip when draw/edit mode is active (MapboxDraw manages its own layers)
  useEffect(() => {
    if (!map.current || !map.current.isStyleLoaded()) return;

    // Clean up existing AOI layers/source
    if (map.current.getLayer(AOI_FILL)) map.current.removeLayer(AOI_FILL);
    if (map.current.getLayer(AOI_OUTLINE)) map.current.removeLayer(AOI_OUTLINE);
    if (map.current.getSource(AOI_SOURCE)) map.current.removeSource(AOI_SOURCE);

    // Don't add static layers when draw mode is active
    if (!aoiGeojson || drawMode === 'draw' || drawMode === 'edit') return;

    // Add source and layers
    map.current.addSource(AOI_SOURCE, {
      type: 'geojson',
      data: aoiGeojson,
    });

    map.current.addLayer({
      id: AOI_FILL,
      type: 'fill',
      source: AOI_SOURCE,
      paint: {
        'fill-color': '#3b82f6',
        'fill-opacity': 0.1,
      },
    });

    map.current.addLayer({
      id: AOI_OUTLINE,
      type: 'line',
      source: AOI_SOURCE,
      paint: {
        'line-color': '#3b82f6',
        'line-width': 2,
        'line-dasharray': [2, 2],
      },
    });

    // Fly to AOI bounds
    const aoiBbox = bbox(aoiGeojson);
    map.current.fitBounds(
      [
        [aoiBbox[0], aoiBbox[1]],
        [aoiBbox[2], aoiBbox[3]],
      ],
      { padding: 60, duration: 1500 }
    );

    // Click handler
    onTapOrClick(map.current, AOI_FILL, isTouchRef, () => {
      setSidebarType('aoi');
      setShowSidebar(true);
    });

    // Cursor handlers
    map.current.on('mouseenter', AOI_FILL, () => {
      map.current.getCanvas().style.cursor = 'pointer';
    });
    map.current.on('mouseleave', AOI_FILL, () => {
      map.current.getCanvas().style.cursor = '';
    });
  }, [aoiGeojson, setSidebarType, setShowSidebar, drawMode]);

  // Handle draw mode changes
  useEffect(() => {
    if (!drawRef?.current || !map.current) return;
    const draw = drawRef.current;

    if (drawMode === 'draw') {
      draw.deleteAll();
      draw.changeMode('draw_polygon');
    } else if (drawMode === 'edit') {
      if (aoiGeojson && aoiGeojson.features.length > 0) {
        draw.deleteAll();
        const ids = draw.add(aoiGeojson);
        if (ids.length > 0) {
          draw.changeMode('direct_select', { featureId: ids[0] });
        }
      }
    } else {
      // null — exit to simple_select, clear draw features
      try {
        draw.changeMode('simple_select');
        draw.deleteAll();
      } catch {
        // Draw control may not be ready yet
      }
    }
  }, [drawMode, aoiGeojson, drawRef]);

  return (
    <>
      {/* Loading overlay */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'var(--surface-end)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1,
          transition: 'opacity 0.3s ease-out',
          opacity: isDataLoaded ? 0 : 1,
          pointerEvents: isDataLoaded ? 'none' : 'auto',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              fontSize: '24px',
              color: 'var(--ink-2)',
              marginBottom: '10px',
            }}
          >
            Loading Kelp Explorer...
          </div>
        </div>
      </div>

      {/* The source picked is still loading; the default one is up */}
      {isDataLoaded && !datasets[dataSource] && (
        <div
          role="status"
          style={{
            position: 'absolute',
            top: isMobile ? 'var(--mobile-map-top)' : 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 2,
            padding: '6px 14px',
            borderRadius: 16,
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--line)',
            color: 'var(--ink-2)',
            fontSize: 13,
            pointerEvents: 'none',
          }}
        >
          Loading {DATASETS[dataSource].name} data…
        </div>
      )}

      {/* Map container */}
      <div
        ref={mapContainer}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
        }}
      />
    </>
  );
};

const refShape = PropTypes.shape({ current: PropTypes.any });

Map.propTypes = {
  mapRef: refShape,
  setMapLoaded: PropTypes.func,
  setMapError: PropTypes.func,
  datasets: PropTypes.objectOf(PropTypes.shape({ features: PropTypes.array })),
  searched: PropTypes.objectOf(PropTypes.shape({ features: PropTypes.array })),
  dataYears: PropTypes.object,
  setSelection: PropTypes.func,
  setSidebarType: PropTypes.func,
  setShowSidebar: PropTypes.func,
  showSidebar: PropTypes.bool,
  selectedYear: PropTypes.number,
  dataSource: PropTypes.oneOf(DATA_SOURCES),
  extentVisible: PropTypes.bool,
  searchedVisible: PropTypes.bool,
  setMaxKelp: PropTypes.func,
  mapMode: PropTypes.oneOf(MAP_MODE_IDS),
  trendRange: PropTypes.arrayOf(PropTypes.number),
  initialView: PropTypes.shape({
    center: PropTypes.arrayOf(PropTypes.number),
    zoom: PropTypes.number,
  }),
  onViewChange: PropTypes.func,
  isTimeSliderPlaying: PropTypes.bool,
  aoiGeojson: PropTypes.shape({ features: PropTypes.array }),
  drawMode: PropTypes.oneOf(['draw', 'edit', null]),
  setDrawMode: PropTypes.func,
  drawRef: refShape,
  onDrawComplete: PropTypes.func,
  onDrawUpdate: PropTypes.func,
  onDrawDelete: PropTypes.func,
};

export default Map;
