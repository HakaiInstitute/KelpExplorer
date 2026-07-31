import 'mapbox-gl/dist/mapbox-gl.css';
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';

import MapboxDraw from '@mapbox/mapbox-gl-draw';
import bbox from '@turf/bbox';
import mapboxgl from 'mapbox-gl';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useKelpData } from '../hooks/useKelpData';
import { createColorSteps, getPixelToM2 } from '../utils/colorScale';
import { createLayerEventHandlers } from '../utils/mapEventHandlers';
import { DATA_SOURCES, DEFAULT_VIEW } from '../utils/urlState';
import { buildViewportIndex, maxInBounds } from '../utils/viewportScale';

// Set your Mapbox access token
mapboxgl.accessToken =
  'pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg';

// Validate token
if (!mapboxgl.accessToken || mapboxgl.accessToken === '') {
  console.error('Mapbox access token is not set!');
}

/**
 * Sources whose features carry a single kelp total per year (`nKelp_Sum_YYYY`).
 *
 * `dataType` is the key the colour scale and popup helpers use, `maxProp` is
 * where the colour-scale maximum is stashed on the map instance so the year
 * slider can rebuild the paint expressions, and the year range bounds the values
 * sampled for that maximum.
 */
const SINGLE_VALUE_SOURCES = {
  landsat: {
    sourceId: 'landsat-hexagons',
    dataType: 'landsat',
    maxProp: '_landsatMaxKelp',
    firstYear: 1985,
    lastYear: 2023,
  },
  sentinel: {
    sourceId: 'sentinel-hexagons',
    dataType: 'sentinel',
    maxProp: '_sentinelMaxKelp',
    firstYear: 2020,
    lastYear: 2024,
  },
  planet: {
    sourceId: 'planet-hexagons',
    dataType: 'planet',
    maxProp: '_planetMaxKelp',
    firstYear: 2021,
    lastYear: 2025,
  },
  regions: {
    sourceId: 'dfo-regions',
    dataType: 'regions',
    maxProp: '_regionsMaxKelp',
    firstYear: 1985,
    lastYear: 2024,
  },
};

/**
 * Sources whose features split each year across species columns
 * (`nKelp_Sum_YYYY_Macro`, ...). Their features have no usable GeoJSON id, so one
 * is written into `_featureId`; the offsets keep the two sources apart.
 */
const SPECIES_SOURCES = {
  aco: {
    sourceId: 'aco-hexagons',
    dataType: 'aco',
    maxProp: '_acoMaxKelp',
    species: ['Macro', 'Nereo'],
    firstYear: 2020,
    lastYear: 2024,
    idOffset: 3000,
  },
  drone: {
    sourceId: 'drone-hexagons',
    dataType: 'drone',
    maxProp: '_droneMaxKelp',
    species: ['Macro', 'Nereo', 'Mixed'],
    firstYear: 2015,
    lastYear: 2025,
    idOffset: 5000,
  },
};

// Passed to every layer's handlers so the higher-priority drone/ACO hexagons keep
// winning hover and clicks where they overlap a coastal hexagon or region
const LAYER_CONFIGS = [
  ...Object.values(SINGLE_VALUE_SOURCES),
  ...Object.values(SPECIES_SOURCES),
].map(({ dataType, sourceId }) => ({ layerType: dataType, sourceId }));

const INTERACTIVE_FILL_LAYERS = LAYER_CONFIGS.map(({ sourceId }) => `${sourceId}-fill`);

// Precedence used to decide which data source is "active" when resolving which
// extent outline to show
const SOURCE_PRECEDENCE = ['drone', 'aco', 'sentinel', 'planet', 'landsat'];

/**
 * Extent boundary outlines are served as Mapbox vector tilesets rather than bundled
 * GeoJSON, so only the tiles for the current viewport and zoom are fetched. Previously
 * these shipped as ~8.6 MB of GeoJSON downloaded on every map load, for layers that
 * start hidden. Adding a source costs nothing until a layer using it becomes visible.
 */
const EXTENT_TILESETS = {
  'landsat-extent-outline': {
    // Sentinel has no footprint of its own, so it shares the Landsat one
    dataSources: ['landsat', 'sentinel'],
    sourceId: 'landsat-extent',
    url: 'mapbox://hakai.mjwiclvtr0wn',
    sourceLayer: 'e5e1e81c4ad6d61db08c', // Landsat_kelp_maxextent_clipped_20260113
    beforeId: 'landsat-hexagons-fill',
    minzoom: 4, // Tileset is built for z4-12; no tiles exist below this
  },
  'planet-extent-outline': {
    dataSources: ['planet'],
    sourceId: 'planet-extent',
    url: 'mapbox://hakai.quan819gdqe5',
    sourceLayer: '1f1e07859b536e6b9649', // planet_footprint
    beforeId: 'planet-hexagons-fill',
    minzoom: 5, // Tileset is built for z5-14; no tiles exist below this
  },
  'aco-extent-outline': {
    dataSources: ['aco'],
    sourceId: 'aco-extent',
    url: 'mapbox://hakai.4uc0i63yai0z',
    sourceLayer: '6e4f30a04af9a87e77d3', // ACO_MaxExtent_Simplified
    beforeId: 'aco-hexagons-fill',
    minzoom: 5, // Tileset is built for z5-16; no tiles exist below this
  },
  'drone-extent-outline': {
    dataSources: ['drone'],
    sourceId: 'drone-extent',
    url: 'mapbox://hakai.418zgd4ak0qd',
    sourceLayer: '0c6085eacc9b1dbd1ba7', // Drone_Kelp_MaxExtent_Simplified
    beforeId: 'drone-hexagons-fill',
    minzoom: 7,
  },
};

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

// Fill opacities. The local surveys draw on top of the coastal ones, so they are
// rendered slightly more solid.
const SINGLE_VALUE_OPACITY = { base: 0.6, hover: 0.7 };
const SPECIES_OPACITY = { base: 0.7, hover: 0.85 };

const OUTLINE_PAINT = {
  'line-color': '#666666',
  'line-width': 0.5,
  'line-opacity': 0.3, // Always show the outline, even for null/zero values
};

// Every suffix a source's layers can use, so they can be toggled as a unit
const SOURCE_LAYER_SUFFIXES = ['fill', 'outline', 'selected', 'labels'];

/**
 * Fill paint for a source with one value per year. A missing value means the
 * feature was not surveyed that year, which renders transparent rather than as a
 * surveyed-but-empty white hexagon.
 */
const singleValueFillPaint = (yearKey, colorSteps) => {
  const value = ['coalesce', ['get', yearKey], -1];

  return {
    'fill-color': ['step', value, ...colorSteps],
    'fill-opacity': [
      'case',
      ['<', value, 0],
      0, // Transparent for null (coalesced to -1)
      ['boolean', ['feature-state', 'hover'], false],
      SINGLE_VALUE_OPACITY.hover,
      SINGLE_VALUE_OPACITY.base, // Normal (includes 0)
    ],
  };
};

// Sum the species columns at render time rather than pre-computing a total that
// can drift out of sync with the source data
const speciesSumExpression = (yearKey, species) => [
  '+',
  ...species.map((name) => ['coalesce', ['get', `${yearKey}_${name}`], 0]),
];

// A year counts as surveyed when ANY species column is present
const speciesHasDataExpression = (yearKey, species) => [
  'any',
  ...species.map((name) => ['!=', ['get', `${yearKey}_${name}`], null]),
];

/** Fill paint for a source whose yearly total is split across species columns. */
const speciesFillPaint = (yearKey, species, colorSteps) => {
  const hasData = speciesHasDataExpression(yearKey, species);

  return {
    'fill-color': [
      'step',
      ['case', hasData, speciesSumExpression(yearKey, species), -1],
      ...colorSteps,
    ],
    'fill-opacity': [
      'case',
      ['!', hasData],
      0, // Transparent when the feature was not surveyed this year
      ['boolean', ['feature-state', 'hover'], false],
      SPECIES_OPACITY.hover,
      SPECIES_OPACITY.base, // Normal (includes 0)
    ],
  };
};

/** Add the fill/outline/selection-highlight trio that every kelp source shares. */
const addSourceLayers = (map, { sourceId, fillPaint, visible, selectedLineWidth = 1 }) => {
  const visibility = visible ? 'visible' : 'none';

  map.addLayer({
    id: `${sourceId}-fill`,
    type: 'fill',
    source: sourceId,
    paint: fillPaint,
    layout: { visibility },
  });

  map.addLayer({
    id: `${sourceId}-outline`,
    type: 'line',
    source: sourceId,
    paint: OUTLINE_PAINT,
    layout: { visibility },
  });

  map.addLayer({
    id: `${sourceId}-selected`,
    type: 'line',
    source: sourceId,
    paint: {
      'line-color': '#ff69b4', // Pink highlight
      'line-width': selectedLineWidth,
      'line-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0],
    },
    layout: { visibility },
  });
};

/** Show or hide every layer belonging to a source. */
const setSourceVisibility = (map, sourceId, visible) => {
  const visibility = visible ? 'visible' : 'none';

  SOURCE_LAYER_SUFFIXES.forEach((suffix) => {
    const layerId = `${sourceId}-${suffix}`;
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, 'visibility', visibility);
    }
  });
};

/**
 * Year-key suffixes summed per feature: a single-value source has the one bare
 * `nKelp_Sum_YYYY`, a species source one column per species.
 */
const yearKeySuffixes = ({ species }) => (species ? species.map((name) => `_${name}`) : ['']);

/**
 * Indexes a source's features by bbox so the colour scale can be recomputed over
 * whatever is in view, and records what the rescale needs to push a new maximum
 * back out: where it lives on the map instance and which setter reports it.
 * @returns {number} The dataset-wide max, used until the view moves
 */
const indexSource = (map, config, data, reportMax) => {
  const { sourceId, dataType, maxProp, firstYear, lastYear } = config;
  const index = buildViewportIndex(data.features, {
    firstYear,
    lastYear,
    suffixes: yearKeySuffixes(config),
  });
  const globalMax = maxInBounds(index);

  map._scaleIndexes = map._scaleIndexes || {};
  map._scaleIndexes[sourceId] = { index, globalMax, maxProp, dataType, reportMax };

  return globalMax;
};

/** Current viewport as [west, south, east, north]. */
const viewportBounds = (map) => {
  const bounds = map.getBounds();
  return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];
};

const Map = ({
  mapRef,
  setMapLoaded,
  setMapError,
  setKelpStats,
  setSelectedHexagon,
  setSelectedDronePolygon,
  setSelectedACOPolygon,
  setSelectedRegion,
  setSidebarType,
  setShowSidebar,
  showSidebar,
  setDroneKelpData,
  setACOKelpData,
  selectedYear = 2024,
  setOverallMaxKelp,
  onLayerVisibilityChangeRef,
  onAggregationChangeRef,
  onExtentVisibilityChangeRef,
  setDroneMaxKelp, // Add this prop
  setACOMaxKelp, // Add this prop
  setRegionMaxKelp, // Add this prop
  setSentinelMaxKelp, // Add this prop
  setPlanetMaxKelp, // Add this prop
  setCurrentZoom, // Add this prop
  setSelectedAggregation, // Add this prop
  initialDataSource = 'landsat', // Data source the map opens on (from the URL)
  initialView = null, // Center/zoom from the URL; null means fit to the data
  onViewChange, // Reports center/zoom once a pan or zoom settles
  autoScaleToViewport = true, // Rescale colour ramps to the features in view
  isTimeSliderPlaying = false, // Add this prop to control tooltip visibility
  aoiGeojson = null, // Uploaded AOI polygon GeoJSON
  onRawDataLoaded, // Callback to pass raw GeoJSON data to parent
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
  const layersInitializedRef = useRef(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  // Bumped whenever a colour scale max changes, to re-trigger the repaint effect
  const [scaleVersion, setScaleVersion] = useState(0);

  useEffect(() => {
    onViewChangeRef.current = onViewChange;
  }, [onViewChange]);

  // Load kelp data using custom hook
  const {
    kelpData,
    droneData,
    acoData,
    dfoRegionsData,
    sentinelData,
    planetData,
    parsedDroneData,
    parsedACOData,
    loading: dataLoading,
    error: dataError,
  } = useKelpData();

  // Landsat, Planet, ACO and Drone are fetched as one batch, so the map waits for
  // all four. Sentinel is excluded from the build (useKelpData returns null), so
  // its layers are skipped rather than treated as a failure.
  const requiredDataReady = Boolean(kelpData && planetData && acoData && droneData);

  // Layer visibility state
  const [layerVisibility, setLayerVisibility] = useState({
    landsat: initialDataSource === 'landsat',
    drone: initialDataSource === 'drone',
    aco: initialDataSource === 'aco',
    sentinel: initialDataSource === 'sentinel',
    planet: initialDataSource === 'planet',
  });

  // Aggregation state
  const [aggregationType, setAggregationType] = useState('hexagons');

  // Extent visibility state (tracks if checkbox is checked)
  const [extentVisible, setExtentVisible] = useState(false);

  // Track previous layer visibility to detect when switching to drone
  const prevLayerVisibilityRef = useRef(layerVisibility);

  // Store selectedYear in a ref so it's accessible in event handlers
  const selectedYearRef = useRef(selectedYear);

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

  /** Reset the parent state backing every detail panel. */
  const clearSelectionPanels = useCallback(() => {
    setSelectedHexagon(null);
    setSelectedDronePolygon(null);
    setSelectedACOPolygon(null);
    setSelectedRegion(null);
  }, [setSelectedACOPolygon, setSelectedDronePolygon, setSelectedHexagon, setSelectedRegion]);

  /**
   * Open the detail panel for one selection. Only one panel is ever meaningful,
   * so this always resets the others instead of each handler remembering which of
   * its siblings to clear.
   */
  const showSelectionPanel = useCallback(
    ({ hexagon = null, drone = null, aco = null, region = null, sidebar }) => {
      setSelectedHexagon(hexagon);
      setSelectedDronePolygon(drone);
      setSelectedACOPolygon(aco);
      setSelectedRegion(region);
      setSidebarType(sidebar);
      setShowSidebar(true);
    },
    [
      setSelectedACOPolygon,
      setSelectedDronePolygon,
      setSelectedHexagon,
      setSelectedRegion,
      setShowSidebar,
      setSidebarType,
    ]
  );

  /**
   * Wire hover, mouse-leave and click for one source's fill layer. Every
   * interactive source goes through here, so they all get the same suppression
   * while an AOI is being drawn, the same cross-layer clearing, and the same
   * layer-priority handling.
   */
  const wireSourceInteractions = useCallback(
    ({ sourceId, layerType, popupTitle, popupExtraRows, flyToOnSelect = true, onSelect }) => {
      const mapInstance = map.current;
      const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false });

      const handlers = createLayerEventHandlers({
        map: mapInstance,
        layerType,
        sourceId,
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
      });

      const fillId = `${sourceId}-fill`;
      const clearHover = () => handlers.handleMouseLeave();
      hoverCleanupsRef.current[sourceId] = clearHover;

      mapInstance.on('mousemove', fillId, (e) => handlers.handleMouseMove(e));
      mapInstance.on('mouseleave', fillId, clearHover);
      mapInstance.on('click', fillId, (e) => {
        selectedIdsRef.current[sourceId] = handlers.handleClick(e)?.selectionId ?? null;
      });
    },
    [clearFeatureSelections, clearSourceHovers]
  );

  /**
   * Build the source, layers, colour scale and handlers for a source with one
   * value per year. Returns false when the data is missing or setup threw, so the
   * caller can decide whether that source is essential.
   */
  const addSingleValueSource = useCallback(
    ({
      key,
      data,
      visible = false,
      popupTitle,
      popupExtraRows,
      selectedLineWidth,
      flyToOnSelect,
      fallbackMax,
      reportMax,
      onSelect,
    }) => {
      const mapInstance = map.current;
      const config = SINGLE_VALUE_SOURCES[key];
      const { sourceId, dataType, maxProp, firstYear, lastYear } = config;

      if (!mapInstance || !data?.features) return false;
      if (mapInstance.getSource(sourceId)) return true; // Already built

      try {
        // One colour scale across all years keeps features comparable as the time
        // slider moves
        const clippedMax = indexSource(mapInstance, config, data, reportMax);
        if (!clippedMax) {
          console.warn(
            `${sourceId}: no kelp values found for ${firstYear}-${lastYear}, using a fallback colour scale`
          );
        }
        const maxKelp = clippedMax || fallbackMax || 1;

        mapInstance[maxProp] = maxKelp;
        reportMax?.(maxKelp * getPixelToM2(dataType));

        mapInstance.addSource(sourceId, { type: 'geojson', data });

        addSourceLayers(mapInstance, {
          sourceId,
          fillPaint: singleValueFillPaint(
            `nKelp_Sum_${selectedYearRef.current}`,
            createColorSteps(maxKelp, dataType)
          ),
          visible,
          selectedLineWidth,
        });

        wireSourceInteractions({
          sourceId,
          layerType: dataType,
          popupTitle,
          popupExtraRows,
          flyToOnSelect,
          onSelect,
        });
        return true;
      } catch (error) {
        console.error(`Error setting up the ${sourceId} layers:`, error);
        return false;
      }
    },
    [wireSourceInteractions]
  );

  /**
   * Build the source, layers, colour scale and handlers for a source whose yearly
   * totals are split across species columns.
   */
  const addSpeciesSource = useCallback(
    ({ key, data, labelField, reportMax, onSelect }) => {
      const mapInstance = map.current;
      const config = SPECIES_SOURCES[key];
      const { sourceId, dataType, maxProp, species, firstYear, lastYear, idOffset } = config;

      if (!mapInstance || !data?.features) return false;
      if (mapInstance.getSource(sourceId)) return true; // Already built

      try {
        // Feature state needs an id and these files ship without one
        data.features.forEach((feature, index) => {
          feature.properties = feature.properties || {};
          feature.properties._featureId = index + idOffset;
        });

        const clippedMax = indexSource(mapInstance, config, data, reportMax);
        if (!clippedMax) {
          console.warn(
            `${sourceId}: no kelp values found for ${firstYear}-${lastYear}, using a fallback colour scale`
          );
        }
        const maxKelp = clippedMax || 1;

        mapInstance[maxProp] = maxKelp;
        reportMax?.(maxKelp * getPixelToM2(dataType));

        mapInstance.addSource(sourceId, {
          type: 'geojson',
          data,
          promoteId: '_featureId', // Use our custom property as the feature ID
        });

        addSourceLayers(mapInstance, {
          sourceId,
          fillPaint: speciesFillPaint(
            `nKelp_Sum_${selectedYearRef.current}`,
            species,
            createColorSteps(maxKelp, dataType)
          ),
          visible: false, // Start hidden; the data source toggle reveals it
        });

        if (labelField) {
          mapInstance.addLayer({
            id: `${sourceId}-labels`,
            type: 'symbol',
            source: sourceId,
            layout: {
              'text-field': ['get', labelField],
              'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
              'text-size': 12,
              'text-anchor': 'center',
              visibility: 'none',
            },
            paint: {
              'text-color': '#ff6b35',
              'text-halo-color': '#ffffff',
              'text-halo-width': 2,
            },
          });
        }

        wireSourceInteractions({ sourceId, layerType: dataType, onSelect });
        return true;
      } catch (error) {
        console.error(`Error setting up the ${sourceId} layers:`, error);
        return false;
      }
    },
    [wireSourceInteractions]
  );

  // Update the ref when selectedYear changes
  useEffect(() => {
    selectedYearRef.current = selectedYear;
  }, [selectedYear]);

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

  // Pass loaded data to parent components
  useEffect(() => {
    if (parsedDroneData.length > 0) {
      setDroneKelpData(parsedDroneData);
    }
  }, [parsedDroneData, setDroneKelpData]);

  useEffect(() => {
    if (parsedACOData.length > 0) {
      setACOKelpData(parsedACOData);
    }
  }, [parsedACOData, setACOKelpData]);

  // Pass raw GeoJSON data to parent for AOI analysis
  useEffect(() => {
    if (requiredDataReady && onRawDataLoaded) {
      onRawDataLoaded({ kelpData, sentinelData, planetData, droneData, acoData });
    }
  }, [requiredDataReady, kelpData, sentinelData, planetData, droneData, acoData, onRawDataLoaded]);

  // Handle data loading errors
  useEffect(() => {
    if (dataError) {
      setMapError(`Failed to load kelp data: ${dataError}`);
    }
  }, [dataError, setMapError]);

  // Clear map selections when sidebar is closed
  useEffect(() => {
    if (showSidebar || !map.current) return;

    clearFeatureSelections();
    clearSelectionPanels();
  }, [showSidebar, clearFeatureSelections, clearSelectionPanels]);

  // Rebuild the fill paint of every source when the year changes, or when the
  // viewport rescale below moves a colour scale maximum.
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;
    const yearKey = `nKelp_Sum_${selectedYear}`;

    const applyFillPaint = (sourceId, fillPaint) => {
      const fillId = `${sourceId}-fill`;
      if (!mapInstance.getLayer(fillId)) return;

      mapInstance.setPaintProperty(fillId, 'fill-color', fillPaint['fill-color']);
      mapInstance.setPaintProperty(fillId, 'fill-opacity', fillPaint['fill-opacity']);
    };

    Object.values(SINGLE_VALUE_SOURCES).forEach(({ sourceId, dataType, maxProp }) => {
      const maxKelp = mapInstance[maxProp];
      if (!maxKelp) return; // Source was never set up, so its colour scale is unknown

      applyFillPaint(sourceId, singleValueFillPaint(yearKey, createColorSteps(maxKelp, dataType)));
    });

    Object.values(SPECIES_SOURCES).forEach(({ sourceId, dataType, maxProp, species }) => {
      const maxKelp = mapInstance[maxProp];
      if (!maxKelp) return;

      applyFillPaint(
        sourceId,
        speciesFillPaint(yearKey, species, createColorSteps(maxKelp, dataType))
      );
    });
  }, [selectedYear, isDataLoaded, scaleVersion]);

  // Rescale the colour ramps to the features currently in view, so the full
  // colour range is spent on what the user is looking at rather than on a
  // coastwide spread. The max spans all years of the visible features, which
  // keeps colours stable while scrubbing the time slider — only panning and
  // zooming rescale.
  useEffect(() => {
    if (!map.current || !isDataLoaded) return undefined;

    const mapInstance = map.current;

    const rescale = () => {
      const scales = mapInstance._scaleIndexes;
      if (!scales) return;

      const bounds = autoScaleToViewport ? viewportBounds(mapInstance) : null;
      let changed = false;

      Object.values(scales).forEach(({ index, globalMax, maxProp, dataType, reportMax }) => {
        // Nothing in the dataset to scale to, so the build-time fallback stands
        if (!globalMax) return;

        // A view with no kelp in it has nothing to scale to either — hold the
        // dataset-wide max rather than blanking the ramp
        const max = maxInBounds(index, bounds) || globalMax;
        if (max === mapInstance[maxProp]) return;

        mapInstance[maxProp] = max;
        reportMax?.(max * getPixelToM2(dataType));
        changed = true;
      });

      // Re-triggers the repaint effect above, which reads the maxes just written
      if (changed) setScaleVersion((version) => version + 1);
    };

    // Run once so unchecking the control restores the dataset-wide scales, and so
    // sources built after the last move pick up the current view
    rescale();

    if (!autoScaleToViewport) return undefined;
    mapInstance.on('moveend', rescale);
    return () => mapInstance.off('moveend', rescale);
  }, [autoScaleToViewport, isDataLoaded, dfoRegionsData]);

  // Layer visibility management. Aggregation is folded in here because it also
  // decides whether the Landsat hexagons or the DFO regions are shown — as two
  // separate effects they raced to set the same layers.
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;
    const landsatVisible = Boolean(layerVisibility.landsat);

    const visibleBySource = {
      [SINGLE_VALUE_SOURCES.landsat.sourceId]: landsatVisible && aggregationType === 'hexagons',
      [SINGLE_VALUE_SOURCES.regions.sourceId]: landsatVisible && aggregationType === 'regions',
      [SINGLE_VALUE_SOURCES.sentinel.sourceId]: Boolean(layerVisibility.sentinel),
      [SINGLE_VALUE_SOURCES.planet.sourceId]: Boolean(layerVisibility.planet),
      [SPECIES_SOURCES.aco.sourceId]: Boolean(layerVisibility.aco),
      [SPECIES_SOURCES.drone.sourceId]: Boolean(layerVisibility.drone),
    };

    // Note: extent boundary layers are controlled by the Legend checkbox, not by
    // data source visibility

    try {
      Object.entries(visibleBySource).forEach(([sourceId, visible]) => {
        setSourceVisibility(mapInstance, sourceId, visible);

        // A layer hidden mid-hover never fires mouseleave, so its highlight and
        // popup have to be dropped here
        if (!visible) clearSourceHover(sourceId);
      });
    } catch (error) {
      console.error('Error updating layer visibility:', error);
    }
  }, [layerVisibility, aggregationType, isDataLoaded, clearSourceHover]);

  // Auto-pan to drone data when switching to drone view if no drone hexagons are in viewport
  useEffect(() => {
    if (!map.current || !isDataLoaded || !droneData) return;

    const mapInstance = map.current;
    const prevVisibility = prevLayerVisibilityRef.current;

    // Check if we just switched TO drone (wasn't drone before, is drone now)
    const switchedToDrone = !prevVisibility.drone && layerVisibility.drone;

    if (switchedToDrone) {
      const TRIGGER_ZOOM_THRESHOLD = 8;
      const currentZoom = mapInstance.getZoom();

      // Only auto-zoom when quite zoomed out — at zoom >= threshold the user can
      // already see the drone hexagons and we shouldn't disturb their view.
      if (currentZoom >= TRIGGER_ZOOM_THRESHOLD) return;

      // Calculate the drone data bounds
      const droneBounds = new mapboxgl.LngLatBounds();

      droneData.features.forEach((feature) => {
        if (feature.geometry.type === 'Polygon') {
          feature.geometry.coordinates[0].forEach((coord) => {
            droneBounds.extend(coord);
          });
        } else if (feature.geometry.type === 'MultiPolygon') {
          feature.geometry.coordinates.forEach((polygon) => {
            polygon[0].forEach((coord) => {
              droneBounds.extend(coord);
            });
          });
        }
      });

      // Zoom to full drone data extent
      if (!droneBounds.isEmpty()) {
        mapInstance.fitBounds(droneBounds, {
          padding: 50,
          duration: 3000,
        });
      }
    }

    // Update the previous visibility ref
    prevLayerVisibilityRef.current = layerVisibility;
  }, [layerVisibility, isDataLoaded, droneData]);

  // Expose layer visibility controls to parent via callback
  useEffect(() => {
    if (onLayerVisibilityChangeRef) {
      const handleVisibilityChange = (visibilityState) => {
        setLayerVisibility(visibilityState);
      };

      // Store the handler so parent can use it
      onLayerVisibilityChangeRef.current = handleVisibilityChange;
    }
  }, [onLayerVisibilityChangeRef]);

  // Expose aggregation controls to parent via callback
  useEffect(() => {
    if (onAggregationChangeRef) {
      const handleAggregationChange = (newAggregation) => {
        setAggregationType(newAggregation);
        // Also update parent state for legend adjustment
        if (setSelectedAggregation) {
          setSelectedAggregation(newAggregation);
        }
      };

      // Store the handler so parent can use it
      onAggregationChangeRef.current = handleAggregationChange;
    }
  }, [onAggregationChangeRef, setSelectedAggregation]);

  // Expose extent visibility controls to parent via callback
  useEffect(() => {
    if (onExtentVisibilityChangeRef) {
      const handleExtentVisibilityChange = (visible) => {
        setExtentVisible(visible);
      };

      // Store the handler so parent can use it
      onExtentVisibilityChangeRef.current = handleExtentVisibilityChange;
    }
  }, [onExtentVisibilityChangeRef]);

  // Show only the extent outline matching the active data source. All are
  // vector-tile layers, so a hidden one costs no tile requests.
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const activeSource = SOURCE_PRECEDENCE.find((key) => layerVisibility[key]) ?? 'landsat';

    Object.entries(EXTENT_TILESETS).forEach(([layerId, { dataSources }]) => {
      if (!map.current.getLayer(layerId)) return;

      const visible = extentVisible && dataSources.includes(activeSource);
      map.current.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
    });
  }, [extentVisible, layerVisibility, isDataLoaded]);

  // Hand the loaded data to the 'dataready' handler registered at map creation,
  // which is where every source is built the same way.
  useEffect(() => {
    if (!map.current || !isMapReady || dataLoading) return;
    if (!requiredDataReady || layersInitializedRef.current) return;

    layersInitializedRef.current = true;
    map.current._sourceData = { kelpData, sentinelData, planetData, droneData, acoData };
    map.current.fire('dataready');
  }, [
    requiredDataReady,
    kelpData,
    sentinelData,
    planetData,
    droneData,
    acoData,
    dataLoading,
    isMapReady,
  ]);

  // Setup DFO regions layers when data is ready. They are an alternative
  // aggregation of the Landsat data and arrive separately from the hexagons.
  useEffect(() => {
    if (!map.current || !dfoRegionsData || !isDataLoaded) return;

    addSingleValueSource({
      key: 'regions',
      data: dfoRegionsData,
      visible: false, // Start hidden (hexagons shown by default)
      selectedLineWidth: 2, // Regions are large, so a thicker highlight reads better
      flyToOnSelect: false, // Recentring on a whole management area is disorienting
      fallbackMax: map.current[SINGLE_VALUE_SOURCES.landsat.maxProp],
      reportMax: setRegionMaxKelp,
      popupTitle: (properties) => `DFO Region ${properties.MGMT_A_ID || 'Unknown'}`,
      popupExtraRows: (properties) => [
        `Percent mapped: ${(properties.percentMapped || 0).toFixed(1)}%`,
      ],
      onSelect: (feature) => showSelectionPanel({ region: feature.properties, sidebar: 'region' }),
    });
  }, [dfoRegionsData, isDataLoaded, addSingleValueSource, showSelectionPanel, setRegionMaxKelp]);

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
        // Set initial zoom level
        if (setCurrentZoom) {
          setCurrentZoom(map.current.getZoom());
        }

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

      // Listen for zoom changes
      map.current.on('zoom', () => {
        if (setCurrentZoom && map.current) {
          setCurrentZoom(map.current.getZoom());
        }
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
      map.current.on('click', (e) => {
        if (!e.point) return;
        // Drawing/editing an AOI — leave selections alone
        if (aoiDrawingRef.current) return;

        const layers = [...INTERACTIVE_FILL_LAYERS, 'aoi-polygon-fill'].filter((layerId) =>
          map.current.getLayer(layerId)
        );
        if (map.current.queryRenderedFeatures(e.point, { layers }).length > 0) return;

        clearFeatureSelections();
        clearSelectionPanels();
        setShowSidebar(false);
      });

      // Listen for custom dataready event to setup layers
      map.current.on('dataready', () => {
        const { kelpData, sentinelData, planetData, droneData, acoData } =
          map.current._sourceData ?? {};

        if (!kelpData || !planetData || !acoData || !droneData) {
          console.error('dataready fired before the required kelp data was available');
          return;
        }

        // Landsat coastal hexagons — the default view, so a failure here is fatal
        const landsatReady = addSingleValueSource({
          key: 'landsat',
          data: kelpData,
          visible: true,
          reportMax: (maxKelpM2) => {
            setOverallMaxKelp(maxKelpM2);
            // Landsat hexagon data is already in m² (pre-scaled in JSON)
            setKelpStats({ min: 0, max: Math.round(maxKelpM2) });
          },
          onSelect: (feature) =>
            showSelectionPanel({ hexagon: feature.properties, sidebar: 'hexagon' }),
        });

        if (!landsatReady) {
          setMapError('Failed to setup kelp layers');
          return;
        }

        // Fit the map to the Landsat extent before revealing it, unless the URL
        // asked for a specific view
        if (!initialViewRef.current) {
          const bounds = new mapboxgl.LngLatBounds();
          kelpData.features.forEach((feature) => {
            if (feature.geometry.type === 'Polygon') {
              feature.geometry.coordinates[0].forEach((coord) => bounds.extend(coord));
            }
          });
          if (!bounds.isEmpty()) {
            map.current.fitBounds(bounds, { padding: 50, duration: 0 });
          }
        }

        // Now that bounds are set, show the map
        setIsDataLoaded(true);

        // Sentinel is excluded from the build, so missing data is expected here
        // and addSingleValueSource simply skips it
        addSingleValueSource({
          key: 'sentinel',
          data: sentinelData,
          reportMax: setSentinelMaxKelp,
          onSelect: (feature) =>
            showSelectionPanel({ hexagon: feature.properties, sidebar: 'sentinel' }),
        });

        addSingleValueSource({
          key: 'planet',
          data: planetData,
          reportMax: setPlanetMaxKelp,
          onSelect: (feature) =>
            showSelectionPanel({ hexagon: feature.properties, sidebar: 'planet' }),
        });

        addSpeciesSource({
          key: 'aco',
          data: acoData,
          reportMax: setACOMaxKelp,
          onSelect: (feature) =>
            showSelectionPanel({
              aco: {
                regionName: feature.properties.GRID_ID || 'Unknown',
                properties: feature.properties,
              },
              sidebar: 'aco',
            }),
        });

        addSpeciesSource({
          key: 'drone',
          data: droneData,
          labelField: 'name',
          reportMax: setDroneMaxKelp,
          onSelect: (feature) =>
            showSelectionPanel({
              drone: {
                hexId: feature.properties.GRID_ID || feature.properties.id || 'Unknown',
                properties: feature.properties,
              },
              sidebar: 'drone',
            }),
        });

        // Extent outlines last, so each one's beforeId hexagon fill already
        // exists. They stay hidden until the Legend checkbox enables them, and a
        // source whose hexagons failed to load still gets its outline.
        Object.keys(EXTENT_TILESETS).forEach((layerId) => addExtentTileLayer(map.current, layerId));

        // Note: DFO regions are set up in a separate effect that runs after this
        // one (see "Setup DFO regions layers")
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
      layersInitializedRef.current = false;
      hoverCleanupsRef.current = {};
      selectedIdsRef.current = {};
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

    const AOI_SOURCE = 'aoi-polygon';
    const AOI_FILL = 'aoi-polygon-fill';
    const AOI_OUTLINE = 'aoi-polygon-outline';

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
    map.current.on('click', AOI_FILL, () => {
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
          backgroundColor: '#f0f0f0',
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
              color: '#333',
              marginBottom: '10px',
            }}
          >
            Loading Kelp Explorer...
          </div>
        </div>
      </div>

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
  setKelpStats: PropTypes.func,
  setSelectedHexagon: PropTypes.func,
  setSelectedDronePolygon: PropTypes.func,
  setSelectedACOPolygon: PropTypes.func,
  setSelectedRegion: PropTypes.func,
  setSidebarType: PropTypes.func,
  setShowSidebar: PropTypes.func,
  showSidebar: PropTypes.bool,
  setDroneKelpData: PropTypes.func,
  setACOKelpData: PropTypes.func,
  selectedYear: PropTypes.number,
  setOverallMaxKelp: PropTypes.func,
  onLayerVisibilityChangeRef: refShape,
  onAggregationChangeRef: refShape,
  onExtentVisibilityChangeRef: refShape,
  setDroneMaxKelp: PropTypes.func,
  setACOMaxKelp: PropTypes.func,
  setRegionMaxKelp: PropTypes.func,
  setSentinelMaxKelp: PropTypes.func,
  setPlanetMaxKelp: PropTypes.func,
  setCurrentZoom: PropTypes.func,
  setSelectedAggregation: PropTypes.func,
  initialDataSource: PropTypes.oneOf(DATA_SOURCES),
  initialView: PropTypes.shape({
    center: PropTypes.arrayOf(PropTypes.number),
    zoom: PropTypes.number,
  }),
  onViewChange: PropTypes.func,
  autoScaleToViewport: PropTypes.bool,
  isTimeSliderPlaying: PropTypes.bool,
  aoiGeojson: PropTypes.shape({ features: PropTypes.array }),
  onRawDataLoaded: PropTypes.func,
  drawMode: PropTypes.oneOf(['draw', 'edit', null]),
  setDrawMode: PropTypes.func,
  drawRef: refShape,
  onDrawComplete: PropTypes.func,
  onDrawUpdate: PropTypes.func,
  onDrawDelete: PropTypes.func,
};

export default Map;
