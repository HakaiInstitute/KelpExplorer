import { getSpeciesDisplayName } from './colorScale';
import { TREND_PROPS } from './trendMap';

/**
 * Layer priority for interaction handling
 * Higher priority layers prevent lower priority layers from receiving events.
 * The coastal sources share a priority because only one of them is ever visible,
 * so they never need to block each other.
 */
const LAYER_PRIORITY = {
  drone: 3,
  aco: 2,
  landsat: 1,
  sentinel: 1,
  planet: 1,
};

/**
 * Layer types whose features carry one kelp total per year (`nKelp_Sum_YYYY`)
 * rather than splitting the year across species columns.
 */
const SINGLE_VALUE_LAYER_TYPES = new Set(['landsat', 'sentinel', 'planet']);

/**
 * Per-dataset popup styling. Every popup uses the same layout; the accent colour
 * and tint are the only thing that marks which dataset it came from.
 */
const POPUP_STYLES = {
  landsat: { title: 'Landsat', accent: '#08519c', bg: '#eef4fb' },
  sentinel: { title: 'Sentinel-2', accent: '#0e7490', bg: '#edf7fa' },
  planet: { title: 'Planet', accent: '#047857', bg: '#edf8f3' },
  aco: { title: 'Aircraft Survey', accent: '#8b4789', bg: '#f4ebf4' },
  drone: { title: 'Drone Survey', accent: '#ff6b35', bg: '#fff5f0' },
};

/**
 * Generate popup HTML for kelp data. One layout for every dataset: dataset name
 * and year, the total area, then any per-species or per-feature detail rows.
 *
 * A missing `kelpValueM2` (null/undefined) means the feature was not surveyed
 * that year, which is different from a surveyed feature with no kelp (0 m²), so
 * it reads as "Insufficient data" instead of "0".
 *
 * @param {Object} config
 * @param {string} config.layerType Key in POPUP_STYLES
 * @param {number} config.year Year being displayed
 * @param {?number} config.kelpValueM2 Total kelp area, or null when not surveyed
 * @param {string[]} [config.species] Pre-rendered species breakdown rows
 * @param {string[]} [config.extraRows] Extra detail rows (e.g. percent mapped)
 * @param {string} [config.title] Overrides the dataset name
 */
export const createKelpPopupHTML = (config) => {
  const { layerType, year, kelpValueM2, species = [], extraRows = [], title } = config;

  const style = POPUP_STYLES[layerType] || POPUP_STYLES.landsat;
  const hasData = kelpValueM2 !== null && kelpValueM2 !== undefined;

  const value = hasData
    ? `<div style="font-size: 18px; font-weight: bold; color: ${style.accent};">
        ${Math.round(kelpValueM2).toLocaleString()} m²
      </div>`
    : `<div style="font-size: 13px; color: #666;">Insufficient data in ${year}</div>`;

  // Species rows are only meaningful once the total rounds to something
  const detailRows = [...(Math.round(kelpValueM2) > 0 ? species : []), ...extraRows];
  const detail = detailRows.length
    ? `<div style="margin-top: 6px; font-size: 12px; color: #666; line-height: 1.5;">
        ${detailRows.join('<br/>')}
      </div>`
    : '';

  return `
    <div style="padding: 8px 10px; background: ${style.bg}; border-left: 3px solid ${style.accent};">
      <h4 style="margin: 0 0 6px 0; font-size: 13px; font-weight: 600; color: ${style.accent};">
        ${title || style.title} · ${year}
      </h4>
      ${value}
      ${detail}
    </div>
  `;
};

const TREND_STATUS_TEXT = {
  ns: 'No significant trend',
  insufficient: 'Insufficient data for a trend',
};

const formatSigned = (value, digits = 1) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toLocaleString(undefined, {
    maximumFractionDigits: digits,
  })}`;

const formatPValue = (p) => (p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(3)}`);

/**
 * Popup HTML for a feature in trend map mode, from the TREND_PROPS written by
 * `annotateTrends`.
 *
 * @param {Object} config
 * @param {string} config.layerType Key in POPUP_STYLES
 * @param {Object} config.properties Feature properties
 * @param {string} config.period Years the trend spans, e.g. "1984–2025"
 */
export const createTrendPopupHTML = ({ layerType, properties, period }) => {
  const style = POPUP_STYLES[layerType] || POPUP_STYLES.landsat;
  const status = properties[TREND_PROPS.status];
  const pValue = properties[TREND_PROPS.pValue];

  let body;
  if (status === 'increasing' || status === 'decreasing') {
    const color = status === 'increasing' ? '#3b82f6' : '#ef4444';
    body = `<div style="font-size: 18px; font-weight: bold; color: ${color};">
        ${formatSigned(properties[TREND_PROPS.pct])} %/yr
      </div>
      <div style="margin-top: 6px; font-size: 12px; color: #666; line-height: 1.5;">
        ${formatSigned(properties[TREND_PROPS.slope], 0)} m²/yr<br/>${formatPValue(pValue)}
      </div>`;
  } else {
    const detail = status === 'ns' ? ` (${formatPValue(pValue)})` : '';
    body = `<div style="font-size: 13px; color: #666;">${TREND_STATUS_TEXT[status] ?? TREND_STATUS_TEXT.insufficient}${detail}</div>`;
  }

  return `
    <div style="padding: 8px 10px; background: ${style.bg}; border-left: 3px solid ${style.accent};">
      <h4 style="margin: 0 0 6px 0; font-size: 13px; font-weight: 600; color: ${style.accent};">
        ${style.title} · Trend ${period}
      </h4>
      ${body}
    </div>
  `;
};

/**
 * Calculate kelp data for popup display.
 *
 * @param {string} layerType Key in POPUP_STYLES
 * @param {Object} properties Feature properties
 * @param {number} currentYear Year being displayed
 * @param {string[]} [species] Species columns to sum; ignored by single-value
 *   layers, and derived from the data rather than hardcoded
 */
export const calculateKelpData = (layerType, properties, currentYear, species = []) => {
  if (SINGLE_VALUE_LAYER_TYPES.has(layerType)) {
    const yearKey = `nKelp_Sum_${currentYear}`;
    const kelpCount = properties[yearKey];

    // Check if data exists (not null/undefined)
    if (kelpCount === null || kelpCount === undefined) {
      return { totalKelp: 0, species: [], hasData: false };
    }

    return { totalKelp: kelpCount, species: [], hasData: true };
  }

  // For drone and ACO layers
  let totalKelp = 0;
  const speciesRows = [];
  let hasData = false;

  species.forEach((speciesName) => {
    const key = `nKelp_Sum_${currentYear}_${speciesName}`;
    if (properties[key] !== null && properties[key] !== undefined) {
      hasData = true;
      totalKelp += properties[key];
      if (properties[key] > 0) {
        speciesRows.push(
          `<i>${getSpeciesDisplayName(speciesName)}</i>: ${Math.round(properties[key]).toLocaleString()} m²`
        );
      }
    }
  });

  return { totalKelp, species: speciesRows, hasData };
};

/**
 * Check if a higher priority layer is blocking this layer
 */
const isBlockedByHigherPriorityLayer = (map, point, currentLayerType, layerConfigs) => {
  const currentPriority = LAYER_PRIORITY[currentLayerType] ?? 0;

  for (const config of layerConfigs) {
    if ((LAYER_PRIORITY[config.layerType] ?? 0) <= currentPriority) continue;

    // A source whose data failed to load (or was excluded from the build) has no
    // layers, and getLayoutProperty throws for unknown layer ids
    const fillId = `${config.sourceId}-fill`;
    if (!map.getLayer(fillId)) continue;

    const isVisible = map.getLayoutProperty(fillId, 'visibility') === 'visible';

    if (isVisible) {
      const features = map.queryRenderedFeatures(point, { layers: [fillId] });
      if (features.length > 0) {
        return true; // Blocked by higher priority layer
      }
    }
  }

  return false;
};

/**
 * Create event handlers for a map layer.
 *
 * Every interactive kelp layer goes through here so they all share the same
 * guards: higher-priority layers win, hover/selection of other layers is cleared,
 * popups are suppressed while the time slider plays, and hover/clicks are ignored
 * while an AOI is being drawn.
 */
export const createLayerEventHandlers = (config) => {
  const {
    map,
    layerType,
    sourceId,
    species = [], // Species columns of a species source, derived from its data
    selectedYearRef,
    popup,
    popupTitle, // Optional string or (properties) => string; defaults to the dataset name
    popupExtraRows, // Optional (properties) => string[] of extra popup detail rows
    hoverState,
    selectionState,
    callbacks,
    layerConfigs = [],
    isTimeSliderPlayingRef, // Add ref to check if time slider is playing
    interactionsDisabledRef, // Ref to suppress hover/click (e.g. while drawing an AOI)
    flyToOnSelect = true, // Recentre on the clicked feature; off for large polygons
    mapModeRef, // Ref to 'annual' | 'trend'; trend mode swaps in the trend popup
    trendPeriod, // Years the trend spans, shown in the trend popup
  } = config;

  const areInteractionsDisabled = () =>
    Boolean(interactionsDisabledRef && interactionsDisabledRef.current);

  // Track internal state
  let currentHoverId = hoverState.current;
  let currentSelectionId = selectionState.current;

  // Mouse leave handler
  const handleMouseLeave = () => {
    map.getCanvas().style.cursor = '';

    if (currentHoverId !== null) {
      map.setFeatureState({ source: sourceId, id: currentHoverId }, { hover: false });
    }
    currentHoverId = null;
    popup.remove();

    return { hoverId: currentHoverId };
  };

  // Mouse move handler (hover)
  const handleMouseMove = (e) => {
    // Interactions are disabled (e.g. an AOI is being drawn) — drop any
    // highlight, popup and cursor left over from before they were disabled
    if (areInteractionsDisabled()) {
      return handleMouseLeave();
    }

    // Check if blocked by higher priority layer
    if (isBlockedByHigherPriorityLayer(map, e.point, layerType, layerConfigs)) {
      return { hoverId: currentHoverId };
    }

    // Clear the highlights and popups of other layers first — their teardown
    // resets the cursor, which would undo the pointer set below
    if (hoverState.clearOthers) {
      hoverState.clearOthers();
    }

    map.getCanvas().style.cursor = 'pointer';

    if (e.features.length > 0) {
      // Clear previous hover
      if (currentHoverId !== null) {
        map.setFeatureState({ source: sourceId, id: currentHoverId }, { hover: false });
      }

      // Set new hover - all layers now use the same hover mechanism
      const feature = e.features[0];
      const featureId = feature.properties._featureId ?? feature.id;

      currentHoverId = featureId;
      if (featureId !== null && featureId !== undefined) {
        map.setFeatureState({ source: sourceId, id: featureId }, { hover: true });
      }

      // Show popup only if time slider is not playing
      if (!isTimeSliderPlayingRef || !isTimeSliderPlayingRef.current) {
        const properties = feature.properties;
        const currentYear = selectedYearRef.current;

        if (mapModeRef?.current === 'trend' && properties[TREND_PROPS.status]) {
          popup
            .setLngLat(e.lngLat)
            .setHTML(createTrendPopupHTML({ layerType, properties, period: trendPeriod }))
            .addTo(map);
          return { hoverId: currentHoverId };
        }

        const {
          totalKelp,
          species: speciesRows,
          hasData,
        } = calculateKelpData(layerType, properties, currentYear, species);

        const html = createKelpPopupHTML({
          layerType,
          year: currentYear,
          kelpValueM2: hasData ? totalKelp : null,
          species: speciesRows,
          title: typeof popupTitle === 'function' ? popupTitle(properties) : popupTitle,
          extraRows: popupExtraRows ? popupExtraRows(properties) : [],
        });

        popup.setLngLat(e.lngLat).setHTML(html).addTo(map);
      }
    }

    return { hoverId: currentHoverId };
  };

  // Click handler
  const handleClick = (e) => {
    // Ignore clicks while individual feature interactions are disabled
    if (areInteractionsDisabled()) {
      return { selectionId: currentSelectionId };
    }

    // Check if blocked by higher priority layer
    if (isBlockedByHigherPriorityLayer(map, e.point, layerType, layerConfigs)) {
      return { selectionId: currentSelectionId };
    }

    if (e.features.length > 0) {
      const feature = e.features[0];
      const featureId = feature.properties._featureId ?? feature.id;

      // Clear previous selection
      if (currentSelectionId !== null) {
        map.setFeatureState({ source: sourceId, id: currentSelectionId }, { selected: false });
      }

      // Clear other layer selections
      if (selectionState.clearOthers) {
        selectionState.clearOthers();
      }

      // Set new selection
      currentSelectionId = featureId;
      map.setFeatureState({ source: sourceId, id: featureId }, { selected: true });

      // Fly to the polygon centre with a slight upward offset for the bottom chart.
      // Skipped for MultiPolygons, whose coordinates nest one level deeper.
      if (flyToOnSelect && feature.geometry?.type === 'Polygon') {
        const coordinates = feature.geometry.coordinates[0];
        let sumLng = 0,
          sumLat = 0;
        coordinates.forEach((coord) => {
          sumLng += coord[0];
          sumLat += coord[1];
        });

        map.flyTo({
          center: [sumLng / coordinates.length, sumLat / coordinates.length],
          duration: 1500,
          essential: true,
          offset: [0, -50],
        });
      }

      // Call appropriate callback
      if (callbacks.onSelect) {
        callbacks.onSelect(feature);
      }
    }

    return { selectionId: currentSelectionId };
  };

  return {
    handleMouseMove,
    handleMouseLeave,
    handleClick,
  };
};
