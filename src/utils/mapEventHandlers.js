import mapboxgl from "mapbox-gl";

/**
 * Layer priority for interaction handling
 * Higher priority layers prevent lower priority layers from receiving events
 */
const LAYER_PRIORITY = {
  drone: 3,
  aco: 2,
  satellite: 1,
};

/**
 * Generate popup HTML for kelp data
 */
export const createKelpPopupHTML = (config) => {
  const { layerType, properties, currentYear, totalKelp, species } = config;

  const layerStyles = {
    satellite: { bg: "#fff", color: "#08519c", title: "Kelp Coverage" },
    drone: { bg: "#fff5f0", color: "#ff6b35", title: "Drone Survey" },
    aco: { bg: "#f4ebf4", color: "#8b4789", title: "Airplane Survey" },
  };

  const style = layerStyles[layerType] || layerStyles.satellite;

  if (layerType === "satellite") {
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
  const speciesBreakdown =
    species.length > 0
      ? `<div style="font-size: 12px; color: #666;">${species.join("<br>")}</div>`
      : "";

  return `
    <div style="padding: 10px; background: ${style.bg};">
      <h4 style="margin: 0 0 8px 0; color: ${style.color};">${style.title} ${currentYear}</h4>
      ${
        totalKelp > 0
          ? `
        <div style="font-size: 18px; font-weight: bold; color: ${style.color}; margin-bottom: 4px;">
          ${areaM2} m² total
        </div>
        ${speciesBreakdown}
      `
          : `<div style="font-size: 14px; color: #666;">No kelp data for ${currentYear}</div>`
      }
    </div>
  `;
};

/**
 * Calculate kelp data for popup display
 */
export const calculateKelpData = (layerType, properties, currentYear) => {
  if (layerType === "satellite") {
    const yearKey = `nKelp_Sum_${currentYear}`;
    const kelpCount = properties[yearKey] || 0;
    const areaM2 = kelpCount * 900; // Convert pixels to m²
    return { totalKelp: areaM2, species: [] };
  }

  // For drone and ACO layers
  let totalKelp = 0;
  const species = [];
  const keys =
    layerType === "drone"
      ? ["Macro", "Nereo", "Mixed"]
      : ["Macro", "Nereo"];

  keys.forEach((speciesName) => {
    const key = `nKelp_Sum_${currentYear}_${speciesName}`;
    if (properties[key] && properties[key] > 0) {
      totalKelp += properties[key];
      species.push(
        `${speciesName}: ${Math.round(properties[key]).toLocaleString()} m²`
      );
    }
  });

  return { totalKelp, species };
};

/**
 * Check if a higher priority layer is blocking this layer
 */
const isBlockedByHigherPriorityLayer = (
  map,
  point,
  currentLayerType,
  layerConfigs
) => {
  const currentPriority = LAYER_PRIORITY[currentLayerType];

  for (const config of layerConfigs) {
    if (LAYER_PRIORITY[config.layerType] <= currentPriority) continue;

    const isVisible =
      map.getLayoutProperty(`${config.sourceId}-fill`, "visibility") ===
      "visible";

    if (isVisible) {
      const features = map.queryRenderedFeatures(point, {
        layers: [`${config.sourceId}-fill`],
      });
      if (features.length > 0) {
        return true; // Blocked by higher priority layer
      }
    }
  }

  return false;
};

/**
 * Create event handlers for a map layer
 */
export const createLayerEventHandlers = (config) => {
  const {
    map,
    layerType,
    sourceId,
    selectedYearRef,
    popup,
    otherPopups = [],
    hoverState,
    selectionState,
    callbacks,
    layerConfigs = [],
  } = config;

  // Track internal state
  let currentHoverId = hoverState.current;
  let currentSelectionId = selectionState.current;

  // Mouse move handler (hover)
  const handleMouseMove = (e) => {
    // Check if blocked by higher priority layer
    if (isBlockedByHigherPriorityLayer(map, e.point, layerType, layerConfigs)) {
      return { hoverId: currentHoverId };
    }

    map.getCanvas().style.cursor = "pointer";

    // Hide other popups
    otherPopups.forEach((p) => p.remove());

    // Clear hover states of other layers
    if (hoverState.clearOthers) {
      hoverState.clearOthers();
    }

    if (e.features.length > 0) {
      // Clear previous hover
      if (currentHoverId !== null) {
        if (layerType === "drone") {
          // Drone uses filter-based hover
          map.setFilter(`${sourceId}-hover`, [
            "==",
            ["get", "_featureId"],
            -1,
          ]);
        } else {
          map.setFeatureState(
            { source: sourceId, id: currentHoverId },
            { hover: false }
          );
        }
      }

      // Set new hover
      const feature = e.features[0];
      const featureId = feature.properties._featureId || feature.id;

      if (layerType === "drone") {
        // Show hover layer for drone
        if (map.getLayoutProperty(`${sourceId}-hover`, "visibility") === "none") {
          map.setLayoutProperty(`${sourceId}-hover`, "visibility", "visible");
        }
        map.setFilter(`${sourceId}-hover`, [
          "==",
          ["get", "_featureId"],
          featureId,
        ]);
      } else {
        currentHoverId = featureId;
        if (featureId !== null && featureId !== undefined) {
          map.setFeatureState(
            { source: sourceId, id: featureId },
            { hover: true }
          );
        }
      }

      // Show popup
      const properties = feature.properties;
      const currentYear = selectedYearRef.current;
      const { totalKelp, species } = calculateKelpData(
        layerType,
        properties,
        currentYear
      );

      const html = createKelpPopupHTML({
        layerType,
        properties,
        currentYear,
        totalKelp,
        species,
      });

      popup.setLngLat(e.lngLat).setHTML(html).addTo(map);
    }

    return { hoverId: currentHoverId };
  };

  // Mouse leave handler
  const handleMouseLeave = () => {
    map.getCanvas().style.cursor = "";

    if (currentHoverId !== null) {
      if (layerType === "drone") {
        map.setFilter(`${sourceId}-hover`, ["==", ["get", "_featureId"], -1]);
        if (map.getLayoutProperty(`${sourceId}-hover`, "visibility") === "visible") {
          map.setLayoutProperty(`${sourceId}-hover`, "visibility", "none");
        }
      } else {
        map.setFeatureState(
          { source: sourceId, id: currentHoverId },
          { hover: false }
        );
      }
      currentHoverId = null;
    }
    popup.remove();

    return { hoverId: currentHoverId };
  };

  // Click handler
  const handleClick = (e) => {
    // Check if blocked by higher priority layer
    if (isBlockedByHigherPriorityLayer(map, e.point, layerType, layerConfigs)) {
      return { selectionId: currentSelectionId };
    }

    if (e.features.length > 0) {
      const feature = e.features[0];
      const featureId = feature.properties._featureId || feature.id;

      // Clear previous selection
      if (currentSelectionId !== null) {
        map.setFeatureState(
          { source: sourceId, id: currentSelectionId },
          { selected: false }
        );
      }

      // Clear other layer selections
      if (selectionState.clearOthers) {
        selectionState.clearOthers();
      }

      // Set new selection
      currentSelectionId = featureId;
      map.setFeatureState(
        { source: sourceId, id: featureId },
        { selected: true }
      );

      // Calculate polygon center
      const coordinates = feature.geometry.coordinates[0];
      let sumLng = 0,
        sumLat = 0;
      coordinates.forEach((coord) => {
        sumLng += coord[0];
        sumLat += coord[1];
      });
      const centerLng = sumLng / coordinates.length;
      const centerLat = sumLat / coordinates.length;

      // Fly to center with sidebar offset
      map.flyTo({
        center: [centerLng, centerLat],
        duration: 1500,
        essential: true,
        offset: [150, 0],
      });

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
