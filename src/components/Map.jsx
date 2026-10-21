import 'mapbox-gl/dist/mapbox-gl.css';
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';

import MapboxDraw from '@mapbox/mapbox-gl-draw';
import bbox from '@turf/bbox';
import mapboxgl from 'mapbox-gl';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useColorMode } from '../hooks/useColorMode';
import { useKelpData } from '../hooks/useKelpData';
import { computeSigmaClippedMax, createColorSteps } from '../utils/colorScale';
import { formatYearRange } from '../utils/datasetYears';
import { DATASETS, LOADED_DATASETS } from '../utils/dataSources';
import { EXTENT_TILESETS } from '../utils/extentTilesets';
import { fillOpacity } from '../utils/fillOpacity';
import { createLayerEventHandlers } from '../utils/mapEventHandlers';
import { DEFAULT_MAP_MODE, MAP_MODES } from '../utils/mapModes';
import { applyMapColorMode } from '../utils/mapTheme';
import { addNoDataPatterns, NO_DATA_PATTERN } from '../utils/noDataPattern';
import {
  annotateStatusBaselines,
  referencePeriod,
  referenceYears,
  statusFillPaint,
  statusNoDataFilter,
} from '../utils/statusMap';
import {
  annotateTrends,
  resolveTrendRange,
  TREND_NO_DATA_FILTER,
  trendFillPaint,
} from '../utils/trendMap';
import { DATA_SOURCES, DEFAULT_DATA_SOURCE, DEFAULT_VIEW, DEFAULT_YEAR } from '../utils/urlState';

// Set your Mapbox access token
mapboxgl.accessToken =
  'pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg';

// Validate token
if (!mapboxgl.accessToken || mapboxgl.accessToken === '') {
  console.error('Mapbox access token is not set!');
}

// Passed to every layer's handlers so higher-priority layers (drone over ACO
// over the coastal sources) keep winning hover and clicks where they overlap
const LAYER_CONFIGS = Object.entries(DATASETS).map(([key, { sourceId }]) => ({
  layerType: key,
  sourceId,
}));

const INTERACTIVE_FILL_LAYERS = LAYER_CONFIGS.map(({ sourceId }) => `${sourceId}-fill`);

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

// Fills have no resting outline (opacity: see fillOpacity); the outline layer
// only marks the hovered hexagon
const HOVER_OUTLINE_PAINT = {
  'line-color': '#1f2937',
  'line-width': 1.5,
  'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.9, 0],
};

// Every suffix a source's layers can use, so they can be toggled as a unit
const SOURCE_LAYER_SUFFIXES = ['fill', 'nodata', 'outline', 'selected', 'labels'];

// Null is coalesced to -1, below every real value
const singleValueExpression = (yearKey) => ['coalesce', ['get', yearKey], -1];

/**
 * Fill paint for a source with one value per year. A missing value means the
 * feature was not surveyed that year, which renders transparent (and hatched by
 * the `-nodata` layer) rather than as a surveyed-but-empty white hexagon.
 */
const singleValueFillPaint = (yearKey, colorSteps) => {
  const value = singleValueExpression(yearKey);

  return {
    'fill-color': ['step', value, ...colorSteps],
    'fill-opacity': fillOpacity(['>=', value, 0]), // Transparent for null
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
    'fill-opacity': fillOpacity(hasData), // Transparent when not surveyed this year
  };
};

/** Fill paint and `-nodata` filter for a single-value source in any map mode. */
const singleValuePaint = (mapMode, yearKey, colorSteps, trendMax) => {
  if (mapMode === 'trend')
    return { fillPaint: trendFillPaint(trendMax), filter: TREND_NO_DATA_FILTER };
  if (mapMode === 'status') {
    return { fillPaint: statusFillPaint(yearKey), filter: statusNoDataFilter(yearKey) };
  }
  return { fillPaint: singleValueFillPaint(yearKey, colorSteps), filter: noDataFilter(yearKey) };
};

/** Filter for the `-nodata` layer: features with no value for the year. */
const noDataFilter = (yearKey, species) => [
  '!',
  species ? speciesHasDataExpression(yearKey, species) : ['>=', singleValueExpression(yearKey), 0],
];

/** Add the fill/no-data/outline/selection-highlight layers that every kelp source shares. */
const addSourceLayers = (map, { sourceId, fillPaint, filter, visible, selectedLineWidth = 1 }) => {
  const visibility = visible ? 'visible' : 'none';

  map.addLayer({
    id: `${sourceId}-fill`,
    type: 'fill',
    source: sourceId,
    paint: fillPaint,
    layout: { visibility },
  });

  addNoDataPatterns(map);
  map.addLayer({
    id: `${sourceId}-nodata`,
    type: 'fill',
    source: sourceId,
    filter,
    paint: { 'fill-pattern': NO_DATA_PATTERN.light }, // Swapped by applyMapColorMode
    layout: { visibility },
  });

  map.addLayer({
    id: `${sourceId}-outline`,
    type: 'line',
    source: sourceId,
    paint: HOVER_OUTLINE_PAINT,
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

/** Every yearly value in a single-value source, for the colour-scale max. */
const collectSingleValues = (data, { years }) => {
  const values = [];

  years.forEach((year) => {
    const yearKey = `nKelp_Sum_${year}`;
    data.features.forEach((feature) => {
      const value = feature.properties?.[yearKey];
      if (value != null) values.push(value);
    });
  });

  return values;
};

/** Per-feature, per-year species totals for a species source. */
const collectSpeciesTotals = (data, { years, species }) => {
  const totals = [];

  years.forEach((year) => {
    data.features.forEach((feature) => {
      const props = feature.properties || {};
      let total = 0;
      species.forEach((name) => {
        const value = props[`nKelp_Sum_${year}_${name}`];
        if (value != null) total += value;
      });
      if (total > 0) totals.push(total);
    });
  });

  return totals;
};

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
  setSelection, // Receives { key, properties } for the clicked feature, or null
  setSidebarType,
  setShowSidebar,
  showSidebar,
  selectedYear = DEFAULT_YEAR,
  dataSource = DEFAULT_DATA_SOURCE, // Dataset whose layers are shown
  extentVisible = false, // Footprint outline of the active dataset
  setMaxKelp, // Reports (key, m²) once a dataset's colour-scale max is known
  setCurrentZoom,
  mapMode = DEFAULT_MAP_MODE, // 'annual' shades the selected year; 'trend' the trend over trendRange; 'status' the year vs its reference median
  trendRange = null, // [start, end] the trend is fitted over, clamped per source; null = full record
  setTrendMax, // Reports (key, %/yr) once a source's trend colour scale is known
  initialView = null, // Center/zoom from the URL; null means fit to the data
  onViewChange, // Reports center/zoom once a pan or zoom settles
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
  const { mode: colorMode } = useColorMode();

  useEffect(() => {
    onViewChangeRef.current = onViewChange;
  }, [onViewChange]);

  // Every dataset with a file is fetched as one batch, so the map waits for all
  const { datasets, dataYears, loading: dataLoading, error: dataError } = useKelpData();
  const requiredDataReady = LOADED_DATASETS.every((key) => datasets[key]);

  // Read when sources are built, so each starts with the right visibility
  const dataSourceRef = useRef(dataSource);

  // Track the previous dataset to detect switching to a fitOnSelect one
  const prevDataSourceRef = useRef(dataSource);

  // Store selectedYear in a ref so it's accessible in event handlers
  const selectedYearRef = useRef(selectedYear);

  // Read by the popups and by sources built after the mode was set
  const mapModeRef = useRef(mapMode);

  const trendRangeRef = useRef(trendRange);

  // Per single-value source: its data and coverage, the range its features were
  // last fitted over, that fit's colour-scale max (%/yr) and its period label
  const trendSourcesRef = useRef({});
  const trendMaxRef = useRef({});

  // Kelp colour-scale max (m²) per source, fixed across years
  const maxKelpRef = useRef({});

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

  // Species columns each species source turned out to carry, recorded when the
  // source is built so the year-change repaint can rebuild its paint expressions
  const sourceSpeciesRef = useRef({});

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
      trendPeriod,
      statusPeriod,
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
        mapModeRef,
        trendPeriod,
        statusPeriod,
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
   * Fit every feature of a single-value source over the current trend range.
   * Returns false when they were already fitted over it.
   */
  const fitSourceTrends = useCallback(
    (key) => {
      const source = trendSourcesRef.current[key];
      if (!source) return false;

      const [start, end] = resolveTrendRange(trendRangeRef.current, source.coverage);
      const period = formatYearRange({ firstYear: start, lastYear: end });
      if (source.period === period) return false;

      const years = source.coverage.years.filter((year) => year >= start && year <= end);
      const trendMax = annotateTrends(source.data.features, years);
      source.period = period;
      trendMaxRef.current[key] = trendMax;
      setTrendMax?.(key, trendMax);
      return true;
    },
    [setTrendMax]
  );

  /**
   * Build the source, layers, colour scale and handlers for a source with one
   * value per year. Returns false when the data is missing or setup threw, so the
   * caller can decide whether that source is essential.
   */
  const addSingleValueSource = useCallback(
    ({ key, data, coverage }) => {
      const mapInstance = map.current;
      const { sourceId } = DATASETS[key];
      const dataType = key;

      if (!mapInstance || !data?.features || !coverage?.years?.length) return false;
      if (mapInstance.getSource(sourceId)) return true; // Already built

      try {
        // One colour scale across all years keeps features comparable as the time
        // slider moves
        const clippedMax = computeSigmaClippedMax(collectSingleValues(data, coverage));
        if (!clippedMax) {
          console.warn(
            `${sourceId}: no kelp values found for ${formatYearRange(coverage)}, using a fallback colour scale`
          );
        }
        const maxKelp = clippedMax || 1;

        maxKelpRef.current[key] = maxKelp;
        setMaxKelp?.(key, maxKelp);

        // Written onto the features before the source copies them
        trendSourcesRef.current[key] = { data, coverage, period: null };
        fitSourceTrends(key);
        annotateStatusBaselines(data.features, referenceYears(coverage));

        mapInstance.addSource(sourceId, { type: 'geojson', data });

        const { fillPaint, filter } = singleValuePaint(
          mapModeRef.current,
          `nKelp_Sum_${selectedYearRef.current}`,
          createColorSteps(maxKelp, dataType),
          trendMaxRef.current[key]
        );
        addSourceLayers(mapInstance, {
          sourceId,
          fillPaint,
          filter,
          visible: dataSourceRef.current === key,
        });

        wireSourceInteractions({
          sourceId,
          layerType: dataType,
          trendPeriod: () => trendSourcesRef.current[key]?.period,
          statusPeriod: formatYearRange(referencePeriod(coverage)),
          onSelect: (feature) => showSelectionPanel(key, feature.properties),
        });
        return true;
      } catch (error) {
        console.error(`Error setting up the ${sourceId} layers:`, error);
        return false;
      }
    },
    [fitSourceTrends, setMaxKelp, showSelectionPanel, wireSourceInteractions]
  );

  /**
   * Build the source, layers, colour scale and handlers for a source whose yearly
   * totals are split across species columns.
   */
  const addSpeciesSource = useCallback(
    ({ key, data, coverage }) => {
      const mapInstance = map.current;
      const { sourceId, labelField } = DATASETS[key];
      const dataType = key;
      const species = coverage?.species ?? [];

      if (!mapInstance || !data?.features || !species.length) return false;
      if (mapInstance.getSource(sourceId)) return true; // Already built

      try {
        sourceSpeciesRef.current[key] = species;

        const clippedMax = computeSigmaClippedMax(collectSpeciesTotals(data, coverage));
        if (!clippedMax) {
          console.warn(
            `${sourceId}: no kelp values found for ${formatYearRange(coverage)}, using a fallback colour scale`
          );
        }
        const maxKelp = clippedMax || 1;

        maxKelpRef.current[key] = maxKelp;
        setMaxKelp?.(key, maxKelp);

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
          filter: noDataFilter(`nKelp_Sum_${selectedYearRef.current}`, species),
          visible: dataSourceRef.current === key,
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
              visibility: dataSourceRef.current === key ? 'visible' : 'none',
            },
            paint: {
              'text-color': '#ff6b35',
              'text-halo-color': '#ffffff',
              'text-halo-width': 2,
            },
          });
        }

        wireSourceInteractions({
          sourceId,
          layerType: dataType,
          species,
          onSelect: (feature) => showSelectionPanel(key, feature.properties),
        });
        return true;
      } catch (error) {
        console.error(`Error setting up the ${sourceId} layers:`, error);
        return false;
      }
    },
    [setMaxKelp, showSelectionPanel, wireSourceInteractions]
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

  // Pass raw GeoJSON data to parent for AOI analysis
  useEffect(() => {
    if (requiredDataReady && onRawDataLoaded) {
      onRawDataLoaded(datasets, dataYears);
    }
  }, [requiredDataReady, datasets, dataYears, onRawDataLoaded]);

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

  // Rebuild the fill paint of every source when the year, map mode or trend range
  // changes. Each source's colour scale maximum is fixed, so only the year key
  // moves; a new trend range refits the trends and pushes them into the source.
  useEffect(() => {
    mapModeRef.current = mapMode;
    trendRangeRef.current = trendRange;
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;
    const yearKey = `nKelp_Sum_${selectedYear}`;

    const applyFillPaint = (sourceId, fillPaint, filter) => {
      const fillId = `${sourceId}-fill`;
      if (!mapInstance.getLayer(fillId)) return;

      mapInstance.setPaintProperty(fillId, 'fill-color', fillPaint['fill-color']);
      mapInstance.setPaintProperty(fillId, 'fill-opacity', fillPaint['fill-opacity']);
      mapInstance.setFilter(`${sourceId}-nodata`, filter);
    };

    Object.entries(DATASETS).forEach(([key, { sourceId, kind }]) => {
      const maxKelp = maxKelpRef.current[key];
      if (!maxKelp) return; // Source was never set up, so its colour scale is unknown
      const colorSteps = createColorSteps(maxKelp, key);

      if (kind === 'species') {
        const species = sourceSpeciesRef.current[key];
        if (species) {
          applyFillPaint(
            sourceId,
            speciesFillPaint(yearKey, species, colorSteps),
            noDataFilter(yearKey, species)
          );
        }
      } else {
        const trendMode = mapMode === 'trend';
        if (trendMode && fitSourceTrends(key)) {
          mapInstance.getSource(sourceId)?.setData(trendSourcesRef.current[key].data);
          clearSourceHover(sourceId); // An open popup would show the old fit
        }
        const { fillPaint, filter } = singleValuePaint(
          mapMode,
          yearKey,
          colorSteps,
          trendMaxRef.current[key]
        );
        applyFillPaint(sourceId, fillPaint, filter);
      }
    });
  }, [selectedYear, mapMode, trendRange, isDataLoaded, fitSourceTrends, clearSourceHover]);

  // Show only the active dataset's layers
  useEffect(() => {
    dataSourceRef.current = dataSource;
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;

    // Note: extent boundary layers are controlled by the Legend checkbox, not by
    // data source visibility

    try {
      Object.entries(DATASETS).forEach(([key, { sourceId }]) => {
        const visible = key === dataSource;
        setSourceVisibility(mapInstance, sourceId, visible);

        // A layer hidden mid-hover never fires mouseleave, so its highlight and
        // popup have to be dropped here
        if (!visible) clearSourceHover(sourceId);
      });
    } catch (error) {
      console.error('Error updating layer visibility:', error);
    }
  }, [dataSource, isDataLoaded, clearSourceHover]);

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
  }, [extentVisible, dataSource, isDataLoaded]);

  // Repaint the basemap and outlines for the colour mode. Runs again once the
  // data layers exist so they pick it up too.
  useEffect(() => {
    if (!map.current || !isMapReady) return;
    applyMapColorMode(map.current, colorMode);
  }, [colorMode, isMapReady, isDataLoaded]);

  // Hand the loaded data to the 'dataready' handler registered at map creation,
  // which is where every source is built the same way.
  useEffect(() => {
    if (!map.current || !isMapReady || dataLoading) return;
    if (!requiredDataReady || layersInitializedRef.current) return;

    layersInitializedRef.current = true;
    map.current._sourceData = { datasets, dataYears };
    map.current.fire('dataready');
  }, [requiredDataReady, datasets, dataYears, dataLoading, isMapReady]);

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
        const { datasets, dataYears } = map.current._sourceData ?? {};

        if (!datasets || !LOADED_DATASETS.every((key) => datasets[key])) {
          console.error('dataready fired before the required kelp data was available');
          return;
        }

        const addSource = (key) =>
          (DATASETS[key].kind === 'species' ? addSpeciesSource : addSingleValueSource)({
            key,
            data: datasets[key],
            coverage: dataYears[key],
          });

        // The default dataset frames the map, so a failure here is fatal
        if (!addSource(DEFAULT_DATA_SOURCE)) {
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

        LOADED_DATASETS.filter((key) => key !== DEFAULT_DATA_SOURCE).forEach(addSource);

        // Extent outlines last, so each one's beforeId hexagon fill already
        // exists. They stay hidden until the Legend checkbox enables them, and a
        // source whose hexagons failed to load still gets its outline.
        Object.keys(EXTENT_TILESETS).forEach((layerId) => addExtentTileLayer(map.current, layerId));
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
      sourceSpeciesRef.current = {};
      trendMaxRef.current = {};
      trendSourcesRef.current = {};
      maxKelpRef.current = {};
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
  setSelection: PropTypes.func,
  setSidebarType: PropTypes.func,
  setShowSidebar: PropTypes.func,
  showSidebar: PropTypes.bool,
  selectedYear: PropTypes.number,
  dataSource: PropTypes.oneOf(DATA_SOURCES),
  extentVisible: PropTypes.bool,
  setMaxKelp: PropTypes.func,
  setCurrentZoom: PropTypes.func,
  mapMode: PropTypes.oneOf(MAP_MODES),
  trendRange: PropTypes.arrayOf(PropTypes.number),
  setTrendMax: PropTypes.func,
  initialView: PropTypes.shape({
    center: PropTypes.arrayOf(PropTypes.number),
    zoom: PropTypes.number,
  }),
  onViewChange: PropTypes.func,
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
