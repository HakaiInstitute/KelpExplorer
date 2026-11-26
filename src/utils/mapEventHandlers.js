import { getSpeciesDisplayName } from './colorScale';
import { DATASETS } from './dataSources';
import { featureStatus, formatPValue, trendLabel, yearKey } from './featureSeries';
import { SEARCHED_LABELS } from './searchStatus';
import { statusCategory } from './statusMap';
import { TREND_PROPS } from './trendMap';

const isSingleValue = (layerType) => DATASETS[layerType]?.kind === 'single';

// Higher-priority layers keep hover and clicks where they overlap lower ones
const layerPriority = (layerType) => DATASETS[layerType]?.priority ?? 0;

/**
 * Popup heading and colours. Every popup uses the same layout; the accent colour
 * and tint are the only thing that marks which dataset it came from.
 */
const popupStyle = (layerType) => {
  const { popupTitle, popup } = DATASETS[layerType] ?? DATASETS.landsat;
  // The accents and tints are picked for a white popup; dark mode lifts the
  // accent and sinks the tint into the dark surface (see .mapboxgl-popup in App.css)
  return {
    title: popupTitle,
    accent: `light-dark(${popup.accent}, color-mix(in srgb, ${popup.accent} 45%, #ffffff))`,
    bg: `light-dark(${popup.bg}, color-mix(in srgb, ${popup.accent} 18%, #2c2c2c))`,
  };
};

const MUTED = 'light-dark(#666, #a3a3a3)';

/**
 * Generate popup HTML for kelp data. One layout for every dataset: dataset name
 * and year, the total area, then any per-species or per-feature detail rows.
 *
 * A missing `kelpValueM2` (null/undefined) means the feature was not surveyed
 * that year, which is different from a surveyed feature with no kelp (0 m²), so
 * it reads as "Insufficient data" instead of "0".
 *
 * @param {Object} config
 * @param {string} config.layerType Dataset id
 * @param {number} config.year Year being displayed
 * @param {?number} config.kelpValueM2 Total kelp area, or null when not surveyed
 * @param {string[]} [config.species] Pre-rendered species breakdown rows
 * @param {string[]} [config.extraRows] Extra detail rows (e.g. percent mapped)
 * @param {string} [config.title] Overrides the dataset name
 */
export const createKelpPopupHTML = (config) => {
  const { layerType, year, kelpValueM2, species = [], extraRows = [], title } = config;

  const style = popupStyle(layerType);
  const hasData = kelpValueM2 !== null && kelpValueM2 !== undefined;

  const value = hasData
    ? `<div style="font-size: 18px; font-weight: bold; color: ${style.accent};">
        ${Math.round(kelpValueM2).toLocaleString()} m²
      </div>`
    : `<div style="font-size: 13px; color: ${MUTED};">Insufficient data in ${year}</div>`;

  // Species rows are only meaningful once the total rounds to something
  const detailRows = [...(Math.round(kelpValueM2) > 0 ? species : []), ...extraRows];
  const detail = detailRows.length
    ? `<div style="margin-top: 6px; font-size: 12px; color: ${MUTED}; line-height: 1.5;">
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

/**
 * Popup HTML for a hexagon searched without stats. Same in every year and mode,
 * since the status is the hexagon's, not the year's.
 *
 * @param {Object} config
 * @param {string} config.layerType Dataset id
 * @param {string} config.status The hexagon's `status` (searchStatus.js)
 */
export const createSearchedPopupHTML = ({ layerType, status }) => {
  const style = popupStyle(layerType);
  return `
    <div style="padding: 8px 10px; background: ${style.bg}; border-left: 3px solid ${style.accent};">
      <h4 style="margin: 0 0 6px 0; font-size: 13px; font-weight: 600; color: ${style.accent};">
        ${style.title} · Searched
      </h4>
      <div style="font-size: 13px; color: ${MUTED};">${SEARCHED_LABELS[status] ?? ''}</div>
    </div>
  `;
};

const formatSigned = (value, digits = 1) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toLocaleString(undefined, {
    maximumFractionDigits: digits,
  })}`;

/**
 * Popup HTML for a feature in trend map mode, from the TREND_PROPS written by
 * `annotateTrends`.
 *
 * @param {Object} config
 * @param {string} config.layerType Dataset id
 * @param {Object} config.properties Feature properties
 * @param {string} config.period Years the trend spans, e.g. "1984–2025"
 */
export const createTrendPopupHTML = ({ layerType, properties, period }) => {
  const style = popupStyle(layerType);
  const status = properties[TREND_PROPS.status];
  const pValue = properties[TREND_PROPS.pValue];

  let body;
  if (status === 'increasing' || status === 'decreasing') {
    const color = status === 'increasing' ? 'var(--trend-up)' : 'var(--trend-down)';
    body = `<div style="font-size: 18px; font-weight: bold; color: ${color};">
        ${formatSigned(properties[TREND_PROPS.change], 0)} %
      </div>
      <div style="margin-top: 6px; font-size: 12px; color: ${MUTED}; line-height: 1.5;">
        ${formatSigned(properties[TREND_PROPS.pct])} %/yr · ${formatSigned(properties[TREND_PROPS.slope], 0)} m²/yr<br/>${formatPValue(pValue)}
      </div>`;
  } else {
    const detail = status === 'ns' ? ` (${formatPValue(pValue)})` : '';
    body = `<div style="font-size: 13px; color: ${MUTED};">${trendLabel({ status })}${detail}</div>`;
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

const STATUS_BASELINE_TEXT = {
  ephemeral: 'Ephemeral kelp: canopy in fewer than half the reference years',
  insufficient: 'Too few reference years for a baseline',
};

const formatM2 = (value) => `${Math.round(value).toLocaleString()} m²`;

/** 1st, 2nd, 3rd, 11th, 42nd… of a rounded percentile */
export const formatOrdinal = (value) => {
  const n = Math.round(value);
  const suffix =
    n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
  return `${n}${suffix}`;
};

/** Text colour for a status score: the trend colours either side of meeting */
export const statusTextColor = (score) =>
  score > 0 ? 'var(--trend-up)' : score < 0 ? 'var(--trend-down)' : 'var(--ink-1)';

/**
 * Popup HTML for a feature in status map mode: the year's status category and
 * percentile among its reference years, from the STATUS_PROPS written by
 * `annotateStatusBaselines`.
 *
 * @param {Object} config
 * @param {string} config.layerType Dataset id
 * @param {Object} config.properties Feature properties
 * @param {number} config.year Year being displayed
 * @param {Object} config.coverage The dataset's coverage
 * @param {string} config.period Reference years, e.g. "1984–2013"
 */
export const createStatusPopupHTML = ({ layerType, properties, year, coverage, period }) => {
  const style = popupStyle(layerType);
  const { value, baseline, status } = featureStatus(properties, coverage, year);

  let body;
  if (status) {
    body = `<div style="font-size: 18px; font-weight: bold; color: ${statusTextColor(status.score)};">
        ${statusCategory(status.score).label}
      </div>
      <div style="margin-top: 6px; font-size: 12px; color: ${MUTED}; line-height: 1.5;">
        ${formatOrdinal(status.percentile)} percentile · ${Math.round(status.percent).toLocaleString()}% of median<br/>
        ${year}: ${formatM2(value)}<br/>${period} median: ${formatM2(baseline.median)}
      </div>`;
  } else {
    const reason =
      baseline.baseline === 'kelp'
        ? `Insufficient data in ${year}`
        : (STATUS_BASELINE_TEXT[baseline.baseline] ?? STATUS_BASELINE_TEXT.insufficient);
    body = `<div style="font-size: 13px; color: ${MUTED};">${reason}</div>`;
  }

  return `
    <div style="padding: 8px 10px; background: ${style.bg}; border-left: 3px solid ${style.accent};">
      <h4 style="margin: 0 0 6px 0; font-size: 13px; font-weight: 600; color: ${style.accent};">
        ${style.title} · ${year} vs ${period}
      </h4>
      ${body}
    </div>
  `;
};

/**
 * Calculate kelp data for popup display.
 *
 * @param {string} layerType Dataset id
 * @param {Object} properties Feature properties
 * @param {number} currentYear Year being displayed
 * @param {string[]} [species] Species columns to sum; ignored by single-value
 *   layers, and derived from the data rather than hardcoded
 */
export const calculateKelpData = (layerType, properties, currentYear, species = []) => {
  if (isSingleValue(layerType)) {
    const kelpCount = properties[yearKey(currentYear)];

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
    const key = yearKey(currentYear, speciesName);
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
  const currentPriority = layerPriority(currentLayerType);

  for (const config of layerConfigs) {
    if (layerPriority(config.layerType) <= currentPriority) continue;

    // A source whose data failed to load has no layers, and getLayoutProperty
    // throws for unknown layer ids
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
    hoverDisabledRef, // Ref to suppress hover only (touch, where a tap selects instead)
    flyToOnSelect = true, // Recentre on the clicked feature; off for large polygons
    selectOffset = () => [0, -50], // flyTo offset (px) that keeps the feature clear of the detail panel
    modePopup, // Optional (properties, year) => the map mode's popup HTML, or null for the kelp popup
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
    if (areInteractionsDisabled() || hoverDisabledRef?.current) {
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

        const modeHTML = modePopup?.(properties, currentYear);
        if (modeHTML) {
          popup.setLngLat(e.lngLat).setHTML(modeHTML).addTo(map);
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
          offset: selectOffset(),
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

/**
 * Tap recognition from Mapbox touch events. The browser's synthetic click is lost
 * once a finger drifts past Mapbox's 3px pan threshold, so touch selects from these.
 */
/**
 * flyTo offset that centres a selected feature in the map left visible on a phone:
 * between the header, top bar and legend (`topCover`) and the opened detail sheet
 * (`bottomCover`, estimated before it renders; it covers the TimeSlider).
 */
export const mobileSelectOffset = (viewportHeight, { topCover = 94, bottomCover = 400 } = {}) => {
  const bottom = Math.min(bottomCover, viewportHeight * 0.65);
  return [0, Math.round((topCover - bottom) / 2)];
};

export const createTapDetector = ({ tolerance = 10, maxDuration = 500, now = Date.now } = {}) => {
  let start = null;
  return {
    start(e) {
      start = e.points?.length === 1 ? { x: e.point.x, y: e.point.y, time: now() } : null;
    },
    /** True when this touchend completes a tap */
    end(e) {
      const s = start;
      start = null;
      if (!s || e.points?.length > 1) return false;
      return (
        Math.hypot(e.point.x - s.x, e.point.y - s.y) < tolerance && now() - s.time < maxDuration
      );
    },
  };
};
