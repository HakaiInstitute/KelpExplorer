/**
 * One controller per kelp source: builds its Mapbox source and layers once, then
 * repaints them for the selected year, map mode, trend range and visibility.
 * Plain JS behind the handful of map methods it calls, so it's tested against a
 * fake map (sourceController.test.js).
 *
 * The controller works on its own copy of the feature properties, so trend and
 * status annotations never reach the GeoJSON MapPage holds for AOI analysis.
 */

import { computeSigmaClippedMax } from './colorScale';
import { formatYearRange } from './datasetYears';
import { DATASETS } from './dataSources';
import { MAP_MODES, modeScale } from './mapModes';
import { scalePaint } from './modeScales';
import { addNoDataPatterns, NO_DATA_PATTERN } from './noDataPattern';
import { searchedSourceId } from './searchStatus';
import { annotateTrends, resolveTrendRange } from './trendMap';

// Fills have no resting outline (opacity: see fillOpacity); the outline layer
// only marks the hovered hexagon
const HOVER_OUTLINE_PAINT = {
  'line-color': '#1f2937',
  'line-width': 1.5,
  'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.9, 0],
};

// Searched hexagons (no stats) are an opt-in flat wash; no resting edges, so
// neighbours merge into one band. Colours swapped by applyMapColorMode
const SEARCHED_PAINT = {
  'fill-color': '#4b5563',
  'fill-opacity': 0.1,
  'fill-antialias': false, // Antialiasing draws seams between neighbours
};

const SEARCHED_HOVER_PAINT = {
  'line-color': '#374151',
  'line-width': 1,
  'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.9, 0],
};

// Simplifying a hexagon saves nothing, and since Mapbox 3.34 it drops whole
// tiles of small ones (Planet's 1 km hexagons) when zoomed out
const GEOJSON_OPTIONS = { type: 'geojson', tolerance: 0 };

// Every suffix a source's layers can use, so they can be toggled as a unit
const SOURCE_LAYER_SUFFIXES = ['fill', 'nodata', 'outline', 'selected', 'labels'];
const SEARCHED_LAYER_SUFFIXES = ['fill', 'outline'];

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

/** Add the fill/no-data/outline/selection-highlight layers that every kelp source shares. */
const addSourceLayers = (map, { sourceId, fillPaint, filter, visible, labelField }) => {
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
      'line-width': 1,
      'line-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0],
    },
    layout: { visibility },
  });

  if (labelField) {
    map.addLayer({
      id: `${sourceId}-labels`,
      type: 'symbol',
      source: sourceId,
      layout: {
        'text-field': ['get', labelField],
        'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
        'text-size': 12,
        'text-anchor': 'center',
        visibility,
      },
      paint: {
        'text-color': '#ff6b35',
        'text-halo-color': '#ffffff',
        'text-halo-width': 2,
      },
    });
  }
};

/** Searched hexagons get their own source, drawn under the kelp fill. */
const addSearchedLayers = (map, { sourceId, data, visible }) => {
  const id = searchedSourceId(sourceId);
  const visibility = visible ? 'visible' : 'none';

  map.addSource(id, { ...GEOJSON_OPTIONS, data });
  map.addLayer({
    id: `${id}-fill`,
    type: 'fill',
    source: id,
    paint: SEARCHED_PAINT,
    layout: { visibility },
  });
  map.addLayer({
    id: `${id}-outline`,
    type: 'line',
    source: id,
    paint: SEARCHED_HOVER_PAINT,
    layout: { visibility },
  });
};

/** Show or hide every layer belonging to a source. */
const setSourceVisibility = (map, sourceId, visible, suffixes = SOURCE_LAYER_SUFFIXES) => {
  const visibility = visible ? 'visible' : 'none';

  suffixes.forEach((suffix) => {
    const layerId = `${sourceId}-${suffix}`;
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, 'visibility', visibility);
    }
  });
};

/**
 * @param {Object} map Mapbox GL map, or anything with the same methods
 * @param {Object} options
 * @param {string} options.key Dataset id in DATASETS
 * @param {Object} options.data GeoJSON FeatureCollection; never modified
 * @param {Object} options.coverage Year/species coverage from extractYearCoverage
 * @param {Object} [options.searched] FeatureCollection of hexagons searched without stats
 * @param {Function} [options.clearHover] Drops the source's hover highlight and popup
 */
export function createSourceController(
  map,
  { key, data, coverage, searched = null, clearHover = () => {} }
) {
  const { sourceId, kind, labelField, trendMax } = DATASETS[key];
  const species = coverage?.species ?? [];

  let source = null; // The copy handed to Mapbox
  let maxKelp = null;
  let fittedPeriod = null; // Trend range the features were last fitted over
  let painted = null; // { year, mode } of the current fill paint
  let shown = false;
  let searchedShown = false;
  let state = null; // { year, mode, range } last asked for

  /** Fit trends over `range`; false when the features were already fitted over it. */
  const fitTrends = (range) => {
    if (kind !== 'single') return false;
    const [start, end] = resolveTrendRange(range, coverage);
    const period = `${start}-${end}`;
    if (period === fittedPeriod) return false;

    const years = coverage.years.filter((year) => year >= start && year <= end);
    annotateTrends(source.features, years);
    fittedPeriod = period;
    return true;
  };

  const paintFor = (year, mode) =>
    scalePaint(modeScale(mode, kind), {
      yearKey: `nKelp_Sum_${year}`,
      maxKelp,
      dataType: key,
      species,
      trendMax,
    });

  /**
   * Add the source and its layers, painted for `view`. Returns false when the
   * data can't be drawn; throws if Mapbox rejects it.
   *
   * @param {{year: number, mode: string, range: ?number[], visible: boolean,
   *   searchedVisible: ?boolean}} view `searchedVisible`: the searched-hexagons checkbox
   */
  const build = ({ year, mode, range, visible, searchedVisible = false }) => {
    const usable =
      data?.features && (kind === 'species' ? species.length : coverage?.years?.length);
    if (!usable) return false;

    // One colour scale across all years keeps features comparable as the time
    // slider moves
    const values = (kind === 'species' ? collectSpeciesTotals : collectSingleValues)(
      data,
      coverage
    );
    const clippedMax = computeSigmaClippedMax(values);
    if (!clippedMax) {
      console.warn(
        `${sourceId}: no kelp values found for ${formatYearRange(coverage)}, using a fallback colour scale`
      );
    }
    maxKelp = clippedMax || 1;

    source = {
      ...data,
      features: data.features.map((feature) => ({
        ...feature,
        properties: { ...feature.properties },
      })),
    };

    if (kind === 'single') {
      Object.values(MAP_MODES).forEach((m) => m.annotate?.(source.features, coverage));
      // Hidden sources are fitted when first shown
      if (visible) fitTrends(range);
    }

    searchedShown = visible && searchedVisible;
    if (searched?.features?.length) {
      addSearchedLayers(map, { sourceId, data: searched, visible: searchedShown });
    }

    map.addSource(sourceId, {
      ...GEOJSON_OPTIONS,
      data: source,
      ...(kind === 'species' && { promoteId: '_featureId' }),
    });
    addSourceLayers(map, { sourceId, ...paintFor(year, mode), visible, labelField });

    painted = { year, mode };
    shown = visible;
    state = { year, mode, range };
    return true;
  };

  /**
   * Bring the layers in line with `view`, touching the map only where it changed.
   * Hidden sources are left alone until shown.
   */
  const repaint = ({ year, mode, range, visible, searchedVisible = false }) => {
    state = { year, mode, range };

    // Searched hexagons need both the source and their checkbox
    const showSearched = visible && searchedVisible;
    if (showSearched !== searchedShown) {
      searchedShown = showSearched;
      setSourceVisibility(map, searchedSourceId(sourceId), searchedShown, SEARCHED_LAYER_SUFFIXES);
      if (!searchedShown) clearHover();
    }

    if (visible !== shown) {
      setSourceVisibility(map, sourceId, visible);
      shown = visible;
      // A layer hidden mid-hover never fires mouseleave
      if (!visible) clearHover();
    }
    if (!visible) return;

    if (fitTrends(range)) {
      map.getSource(sourceId)?.setData(source);
      clearHover(); // An open popup would show the old fit
    }

    if (painted?.year === year && painted?.mode === mode) return;
    const { fillPaint, filter } = paintFor(year, mode);
    map.setPaintProperty(`${sourceId}-fill`, 'fill-color', fillPaint['fill-color']);
    map.setPaintProperty(`${sourceId}-fill`, 'fill-opacity', fillPaint['fill-opacity']);
    map.setFilter(`${sourceId}-nodata`, filter);
    painted = { year, mode };
  };

  return {
    key,
    sourceId,
    build,
    repaint,
    /** Colour-scale max in m², fixed across years; null until built */
    get maxKelp() {
      return maxKelp;
    },
    /** The year, mode and trend range last asked for; popups read it */
    get state() {
      return state;
    },
  };
}
