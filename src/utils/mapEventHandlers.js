import { getPixelToM2, getSpeciesDisplayName } from './colorScale';

/**
 * Layer priority for interaction handling
 * Higher priority layers prevent lower priority layers from receiving events.
 * The coastal sources share a priority because only one of them is ever visible,
 * so they never need to block each other.
 */
const LAYER_PRIORITY = {
  drone: 3,
  aco: 2,
  satellite: 1,
  sentinel: 1,
  planet: 1,
  regions: 1,
};

/**
 * Layer types whose features carry one kelp total per year (`nKelp_Sum_YYYY`)
 * rather than splitting the year across species columns.
 */
const SINGLE_VALUE_LAYER_TYPES = new Set(['satellite', 'sentinel', 'planet', 'regions']);

/**
 * Generate popup HTML for kelp data
 */
export const createKelpPopupHTML = (config) => {
  const { layerType, currentYear, totalKelp, species, hasData } = config;

  const layerStyles = {
    satellite: { bg: '#fff', color: '#08519c', title: 'Kelp Coverage' },
    drone: { bg: '#fff5f0', color: '#ff6b35', title: 'Drone Survey' },
    aco: { bg: '#f4ebf4', color: '#8b4789', title: 'Airplane Survey' },
  };

  const style = layerStyles[layerType] || layerStyles.satellite;

  // If no data exists for this year, show "Insufficient data" message
  if (!hasData) {
    return `
      <div style="padding: 10px; background: ${style.bg};">
        <h4 style="margin: 0 0 8px 0; color: ${style.color};">${style.title} ${currentYear}</h4>
        <div style="font-size: 14px; color: #666;">Insufficient data in ${currentYear}</div>
      </div>
    `;
  }

  if (layerType === 'satellite') {
    const areaM2 = Math.round(totalKelp).toLocaleString();
    return `
      <div style="padding: 10px; background: ${style.bg};">
        <h4 style="margin: 0 0 8px 0; color: ${style.color};">${style.title} ${currentYear}</h4>
        <div style="font-size: 18px; font-weight: bold; color: ${style.color}; margin-bottom: 4px;">
          ${areaM2} m²
        </div>
      </div>
    `;
  }

  // For drone and ACO layers with species breakdown
  const areaM2 = Math.round(totalKelp).toLocaleString();
  // Only show species breakdown if total is > 0 when rounded
  const showSpeciesBreakdown = Math.round(totalKelp) > 0 && species.length > 0;
  const speciesBreakdown = showSpeciesBreakdown
    ? `<div style="font-size: 12px; color: #666;">${species.join('<br>')}</div>`
    : '';

  return `
    <div style="padding: 10px; background: ${style.bg};">
      <h4 style="margin: 0 0 8px 0; color: ${style.color};">${style.title} ${currentYear}</h4>
      <div style="font-size: 18px; font-weight: bold; color: ${style.color}; margin-bottom: 4px;">
        ${areaM2} m² total
      </div>
      ${speciesBreakdown}
    </div>
  `;
};

/**
 * Generate popup HTML for the simple single-value popups used by the
 * Sentinel, Planet and DFO region layers.
 *
 * A missing value (null/undefined) means the area was not surveyed that year,
 * which is different from a surveyed area with no kelp (0 m²), so it is shown
 * as "Insufficient data" instead of "0".
 */
export const createSimpleKelpPopupHTML = (config) => {
  const { title, year, kelpValueM2, extraRows = [] } = config;

  const hasData = kelpValueM2 !== null && kelpValueM2 !== undefined;
  const valueRow = hasData
    ? `<strong>Kelp (m²):</strong> ${Math.round(kelpValueM2).toLocaleString()}`
    : `<span style="color: #666;">Insufficient data in ${year}</span>`;

  const rows = [
    `<strong>${title}</strong>`,
    `<strong>Year:</strong> ${year}`,
    valueRow,
    ...extraRows,
  ];

  return `
    <div style="font-family: Arial, sans-serif; padding: 4px;">
      ${rows.join('<br/>')}
    </div>
  `;
};

/**
 * Calculate kelp data for popup display
 */
export const calculateKelpData = (layerType, properties, currentYear) => {
  if (SINGLE_VALUE_LAYER_TYPES.has(layerType)) {
    const yearKey = `nKelp_Sum_${currentYear}`;
    const kelpCount = properties[yearKey];

    // Check if data exists (not null/undefined)
    if (kelpCount === null || kelpCount === undefined) {
      return { totalKelp: 0, species: [], hasData: false };
    }

    const areaM2 = kelpCount * getPixelToM2(layerType); // Convert pixels to m²
    return { totalKelp: areaM2, species: [], hasData: true };
  }

  // For drone and ACO layers
  let totalKelp = 0;
  const species = [];
  let hasData = false;
  const keys = layerType === 'drone' ? ['Macro', 'Nereo', 'Mixed'] : ['Macro', 'Nereo'];

  keys.forEach((speciesName) => {
    const key = `nKelp_Sum_${currentYear}_${speciesName}`;
    if (properties[key] !== null && properties[key] !== undefined) {
      hasData = true;
      totalKelp += properties[key];
      if (properties[key] > 0) {
        species.push(
          `<i>${getSpeciesDisplayName(speciesName)}</i>: ${Math.round(properties[key]).toLocaleString()} m²`
        );
      }
    }
  });

  return { totalKelp, species, hasData };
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
    selectedYearRef,
    popup,
    popupBuilder, // Optional ({ properties, year }) => html; defaults to the styled kelp popup
    hoverState,
    selectionState,
    callbacks,
    layerConfigs = [],
    isTimeSliderPlayingRef, // Add ref to check if time slider is playing
    interactionsDisabledRef, // Ref to suppress hover/click (e.g. while drawing an AOI)
    flyToOnSelect = true, // Recentre on the clicked feature; off for large polygons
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

        const html = popupBuilder
          ? popupBuilder({ properties, year: currentYear })
          : createKelpPopupHTML({
              layerType,
              properties,
              currentYear,
              ...calculateKelpData(layerType, properties, currentYear),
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
