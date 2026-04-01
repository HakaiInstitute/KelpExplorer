import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import MapboxDraw from "@mapbox/mapbox-gl-draw";
import * as d3 from "d3";
import "mapbox-gl/dist/mapbox-gl.css";
import "@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css";
import { createColorSteps, getPixelToM2 } from "../utils/colorScale";
import { useKelpData } from "../hooks/useKelpData";
import { createLayerEventHandlers } from "../utils/mapEventHandlers";
import bbox from "@turf/bbox";

// Set your Mapbox access token
mapboxgl.accessToken =
  "pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg";

// Validate token
if (!mapboxgl.accessToken || mapboxgl.accessToken === "") {
  console.error("Mapbox access token is not set!");
}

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
  onLayerVisibilityChange,
  onAggregationChange,
  onExtentVisibilityChange,
  setDroneMaxKelp, // Add this prop
  setACOMaxKelp, // Add this prop
  setRegionMaxKelp, // Add this prop
  setSentinelMaxKelp, // Add this prop
  setPlanetMaxKelp, // Add this prop
  setCurrentZoom, // Add this prop
  setSelectedAggregation, // Add this prop
  isTimeSliderPlaying = false, // Add this prop to control tooltip visibility
  aoiGeojson = null, // Uploaded AOI polygon GeoJSON
  onRawDataLoaded, // Callback to pass raw GeoJSON data to parent
  drawMode = null, // null | 'draw' | 'edit'
  setDrawMode, // Callback to change draw mode
  drawRef, // Ref to store MapboxDraw instance
  onDrawComplete, // Callback when polygon drawing finishes
  onDrawUpdate, // Callback when polygon is edited
  onDrawDelete, // Callback when polygon is deleted
}) => {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const initializingRef = useRef(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);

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

  // Layer visibility state
  const [layerVisibility, setLayerVisibility] = useState({
    satellite: true,
    drone: false,
    aco: false,
    sentinel: false,
    planet: false,
  });

  // Aggregation state
  const [aggregationType, setAggregationType] = useState("hexagons");

  // Extent visibility state (tracks if checkbox is checked)
  const [extentVisible, setExtentVisible] = useState(false);

  // Track previous layer visibility to detect when switching to drone
  const prevLayerVisibilityRef = useRef(layerVisibility);

  // Store selectedYear in a ref so it's accessible in event handlers
  const selectedYearRef = useRef(selectedYear);

  // Store isTimeSliderPlaying in a ref so it's accessible in event handlers
  const isTimeSliderPlayingRef = useRef(isTimeSliderPlaying);

  // Update the ref when selectedYear changes
  useEffect(() => {
    selectedYearRef.current = selectedYear;
  }, [selectedYear]);

  // Update the ref when isTimeSliderPlaying changes
  useEffect(() => {
    isTimeSliderPlayingRef.current = isTimeSliderPlaying;
  }, [isTimeSliderPlaying]);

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
    if (kelpData && droneData && acoData && onRawDataLoaded) {
      onRawDataLoaded({ kelpData, sentinelData, planetData, droneData, acoData });
    }
  }, [kelpData, sentinelData, planetData, droneData, acoData, onRawDataLoaded]);

  // Handle data loading errors
  useEffect(() => {
    if (dataError) {
      setMapError(`Failed to load kelp data: ${dataError}`);
    }
  }, [dataError, setMapError]);

  // Clear map selections when sidebar is closed
  useEffect(() => {
    if (!showSidebar && map.current) {
      // Clear parent state
      setSelectedHexagon(null);
      setSelectedDronePolygon(null);
      setSelectedACOPolygon(null);

      // For feature state clearing, we need to query rendered features and clear their selection states
      // This is more reliable than trying to iterate through source data
      try {
        const canvas = map.current.getCanvas();
        const bbox = [
          [0, 0],
          [canvas.width, canvas.height],
        ];

        // Query all rendered features in the viewport for each layer
        const layerSources = [
          { layer: "kelp-hexagons-fill", source: "kelp-hexagons" },
          { layer: "sentinel-hexagons-fill", source: "sentinel-hexagons" },
          { layer: "planet-hexagons-fill", source: "planet-hexagons" },
          { layer: "aco-hexagons-fill", source: "aco-hexagons" },
          { layer: "drone-hexagons-fill", source: "drone-hexagons" },
        ].filter(({ layer }) => map.current.getLayer(layer));

        layerSources.forEach(({ layer, source }) => {
          try {
            const features = map.current.queryRenderedFeatures(bbox, {
              layers: [layer],
            });
            features.forEach((feature) => {
              const featureId = feature.id || feature.properties?._featureId;
              if (featureId !== null && featureId !== undefined) {
                try {
                  map.current.setFeatureState(
                    { source: source, id: featureId },
                    { selected: false },
                  );
                } catch (stateErr) {
                  // Ignore state setting errors
                }
              }
            });
          } catch (queryErr) {
            // Ignore query errors for layers that might not exist yet
          }
        });
      } catch (canvasErr) {
        // Ignore canvas access errors
      }
    }
  }, [
    showSidebar,
    setSelectedHexagon,
    setSelectedDronePolygon,
    setSelectedACOPolygon,
  ]);

  // Update satellite and sentinel layers when year changes
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;
    if (!map.current.getLayer("kelp-hexagons-fill")) return;
    if (!map.current._overallMaxKelpValue) return; // Need the max value for color scale

    const yearKey = `nKelp_Sum_${selectedYear}`;
    const maxKelp = map.current._overallMaxKelpValue;

    // Regenerate color steps for this year
    const colorSteps = createColorSteps(maxKelp);

    // Update fill-color for the new year
    map.current.setPaintProperty("kelp-hexagons-fill", "fill-color", [
      "step",
      ["coalesce", ["get", yearKey], -1],
      ...colorSteps,
    ]);

    // Update opacity to hide null values but show 0 as white for the current year
    map.current.setPaintProperty("kelp-hexagons-fill", "fill-opacity", [
      "case",
      ["<", ["coalesce", ["get", yearKey], -1], 0],
      0, // Transparent for null (coalesced to -1)
      ["boolean", ["feature-state", "hover"], false],
      0.7, // Hover
      0.6, // Normal (includes 0)
    ]);

    // Note: Outline opacity stays constant at 0.3, no need to update per year

    // Update Sentinel layer if it exists (years 2020-2024 only)
    if (
      map.current.getLayer("sentinel-hexagons-fill") &&
      map.current._sentinelMaxKelpValue
    ) {
      const sentinelMaxKelp = map.current._sentinelMaxKelpValue;
      const sentinelColorSteps = createColorSteps(sentinelMaxKelp, "sentinel");

      map.current.setPaintProperty("sentinel-hexagons-fill", "fill-color", [
        "step",
        ["coalesce", ["get", yearKey], -1],
        ...sentinelColorSteps,
      ]);

      map.current.setPaintProperty("sentinel-hexagons-fill", "fill-opacity", [
        "case",
        ["<", ["coalesce", ["get", yearKey], -1], 0],
        0, // Transparent for null
        ["boolean", ["feature-state", "hover"], false],
        0.7, // Hover
        0.6, // Normal
      ]);
    }

    // Update Planet layer if it exists (years 2021-2025)
    if (
      map.current.getLayer("planet-hexagons-fill") &&
      map.current._planetMaxKelpValue
    ) {
      const planetMaxKelp = map.current._planetMaxKelpValue;
      const planetColorSteps = createColorSteps(planetMaxKelp, "planet");

      map.current.setPaintProperty("planet-hexagons-fill", "fill-color", [
        "step",
        ["coalesce", ["get", yearKey], -1],
        ...planetColorSteps,
      ]);

      map.current.setPaintProperty("planet-hexagons-fill", "fill-opacity", [
        "case",
        ["<", ["coalesce", ["get", yearKey], -1], 0],
        0, // Transparent for null
        ["boolean", ["feature-state", "hover"], false],
        0.7, // Hover
        0.6, // Normal
      ]);
    }

    // Update DFO regions layer if it exists
    if (
      map.current.getLayer("dfo-regions-fill") &&
      map.current._dfoMaxKelpValue
    ) {
      const dfoMaxKelp = map.current._dfoMaxKelpValue;
      const dfoColorSteps = createColorSteps(dfoMaxKelp, "regions");

      map.current.setPaintProperty("dfo-regions-fill", "fill-color", [
        "step",
        ["coalesce", ["get", yearKey], -1],
        ...dfoColorSteps,
      ]);

      map.current.setPaintProperty("dfo-regions-fill", "fill-opacity", [
        "case",
        ["<", ["coalesce", ["get", yearKey], -1], 0],
        0, // Transparent for null (coalesced to -1)
        ["boolean", ["feature-state", "hover"], false],
        0.7, // Hover
        0.6, // Normal (includes 0)
      ]);
    }
  }, [selectedYear, isDataLoaded]);

  // Update ACO and Drone layers when year changes
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;
    if (!acoData || !droneData) return;

    // Update ACO layer using Mapbox expressions (like Landsat)
    if (map.current.getLayer("aco-hexagons-fill")) {
      const acoMaxKelp = map.current._acoMaxKelp || 1;
      const acoColorSteps = createColorSteps(acoMaxKelp, "aco");

      // Build expression to sum species values for the new year
      const acoYearKey = `nKelp_Sum_${selectedYear}`;
      const acoSumExpression = [
        "+",
        ["coalesce", ["get", `${acoYearKey}_Macro`], 0],
        ["coalesce", ["get", `${acoYearKey}_Nereo`], 0],
      ];

      // Check if ANY species has data (not both null)
      const acoHasDataExpression = [
        "any",
        ["!=", ["get", `${acoYearKey}_Macro`], null],
        ["!=", ["get", `${acoYearKey}_Nereo`], null],
      ];

      map.current.setPaintProperty("aco-hexagons-fill", "fill-color", [
        "step",
        ["case", acoHasDataExpression, acoSumExpression, -1],
        ...acoColorSteps,
      ]);

      map.current.setPaintProperty("aco-hexagons-fill", "fill-opacity", [
        "case",
        ["!", acoHasDataExpression], // No data for this year
        0, // Transparent
        ["boolean", ["feature-state", "hover"], false],
        0.85, // Hover
        0.7, // Normal (includes 0)
      ]);
    }

    // Update Drone layer using Mapbox expressions (like Landsat)
    if (map.current.getLayer("drone-hexagons-fill")) {
      const droneMaxKelp = map.current._droneMaxKelp || 1;
      const droneColorSteps = createColorSteps(droneMaxKelp, "drone");

      // Build expression to sum species values for the new year
      const droneYearKey = `nKelp_Sum_${selectedYear}`;
      const droneSumExpression = [
        "+",
        ["coalesce", ["get", `${droneYearKey}_Macro`], 0],
        ["coalesce", ["get", `${droneYearKey}_Nereo`], 0],
        ["coalesce", ["get", `${droneYearKey}_Mixed`], 0],
      ];

      // Check if ANY species has data (not all null)
      const droneHasDataExpression = [
        "any",
        ["!=", ["get", `${droneYearKey}_Macro`], null],
        ["!=", ["get", `${droneYearKey}_Nereo`], null],
        ["!=", ["get", `${droneYearKey}_Mixed`], null],
      ];

      map.current.setPaintProperty("drone-hexagons-fill", "fill-color", [
        "step",
        ["case", droneHasDataExpression, droneSumExpression, -1],
        ...droneColorSteps,
      ]);

      map.current.setPaintProperty("drone-hexagons-fill", "fill-opacity", [
        "case",
        ["!", droneHasDataExpression], // No data for this year
        0, // Transparent
        ["boolean", ["feature-state", "hover"], false],
        0.85, // Hover
        0.7, // Normal (includes 0)
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedYear, isDataLoaded, layerVisibility]);
  // Note: acoData/droneData not needed as dependencies - we use Mapbox expressions
  // that read directly from the source data, no mutation needed
  // layerVisibility is included so paint properties are refreshed when switching to ACO/Drone view

  // Layer visibility management
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;

    try {
      // Toggle satellite layers
      const satelliteVisible = layerVisibility.satellite ? "visible" : "none";
      if (mapInstance.getLayer("kelp-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          satelliteVisible,
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          satelliteVisible,
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-selected")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-selected",
          "visibility",
          satelliteVisible,
        );
      }

      // Toggle drone layers
      const droneVisible = layerVisibility.drone ? "visible" : "none";
      if (mapInstance.getLayer("drone-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-fill",
          "visibility",
          droneVisible,
        );
      }
      if (mapInstance.getLayer("drone-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-outline",
          "visibility",
          droneVisible,
        );
      }
      if (mapInstance.getLayer("drone-hexagons-labels")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-labels",
          "visibility",
          droneVisible,
        );
      }

      // Toggle ACO layers
      const acoVisible = layerVisibility.aco ? "visible" : "none";
      if (mapInstance.getLayer("aco-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-fill",
          "visibility",
          acoVisible,
        );
      }
      if (mapInstance.getLayer("aco-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-outline",
          "visibility",
          acoVisible,
        );
      }
      if (mapInstance.getLayer("aco-hexagons-labels")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-labels",
          "visibility",
          acoVisible,
        );
      }

      // Note: Extent boundary layers are now controlled by the checkbox in Legend
      // They are not automatically toggled with data source visibility

      // Toggle sentinel layers
      const sentinelVisible = layerVisibility.sentinel ? "visible" : "none";
      if (mapInstance.getLayer("sentinel-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "sentinel-hexagons-fill",
          "visibility",
          sentinelVisible,
        );
      }
      if (mapInstance.getLayer("sentinel-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "sentinel-hexagons-outline",
          "visibility",
          sentinelVisible,
        );
      }
      if (mapInstance.getLayer("sentinel-hexagons-selected")) {
        mapInstance.setLayoutProperty(
          "sentinel-hexagons-selected",
          "visibility",
          sentinelVisible,
        );
      }

      // Toggle planet layers
      const planetVisible = layerVisibility.planet ? "visible" : "none";
      if (mapInstance.getLayer("planet-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "planet-hexagons-fill",
          "visibility",
          planetVisible,
        );
      }
      if (mapInstance.getLayer("planet-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "planet-hexagons-outline",
          "visibility",
          planetVisible,
        );
      }
      if (mapInstance.getLayer("planet-hexagons-selected")) {
        mapInstance.setLayoutProperty(
          "planet-hexagons-selected",
          "visibility",
          planetVisible,
        );
      }
    } catch (error) {
      console.error("Error updating layer visibility:", error);
    }
  }, [layerVisibility, isDataLoaded]);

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

      // Only auto-zoom when quite zoomed out — at zoom > threshold the user can
      // already see the drone hexagons and we shouldn't disturb their view.
      if (currentZoom >= TRIGGER_ZOOM_THRESHOLD) return;

      // Calculate the drone data bounds
      const droneBounds = new mapboxgl.LngLatBounds();

      droneData.features.forEach((feature) => {
        if (feature.geometry.type === "Polygon") {
          feature.geometry.coordinates[0].forEach((coord) => {
            droneBounds.extend(coord);
          });
        } else if (feature.geometry.type === "MultiPolygon") {
          feature.geometry.coordinates.forEach((polygon) => {
            polygon[0].forEach((coord) => {
              droneBounds.extend(coord);
            });
          });
        }
      });

      // Get current viewport bounds
      const viewportBounds = mapInstance.getBounds();

      // Check if viewport intersects with drone data bounds
      // Two bounds intersect if they overlap in both lat and lng
      const boundsIntersect = (a, b) => {
        return (
          a.getWest() <= b.getEast() &&
          a.getEast() >= b.getWest() &&
          a.getSouth() <= b.getNorth() &&
          a.getNorth() >= b.getSouth()
        );
      };

      // If viewport doesn't intersect drone data, pan to drone bounds
      if (!droneBounds.isEmpty() && !boundsIntersect(viewportBounds, droneBounds)) {
        mapInstance.fitBounds(droneBounds, {
          padding: 50,
          duration: 1000,
        });
      } else if (!droneBounds.isEmpty()) {
        // Drone hexes are in view but too small to see at this zoom level.
        // Zoom in to a level where drone hexagons are visible.
        const DRONE_MIN_ZOOM = 11;

        // Find the center of drone features that are within the current viewport
        const visibleBounds = new mapboxgl.LngLatBounds();
        droneData.features.forEach((feature) => {
          const rings =
            feature.geometry.type === "Polygon"
              ? [feature.geometry.coordinates[0]]
              : feature.geometry.coordinates.map((p) => p[0]);

          const featureBounds = new mapboxgl.LngLatBounds();
          rings.forEach((ring) => ring.forEach((c) => featureBounds.extend(c)));

          if (boundsIntersect(viewportBounds, featureBounds)) {
            rings.forEach((ring) => ring.forEach((c) => visibleBounds.extend(c)));
          }
        });

        const center = visibleBounds.isEmpty()
          ? droneBounds.getCenter()
          : visibleBounds.getCenter();

        mapInstance.flyTo({
          center: [center.lng, center.lat],
          zoom: DRONE_MIN_ZOOM,
          duration: 2000,
        });
      }
    }

    // Update the previous visibility ref
    prevLayerVisibilityRef.current = layerVisibility;
  }, [layerVisibility, isDataLoaded, droneData]);

  // Aggregation type management (hexagons vs regions)
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;

    try {
      const showHexagons = aggregationType === "hexagons";
      const showRegions = aggregationType === "regions";

      // Toggle hexagon layers (only for satellite - shown when hexagons selected AND satellite visible)
      const hexVisible =
        showHexagons && layerVisibility.satellite ? "visible" : "none";
      if (mapInstance.getLayer("kelp-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          hexVisible,
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          hexVisible,
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-selected")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-selected",
          "visibility",
          hexVisible,
        );
      }

      // Toggle DFO regions layers (shown when regions selected AND satellite visible)
      const regionsVisible =
        showRegions && layerVisibility.satellite ? "visible" : "none";
      const hasDfoLayer = mapInstance.getLayer("dfo-regions-fill");

      if (hasDfoLayer) {
        mapInstance.setLayoutProperty(
          "dfo-regions-fill",
          "visibility",
          regionsVisible,
        );
      } else {
        console.warn("dfo-regions-fill layer not found!");
      }

      if (mapInstance.getLayer("dfo-regions-outline")) {
        mapInstance.setLayoutProperty(
          "dfo-regions-outline",
          "visibility",
          regionsVisible,
        );
      }
      if (mapInstance.getLayer("dfo-regions-selected")) {
        mapInstance.setLayoutProperty(
          "dfo-regions-selected",
          "visibility",
          regionsVisible,
        );
      }
    } catch (error) {
      console.error("Error updating aggregation visibility:", error);
    }
  }, [aggregationType, layerVisibility, isDataLoaded]);

  // Expose layer visibility controls to parent via callback
  useEffect(() => {
    if (onLayerVisibilityChange) {
      const handleVisibilityChange = (visibilityState) => {
        setLayerVisibility(visibilityState);
      };

      // Store the handler so parent can use it
      onLayerVisibilityChange.current = handleVisibilityChange;
    }
  }, [onLayerVisibilityChange]);

  // Expose aggregation controls to parent via callback
  useEffect(() => {
    if (onAggregationChange) {
      const handleAggregationChange = (newAggregation) => {
        setAggregationType(newAggregation);
        // Also update parent state for legend adjustment
        if (setSelectedAggregation) {
          setSelectedAggregation(newAggregation);
        }
      };

      // Store the handler so parent can use it
      onAggregationChange.current = handleAggregationChange;
    }
  }, [onAggregationChange, setSelectedAggregation]);

  // Expose extent visibility controls to parent via callback
  useEffect(() => {
    if (onExtentVisibilityChange) {
      const handleExtentVisibilityChange = (visible) => {
        setExtentVisible(visible);
      };

      // Store the handler so parent can use it
      onExtentVisibilityChange.current = handleExtentVisibilityChange;
    }
  }, [onExtentVisibilityChange]);

  // Update extent layers when extentVisible or layerVisibility changes
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    // Determine which data source is currently active
    let activeSource = "satellite";
    if (layerVisibility.drone) activeSource = "drone";
    else if (layerVisibility.aco) activeSource = "aco";
    else if (layerVisibility.sentinel) activeSource = "sentinel";
    else if (layerVisibility.planet) activeSource = "planet";

    // Show only the extent layer matching the active data source (if extent is visible)
    if (map.current.getLayer("kelp-extent-outline")) {
      map.current.setLayoutProperty(
        "kelp-extent-outline",
        "visibility",
        extentVisible &&
          (activeSource === "satellite" || activeSource === "sentinel")
          ? "visible"
          : "none",
      );
    }
    if (map.current.getLayer("drone-extent-outline")) {
      map.current.setLayoutProperty(
        "drone-extent-outline",
        "visibility",
        extentVisible && activeSource === "drone" ? "visible" : "none",
      );
    }
    if (map.current.getLayer("aco-extent-outline")) {
      map.current.setLayoutProperty(
        "aco-extent-outline",
        "visibility",
        extentVisible && activeSource === "aco" ? "visible" : "none",
      );
    }
  }, [extentVisible, layerVisibility, isDataLoaded]);

  // Setup layers when both map and data are ready
  useEffect(() => {
    if (
      !map.current ||
      !kelpData ||
      !droneData ||
      !acoData ||
      dataLoading
    ) {
      return;
    }

    // Wait for map to be fully loaded
    if (!isMapReady) {
      return;
    }

    // Check if layers already exist
    if (map.current.getSource("kelp-hexagons")) {
      // Layers already set up, just ensure isDataLoaded is true
      if (!isDataLoaded) {
        setIsDataLoaded(true);
      }
      // Also ensure max value is set if it's missing
      if (
        !map.current._overallMaxKelpValue ||
        map.current._overallMaxKelpValue === 1
      ) {
        let overallMaxKelpValue = -Infinity;
        for (let year = 1985; year <= 2023; year++) {
          const yearKey = `nKelp_Sum_${year}`;
          kelpData.features.forEach((feature) => {
            if (feature.properties[yearKey] != null) {
              const kelpCount = feature.properties[yearKey] || 0;
              if (kelpCount > overallMaxKelpValue) {
                overallMaxKelpValue = kelpCount;
              }
            }
          });
        }
        if (overallMaxKelpValue > 0 && overallMaxKelpValue !== -Infinity) {
          map.current._overallMaxKelpValue = overallMaxKelpValue;
          setOverallMaxKelp(overallMaxKelpValue);
          // Landsat hexagon data is already in m² (pre-scaled in JSON)
          setKelpStats({
            min: 0,
            max: Math.round(overallMaxKelpValue),
          });
        }
      }
      return;
    }

    // Setup layers directly here with access to the data
    const setupLayers = async () => {
      try {
        // Add the GeoJSON source
        map.current.addSource("kelp-hexagons", {
          type: "geojson",
          data: kelpData,
        });

        // Calculate statistics across ALL years for consistent scale
        let overallMinKelp = Infinity;
        let overallMaxKelpValue = -Infinity;

        // Check all years from 1985 to 2023 (Landsat data range)
        for (let year = 1985; year <= 2023; year++) {
          const yearKey = `nKelp_Sum_${year}`;

          kelpData.features.forEach((feature) => {
            if (feature.properties[yearKey] != null) {
              const kelpCount = feature.properties[yearKey] || 0;
              if (kelpCount < overallMinKelp) overallMinKelp = kelpCount;
              if (kelpCount > overallMaxKelpValue)
                overallMaxKelpValue = kelpCount;
            }
          });
        }

        // Handle edge cases
        if (overallMinKelp === Infinity) {
          overallMinKelp = 0;
        }

        if (overallMaxKelpValue === -Infinity) {
          console.error("No kelp data found in any year!");
          overallMaxKelpValue = 1;
        }

        // Store the max for color scaling
        setOverallMaxKelp(overallMaxKelpValue);

        // Store on map object for later use when year changes
        map.current._overallMaxKelpValue = overallMaxKelpValue;

        // Landsat hexagon data is already in m² (pre-scaled in JSON)
        setKelpStats({
          min: 0, // Always start from 0 for clarity
          max: Math.round(overallMaxKelpValue),
        });

        // Trigger the rest of the setup by firing the dataready event
        // Store data in map object so event handler can access it
        map.current._kelpData = kelpData;
        map.current._droneData = droneData;
        map.current._acoData = acoData;
        map.current._sentinelData = sentinelData;
        map.current._planetData = planetData;
        map.current._selectedYear = selectedYear;

        map.current.fire("dataready");
      } catch (error) {
        console.error("Error setting up kelp layers:", error);
        setMapError("Failed to setup kelp layers");
      }
    };

    setupLayers();
  }, [
    kelpData,
    droneData,
    acoData,
    sentinelData,
    planetData,
    dataLoading,
    selectedYear,
    setOverallMaxKelp,
    setKelpStats,
    setMapError,
    isMapReady,
    isDataLoaded,
  ]);

  // Setup DFO regions layers when data is ready
  useEffect(() => {
    if (!map.current || !dfoRegionsData || !isDataLoaded) {
      return;
    }

    // Check if DFO layers already exist
    if (map.current.getSource("dfo-regions")) {
      return;
    }

    try {
      const displayYearKey = `nKelp_Sum_${selectedYear}`;
      const overallMaxKelpValue = map.current._overallMaxKelpValue || 1;

      // Calculate max kelp value across all years for DFO regions
      let dfoMaxKelpValue = -Infinity;
      for (let year = 1985; year <= 2024; year++) {
        const yearKey = `nKelp_Sum_${year}`;
        dfoRegionsData.features.forEach((feature) => {
          if (feature.properties[yearKey] != null) {
            const kelpCount = feature.properties[yearKey] || 0;
            if (kelpCount > dfoMaxKelpValue) {
              dfoMaxKelpValue = kelpCount;
            }
          }
        });
      }

      // Handle edge case
      if (dfoMaxKelpValue === -Infinity || dfoMaxKelpValue === 0) {
        dfoMaxKelpValue = overallMaxKelpValue; // Fallback
      }

      // Store DFO max on map object for year changes (in pixels for color scale)
      map.current._dfoMaxKelpValue = dfoMaxKelpValue;

      // Pass region max to parent for legend adjustment (convert to m²)
      if (setRegionMaxKelp) {
        setRegionMaxKelp(dfoMaxKelpValue * getPixelToM2("regions"));
      }

      // Create color steps for DFO regions (use 'regions' type for gentler color distribution)
      const dfoColorSteps = createColorSteps(dfoMaxKelpValue, "regions");

      // Add the DFO regions source
      map.current.addSource("dfo-regions", {
        type: "geojson",
        data: dfoRegionsData,
      });

      // Add a fill layer for the DFO regions with dynamic color scale
      map.current.addLayer({
        id: "dfo-regions-fill",
        type: "fill",
        source: "dfo-regions",
        paint: {
          "fill-color": [
            "step",
            ["coalesce", ["get", displayYearKey], -1],
            ...dfoColorSteps,
          ],
          "fill-opacity": [
            "case",
            ["<", ["coalesce", ["get", displayYearKey], -1], 0],
            0, // Transparent for null (coalesced to -1)
            0.6, // Normal opacity (includes 0)
          ],
        },
        layout: {
          visibility: "none", // Start hidden (hexagons shown by default)
        },
      });

      // Add an outline layer for the DFO regions
      map.current.addLayer({
        id: "dfo-regions-outline",
        type: "line",
        source: "dfo-regions",
        paint: {
          "line-color": "#000000",
          "line-width": 1,
          "line-opacity": 0.5,
        },
        layout: {
          visibility: "none", // Start hidden
        },
      });

      // Add a highlight layer for selected DFO regions
      map.current.addLayer({
        id: "dfo-regions-selected",
        type: "line",
        source: "dfo-regions",
        paint: {
          "line-color": "#ff69b4", // Pink highlight
          "line-width": 2,
          "line-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            1.5, // Show highlight when selected
            0.0, // Hide when not selected
          ],
        },
        layout: {
          visibility: "none", // Start hidden
        },
      });

      // Add event handlers for DFO regions (after "dataready" to ensure other handlers exist)
      const setupDFOHandlers = () => {
        // Create popup for DFO regions
        const dfoPopup = new mapboxgl.Popup({
          closeButton: false,
          closeOnClick: false,
        });

        let hoveredDFOId = null;

        // Mouse move handler for hover effect
        map.current.on("mousemove", "dfo-regions-fill", (e) => {
          if (e.features.length > 0) {
            const feature = e.features[0];
            map.current.getCanvas().style.cursor = "pointer";

            // Clear previous hover state
            if (hoveredDFOId !== null) {
              map.current.setFeatureState(
                { source: "dfo-regions", id: hoveredDFOId },
                { hover: false },
              );
            }

            hoveredDFOId = feature.id;

            // Set new hover state
            map.current.setFeatureState(
              { source: "dfo-regions", id: hoveredDFOId },
              { hover: true },
            );

            // Show popup with region info only if time slider is not playing
            if (!isTimeSliderPlayingRef.current) {
              const props = feature.properties;
              const yearKey = `nKelp_Sum_${selectedYearRef.current}`;
              const kelpPixels = props[yearKey] || 0;
              const kelpValueM2 = Math.round(
                kelpPixels * getPixelToM2("regions"),
              );
              const percentMapped = props.percentMapped || 0;
              const mgmtAreaId = props.MGMT_A_ID || "Unknown";

              const popupContent = `
                <div style="font-family: Arial, sans-serif; padding: 4px;">
                  <strong>DFO Region: ${mgmtAreaId}</strong><br/>
                  <strong>Year:</strong> ${selectedYearRef.current}<br/>
                  <strong>Kelp (m²):</strong> ${kelpValueM2.toLocaleString()}<br/>
                  <strong>Percent Mapped:</strong> ${percentMapped.toFixed(1)}%
                </div>
              `;

              dfoPopup
                .setLngLat(e.lngLat)
                .setHTML(popupContent)
                .addTo(map.current);
            }
          }
        });

        // Mouse leave handler
        map.current.on("mouseleave", "dfo-regions-fill", () => {
          map.current.getCanvas().style.cursor = "";

          if (hoveredDFOId !== null) {
            map.current.setFeatureState(
              { source: "dfo-regions", id: hoveredDFOId },
              { hover: false },
            );
            hoveredDFOId = null;
          }

          dfoPopup.remove();
        });

        // Click handler for DFO regions
        map.current.on("click", "dfo-regions-fill", (e) => {
          if (e.features.length > 0) {
            const feature = e.features[0];

            // Set the selected region and show the bottom panel
            setSelectedRegion(feature.properties);
            setSidebarType("region");
            setShowSidebar(true);

            // Clear other selections
            setSelectedHexagon(null);
            setSelectedDronePolygon(null);
            setSelectedACOPolygon(null);

            // Update the selected state for highlighting
            if (map.current._selectedRegionId !== undefined) {
              map.current.setFeatureState(
                { source: "dfo-regions", id: map.current._selectedRegionId },
                { selected: false },
              );
            }

            map.current._selectedRegionId = feature.id;
            map.current.setFeatureState(
              { source: "dfo-regions", id: feature.id },
              { selected: true },
            );
          }
        });
      };

      // Set up handlers after a brief delay to ensure map is ready
      setTimeout(setupDFOHandlers, 100);
    } catch (error) {
      console.error("Error setting up DFO regions layers:", error);
    }
  }, [dfoRegionsData, isDataLoaded, selectedYear]);

  // Map initialization effect
  useEffect(() => {
    // Prevent re-initialization
    if (map.current || initializingRef.current) return;

    // Ensure container is available
    if (!mapContainer.current) {
      console.error("Map container not available");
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
            style: "mapbox://styles/hakai/ckwpei0yq08cj15nthgd4ql45",
            center: [-128.5, 50.8],
            zoom: 10,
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
              customAttribution: "",
              compact: true,
            }),
            "bottom-right",
          );

          // Add navigation controls
          map.current.addControl(
            new mapboxgl.NavigationControl(),
            "bottom-right",
          );
          const scale = new mapboxgl.ScaleControl({
            maxWidth: 55,
          });

          map.current.addControl(scale, "bottom-left");

          // Track all events for debugging
          map.current.on("error", (e) => {
            console.error("Mapbox error details:", e);
            console.error("Error object:", e.error);
            console.error("Source ID:", e.sourceId);

            // Check if it's a style loading error specifically
            if (
              e.error &&
              (e.error.message?.includes("Failed to fetch") ||
                e.error.status === 0)
            ) {
              console.error("Style loading network error - possibly temporary");
              // For style loading errors, don't immediately show error to user
              // as these often resolve on retry
              return;
            }

            // Don't always show error to user for tile loading issues
            if (!e.sourceId || !e.sourceId.includes("tiles")) {
              setMapError(e.error?.message || "Unknown map error");
            }
          });
        } catch (initError) {
          console.error("Map initialization attempt failed:", initError);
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

      map.current.on("style.load", () => {
        initializingRef.current = false; // Reset initialization flag on success
      });

      map.current.on("load", async () => {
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
          defaultMode: "simple_select",
          styles: [
            {
              id: "gl-draw-polygon-fill",
              type: "fill",
              filter: ["all", ["==", "$type", "Polygon"]],
              paint: { "fill-color": "#3b82f6", "fill-opacity": 0.15 },
            },
            {
              id: "gl-draw-polygon-stroke-active",
              type: "line",
              filter: ["all", ["==", "$type", "Polygon"]],
              paint: {
                "line-color": "#3b82f6",
                "line-width": 2,
                "line-dasharray": [2, 2],
              },
            },
            {
              id: "gl-draw-polygon-and-line-vertex-active",
              type: "circle",
              filter: ["all", ["==", "$type", "Point"], ["==", "meta", "vertex"]],
              paint: {
                "circle-radius": 6,
                "circle-color": "#3b82f6",
                "circle-stroke-color": "#ffffff",
                "circle-stroke-width": 2,
              },
            },
            {
              id: "gl-draw-polygon-midpoint",
              type: "circle",
              filter: ["all", ["==", "$type", "Point"], ["==", "meta", "midpoint"]],
              paint: {
                "circle-radius": 4,
                "circle-color": "#93c5fd",
                "circle-stroke-color": "#ffffff",
                "circle-stroke-width": 1,
              },
            },
          ],
        });
        map.current.addControl(draw);
        if (drawRef) drawRef.current = draw;

        // Wire draw events
        map.current.on("draw.create", () => {
          const all = draw.getAll();
          if (all.features.length > 0 && onDrawComplete) {
            const fc = { type: "FeatureCollection", features: [all.features[0]] };
            onDrawComplete(fc);
          }
        });
        map.current.on("draw.update", () => {
          const all = draw.getAll();
          if (all.features.length > 0 && onDrawUpdate) {
            const fc = { type: "FeatureCollection", features: [all.features[0]] };
            onDrawUpdate(fc);
          }
        });
        map.current.on("draw.delete", () => {
          if (onDrawDelete) onDrawDelete();
        });
      });

      // Listen for zoom changes
      map.current.on("zoom", () => {
        if (setCurrentZoom && map.current) {
          setCurrentZoom(map.current.getZoom());
        }
      });

      // Listen for custom dataready event to setup layers
      map.current.on("dataready", async () => {
        // Get data from map object (stored by the useEffect)
        const kelpData = map.current._kelpData;
        const droneData = map.current._droneData;
        const acoData = map.current._acoData;
        const sentinelData = map.current._sentinelData;
        const planetData = map.current._planetData;
        // Use selectedYearRef.current to get the CURRENT year, not the stale stored value
        const selectedYear = selectedYearRef.current;
        const overallMaxKelpValue = map.current._overallMaxKelpValue;

        if (!kelpData || !droneData || !acoData) {
          console.error("Data not available in dataready handler");
          return;
        }

        // Load and add the kelp hexagon data
        try {
          // Create color steps using the utility function
          const colorSteps = createColorSteps(overallMaxKelpValue);

          // Add a fill layer for the hexagons with dynamic color scale
          // Use the selected year for initial display
          const displayYearKey = `nKelp_Sum_${selectedYear}`;

          // For the fill-color, treat null as transparent but show 0 as white
          map.current.addLayer({
            id: "kelp-hexagons-fill",
            type: "fill",
            source: "kelp-hexagons",
            paint: {
              "fill-color": [
                "step",
                ["coalesce", ["get", displayYearKey], -1],
                ...colorSteps,
              ],
              "fill-opacity": [
                "case",
                ["<", ["coalesce", ["get", displayYearKey], -1], 0], // If null (coalesced to -1)
                0, // Fully transparent
                0.6, // Normal opacity (includes 0)
              ],
            },
          });

          // Add outline layer for satellite hexagons
          map.current.addLayer({
            id: "kelp-hexagons-outline",
            type: "line",
            source: "kelp-hexagons",
            paint: {
              "line-color": "#666666",
              "line-width": 0.5,
              "line-opacity": 0.3, // Always show outline, even for null/zero values
            },
          });

          // Add a highlight layer for selected hexagons
          map.current.addLayer({
            id: "kelp-hexagons-selected",
            type: "line",
            source: "kelp-hexagons",
            paint: {
              "line-color": "#ff69b4", // Pink highlight
              "line-width": 1,
              "line-opacity": [
                "case",
                ["boolean", ["feature-state", "selected"], false],
                1.5, // Show highlight when selected
                0.0, // Hide when not selected
              ],
            },
          });

          // Hover and selection state tracking
          let hoveredHexId = null;
          let hoveredACOId = null;
          let selectedHexId = null;
          let selectedDroneId = null;
          let selectedACOId = null;

          // Create popups for all layers
          const hexPopup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
          });

          const acoPopup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
          });

          const dronePopup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
          });

          // Layer configurations for priority checking
          const layerConfigs = [
            { layerType: "satellite", sourceId: "kelp-hexagons" },
            { layerType: "aco", sourceId: "aco-hexagons" },
            { layerType: "drone", sourceId: "drone-hexagons" },
          ];

          // Create satellite layer event handlers
          const satelliteHandlers = createLayerEventHandlers({
            map: map.current,
            layerType: "satellite",
            sourceId: "kelp-hexagons",
            selectedYearRef,
            popup: hexPopup,
            otherPopups: [acoPopup, dronePopup],
            hoverState: {
              current: hoveredHexId,
              clearOthers: () => {
                map.current.setFilter("drone-hexagons-hover", [
                  "==",
                  ["get", "_featureId"],
                  -1,
                ]);
                if (hoveredACOId !== null) {
                  map.current.setFeatureState(
                    { source: "aco-hexagons", id: hoveredACOId },
                    { hover: false },
                  );
                  hoveredACOId = null;
                }
              },
            },
            selectionState: {
              current: selectedHexId,
              clearOthers: () => {
                if (selectedDroneId !== null) {
                  map.current.setFeatureState(
                    { source: "drone-hexagons", id: selectedDroneId },
                    { selected: false },
                  );
                  selectedDroneId = null;
                }
                if (selectedACOId !== null) {
                  map.current.setFeatureState(
                    { source: "aco-hexagons", id: selectedACOId },
                    { selected: false },
                  );
                  selectedACOId = null;
                }
              },
            },
            callbacks: {
              onSelect: (feature) => {
                selectedHexId = feature.id;
                setSelectedHexagon(feature.properties);
                setSelectedDronePolygon(null);
                setSelectedACOPolygon(null);
                setSidebarType("hexagon");
                setShowSidebar(true);
              },
            },
            layerConfigs,
            isTimeSliderPlayingRef,
          });

          // Register satellite layer event handlers
          map.current.on("mousemove", "kelp-hexagons-fill", (e) => {
            const result = satelliteHandlers.handleMouseMove(e);
            if (result) hoveredHexId = result.hoverId;
          });

          map.current.on("mouseleave", "kelp-hexagons-fill", () => {
            const result = satelliteHandlers.handleMouseLeave();
            if (result) hoveredHexId = result.hoverId;
          });

          // Add click handler for satellite hexagons
          map.current.on("click", "kelp-hexagons-fill", (e) => {
            const result = satelliteHandlers.handleClick(e);
            if (result) selectedHexId = result.selectionId;
          });

          // Add click handler for basemap to clear all selections
          map.current.on("click", (e) => {
            if (!e.point) return;

            const layers = [
              "kelp-hexagons-fill",
              "sentinel-hexagons-fill",
              "planet-hexagons-fill",
              "aco-hexagons-fill",
              "drone-hexagons-fill",
            ].filter((l) => map.current.getLayer(l));
            // Also check AOI layer if it exists
            if (map.current.getLayer("aoi-polygon-fill")) {
              layers.push("aoi-polygon-fill");
            }
            const features = map.current.queryRenderedFeatures(e.point, {
              layers,
            });

            // If no features were clicked, clear all selections
            if (features.length === 0) {
              if (selectedHexId !== null) {
                map.current.setFeatureState(
                  { source: "kelp-hexagons", id: selectedHexId },
                  { selected: false },
                );
                selectedHexId = null;
              }

              if (
                map.current._selectedSentinelId !== null &&
                map.current._selectedSentinelId !== undefined
              ) {
                map.current.setFeatureState(
                  {
                    source: "sentinel-hexagons",
                    id: map.current._selectedSentinelId,
                  },
                  { selected: false },
                );
                map.current._selectedSentinelId = null;
              }

              if (
                map.current._selectedPlanetId !== null &&
                map.current._selectedPlanetId !== undefined
              ) {
                map.current.setFeatureState(
                  {
                    source: "planet-hexagons",
                    id: map.current._selectedPlanetId,
                  },
                  { selected: false },
                );
                map.current._selectedPlanetId = null;
              }

              if (selectedDroneId !== null) {
                map.current.setFeatureState(
                  { source: "drone-hexagons", id: selectedDroneId },
                  { selected: false },
                );
                selectedDroneId = null;
              }

              if (selectedACOId !== null) {
                map.current.setFeatureState(
                  { source: "aco-hexagons", id: selectedACOId },
                  { selected: false },
                );
                selectedACOId = null;
              }

              setSelectedHexagon(null);
              setSelectedDronePolygon(null);
              setSelectedACOPolygon(null);
              setShowSidebar(false);
            }
          });

          // Update paint property for hover effect
          map.current.setPaintProperty("kelp-hexagons-fill", "fill-opacity", [
            "case",
            ["<", ["coalesce", ["get", displayYearKey], -1], 0], // If null (coalesced to -1)
            0, // Keep transparent
            ["boolean", ["feature-state", "hover"], false], // Otherwise check hover
            0.7, // Brighter on hover
            0.6, // Normal opacity (includes 0)
          ]);

          // Fit map to the bounds of the data
          const bounds = new mapboxgl.LngLatBounds();
          kelpData.features.forEach((feature) => {
            if (feature.geometry.type === "Polygon") {
              feature.geometry.coordinates[0].forEach((coord) => {
                bounds.extend(coord);
              });
            }
          });

          map.current.fitBounds(bounds, {
            padding: 50,
            duration: 0,
          });

          // Load and add kelp extent polygons as persistent background layer
          try {
            const kelpExtentResponse = await fetch(
              `${
                import.meta.env.BASE_URL
              }Landsat_kelp_maxextent_clipped_20260113.geojson`,
            );
            // don't show for now
            const kelpExtentData = await kelpExtentResponse.json();

            // Add the kelp extent source
            map.current.addSource("kelp-extent", {
              type: "geojson",
              data: kelpExtentData,
            });

            // Add outline layer for kelp extent - hidden by default, controlled by checkbox
            map.current.addLayer(
              {
                id: "kelp-extent-outline",
                type: "line",
                source: "kelp-extent",
                paint: {
                  "line-color": "#000",
                  "line-width": 1,
                  "line-opacity": 0.6,
                },
                layout: {
                  visibility: "none", // Start hidden
                },
              },
              "kelp-hexagons-fill",
            ); // Insert before the hexagon fill layer so it appears underneath
          } catch (error) {
            console.error("Error loading kelp extent data:", error);
            // Don't set error state as this is optional background data
          }

          // Now that bounds are set, show the map
          setIsDataLoaded(true);

          // Note: DFO regions are set up in a separate effect
          // that runs after this one (see "Setup DFO regions layers" effect)

          // Load and add ACO (airplane) hexagon data (using the already loaded data)
          try {
            if (!acoData) {
              throw new Error("ACO data was not loaded properly");
            }

            // Add a unique ID property to each feature
            if (acoData.features) {
              acoData.features.forEach((feature, index) => {
                // Add ID as a property
                feature.properties = feature.properties || {};
                feature.properties._featureId = index + 3000;
              });
            }

            // Add the ACO hexagons source with promoteId
            map.current.addSource("aco-hexagons", {
              type: "geojson",
              data: acoData,
              promoteId: "_featureId", // Use our custom property as the feature ID
            });

            // Calculate min/max for ACO data color scale
            // Note: ACO data is stored in m²
            let acoMinKelp = Infinity;
            let acoMaxKelp = -Infinity;

            // Check ALL years for ACO data to get overall max
            for (let year = 2020; year <= 2024; year++) {
              const acoYearKey = `nKelp_Sum_${year}`;
              acoData.features.forEach((feature) => {
                const props = feature.properties;
                // Sum all species for each year (values are in m²)
                let totalKelpM2 = 0;
                [`${acoYearKey}_Macro`, `${acoYearKey}_Nereo`].forEach(
                  (key) => {
                    if (props[key] !== undefined && props[key] !== null) {
                      totalKelpM2 += props[key];
                    }
                  },
                );

                if (totalKelpM2 > 0) {
                  // ACO data is already in m², no conversion needed
                  if (totalKelpM2 < acoMinKelp) acoMinKelp = totalKelpM2;
                  if (totalKelpM2 > acoMaxKelp) acoMaxKelp = totalKelpM2;
                }
              });
            }

            // Fallback if no data found
            if (acoMinKelp === Infinity) acoMinKelp = 0;
            if (acoMaxKelp === -Infinity) acoMaxKelp = 1;

            // Store ACO max for legend and color scale (already in m²)
            if (setACOMaxKelp) {
              setACOMaxKelp(acoMaxKelp);
            }
            map.current._acoMaxKelp = acoMaxKelp; // Store in m² for color scale

            // Create color scale for ACO data using m² values
            const acoColorSteps = createColorSteps(acoMaxKelp, "aco");

            // Build Mapbox expression to sum species values for the current year
            // This approach matches Landsat - using expressions to read data directly
            // instead of pre-computing values that can get out of sync
            const acoYearKey = `nKelp_Sum_${selectedYear}`;
            const acoSumExpression = [
              "+",
              ["coalesce", ["get", `${acoYearKey}_Macro`], 0],
              ["coalesce", ["get", `${acoYearKey}_Nereo`], 0],
            ];

            // Check if ANY species has data (not both null)
            const acoHasDataExpression = [
              "any",
              ["!=", ["get", `${acoYearKey}_Macro`], null],
              ["!=", ["get", `${acoYearKey}_Nereo`], null],
            ];

            // Add a fill layer for the ACO hexagons with color scale
            // Use expression to compute sum at render time (like Landsat)
            map.current.addLayer({
              id: "aco-hexagons-fill",
              type: "fill",
              source: "aco-hexagons",
              paint: {
                "fill-color": [
                  "step",
                  ["case", acoHasDataExpression, acoSumExpression, -1],
                  ...acoColorSteps,
                ],
                "fill-opacity": [
                  "case",
                  ["!", acoHasDataExpression], // No data for this year
                  0, // Fully transparent
                  0.7, // Normal opacity (includes 0)
                ],
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add an outline layer for ACO hexagons
            map.current.addLayer({
              id: "aco-hexagons-outline",
              type: "line",
              source: "aco-hexagons",
              paint: {
                "line-color": "#666666",
                "line-width": 0.5,
                "line-opacity": 0.3,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add a highlight layer for selected ACO hexagons
            map.current.addLayer({
              id: "aco-hexagons-selected",
              type: "line",
              source: "aco-hexagons",
              paint: {
                "line-color": "#ff69b4", // Pink highlight for ACO
                "line-width": 1,
                "line-opacity": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  1.0, // Show highlight when selected
                  0.0, // Hide when not selected
                ],
              },
            });

            // Update paint property for hover effect (same as satellite)
            map.current.setPaintProperty("aco-hexagons-fill", "fill-opacity", [
              "case",
              ["!", acoHasDataExpression], // No data for this year
              0, // Keep transparent
              ["boolean", ["feature-state", "hover"], false], // Otherwise check hover
              0.85, // Brighter on hover
              0.7, // Normal opacity (includes 0)
            ]);

            // Create ACO layer event handlers
            const acoHandlers = createLayerEventHandlers({
              map: map.current,
              layerType: "aco",
              sourceId: "aco-hexagons",
              selectedYearRef,
              popup: acoPopup,
              otherPopups: [hexPopup, dronePopup],
              hoverState: {
                current: hoveredACOId,
                clearOthers: () => {
                  map.current.setFilter("drone-hexagons-hover", [
                    "==",
                    ["get", "_featureId"],
                    -1,
                  ]);
                  if (hoveredHexId !== null) {
                    map.current.setFeatureState(
                      { source: "kelp-hexagons", id: hoveredHexId },
                      { hover: false },
                    );
                    hoveredHexId = null;
                  }
                },
              },
              selectionState: {
                current: selectedACOId,
                clearOthers: () => {
                  if (selectedHexId !== null) {
                    map.current.setFeatureState(
                      { source: "kelp-hexagons", id: selectedHexId },
                      { selected: false },
                    );
                    selectedHexId = null;
                  }
                  if (selectedDroneId !== null) {
                    map.current.setFeatureState(
                      { source: "drone-hexagons", id: selectedDroneId },
                      { selected: false },
                    );
                    selectedDroneId = null;
                  }
                },
              },
              callbacks: {
                onSelect: (feature) => {
                  selectedACOId = feature.properties._featureId;
                  const regionName = feature.properties.GRID_ID || "Unknown";
                  setSelectedACOPolygon({
                    regionName,
                    properties: feature.properties,
                  });
                  setSelectedHexagon(null);
                  setSelectedDronePolygon(null);
                  setSidebarType("aco");
                  setShowSidebar(true);
                },
              },
              layerConfigs,
              isTimeSliderPlayingRef,
            });

            // Register ACO layer event handlers
            map.current.on("mousemove", "aco-hexagons-fill", (e) => {
              const result = acoHandlers.handleMouseMove(e);
              if (result) hoveredACOId = result.hoverId;
            });

            map.current.on("mouseleave", "aco-hexagons-fill", () => {
              const result = acoHandlers.handleMouseLeave();
              if (result) hoveredACOId = result.hoverId;
            });

            map.current.on("click", "aco-hexagons-fill", (e) => {
              const result = acoHandlers.handleClick(e);
              if (result) selectedACOId = result.selectionId;
            });
          } catch (error) {
            console.error("Error loading ACO data:", error);
            console.error("ACO error details:", error.message, error.stack);
            // Don't set error state as this is optional data
          }

          // Load and add ACO extent layer from Mapbox tileset
          try {
            // Add the ACO extent source using vector tiles
            map.current.addSource("aco-extent", {
              type: "vector",
              url: "mapbox://willmcinnes.27z4zvdf",
            });

            // Add outline layer for ACO extent - shown when ACO layer is visible
            map.current.addLayer(
              {
                id: "aco-extent-outline",
                type: "line",
                source: "aco-extent",
                "source-layer": "ACO_MaxExtent_Simplified-dc3m5g", // Mapbox Studio tileset layer name
                minzoom: 0, // Show at all zoom levels
                paint: {
                  "line-color": "#000",
                  "line-width": 1,
                  "line-opacity": 0.6,
                },
                layout: {
                  visibility: "none", // Start hidden
                },
              },
              "aco-hexagons-fill",
            ); // Insert before the hexagon fill layer so it appears underneath
          } catch (error) {
            console.error("Error loading ACO extent data:", error);
            // Don't set error state as this is optional background data
          }
          // Load and add drone hexagon data (using the already loaded data)
          try {
            if (!droneData) {
              throw new Error("Drone data was not loaded properly");
            }

            // Add a unique ID property to each feature
            if (droneData.features) {
              droneData.features.forEach((feature, index) => {
                // Add ID as a property instead of feature.id
                feature.properties = feature.properties || {};
                feature.properties._featureId = index + 5000;
              });
            }

            // Add the drone hexagons source with promoteId
            map.current.addSource("drone-hexagons", {
              type: "geojson",
              data: droneData,
              promoteId: "_featureId", // Use our custom property as the feature ID
            });

            // Calculate min/max for drone data color scale
            // Note: Drone data is stored in m²
            let droneMinKelp = Infinity;
            let droneMaxKelp = -Infinity;

            // Check ALL years for drone data to get overall max
            for (let year = 2015; year <= 2025; year++) {
              const droneYearKey = `nKelp_Sum_${year}`;
              droneData.features.forEach((feature) => {
                const props = feature.properties;
                // Sum all species for each year (values are in m²)
                let totalKelpM2 = 0;
                [
                  `${droneYearKey}_Macro`,
                  `${droneYearKey}_Nereo`,
                  `${droneYearKey}_Mixed`,
                ].forEach((key) => {
                  if (props[key] !== undefined && props[key] !== null) {
                    totalKelpM2 += props[key];
                  }
                });

                if (totalKelpM2 > 0) {
                  // Drone data is already in m², no conversion needed
                  if (totalKelpM2 < droneMinKelp) droneMinKelp = totalKelpM2;
                  if (totalKelpM2 > droneMaxKelp) droneMaxKelp = totalKelpM2;
                }
              });
            }

            // Fallback if no data found
            if (droneMinKelp === Infinity) droneMinKelp = 0;
            if (droneMaxKelp === -Infinity) droneMaxKelp = 1;

            // Store drone max for legend and color scale (already in m²)
            if (setDroneMaxKelp) {
              setDroneMaxKelp(droneMaxKelp);
            }
            map.current._droneMaxKelp = droneMaxKelp; // Store in m² for color scale

            // Create color scale for drone data using m² values
            const droneColorSteps = createColorSteps(droneMaxKelp, "drone");

            // Build Mapbox expression to sum species values for the current year
            // This approach matches Landsat - using expressions to read data directly
            const droneYearKey = `nKelp_Sum_${selectedYear}`;
            const droneSumExpression = [
              "+",
              ["coalesce", ["get", `${droneYearKey}_Macro`], 0],
              ["coalesce", ["get", `${droneYearKey}_Nereo`], 0],
              ["coalesce", ["get", `${droneYearKey}_Mixed`], 0],
            ];

            // Check if ANY species has data (not all null)
            const droneHasDataExpression = [
              "any",
              ["!=", ["get", `${droneYearKey}_Macro`], null],
              ["!=", ["get", `${droneYearKey}_Nereo`], null],
              ["!=", ["get", `${droneYearKey}_Mixed`], null],
            ];

            // Add a fill layer for the drone hexagons with color scale
            // Use expression to compute sum at render time (like Landsat)
            map.current.addLayer({
              id: "drone-hexagons-fill",
              type: "fill",
              source: "drone-hexagons",
              paint: {
                "fill-color": [
                  "step",
                  ["case", droneHasDataExpression, droneSumExpression, -1],
                  ...droneColorSteps,
                ],
                "fill-opacity": [
                  "case",
                  ["!", droneHasDataExpression], // No data for this year
                  0, // Fully transparent
                  0.7, // Normal opacity (includes 0)
                ],
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add a separate hover layer for drone hexagons
            map.current.addLayer({
              id: "drone-hexagons-hover",
              type: "fill",
              source: "drone-hexagons",
              filter: ["==", ["get", "_featureId"], -1], // Start with no features
              paint: {
                "fill-color": "#ff6b35",
                "fill-opacity": 0.9, // Higher opacity for hover
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add an outline layer for the drone hexagons
            map.current.addLayer({
              id: "drone-hexagons-outline",
              type: "line",
              source: "drone-hexagons",
              paint: {
                "line-color": "#666666",
                "line-width": 0.5,
                "line-opacity": 0.3,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add a highlight layer for selected drone hexagons
            map.current.addLayer({
              id: "drone-hexagons-selected",
              type: "line",
              source: "drone-hexagons",
              paint: {
                "line-color": "#ff69b4", // Pink highlight for drone
                "line-width": 1,
                "line-opacity": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  1.0, // Show highlight when selected
                  0.0, // Hide when not selected
                ],
              },
            });

            // Update paint property for hover effect (same as satellite and ACO)
            map.current.setPaintProperty(
              "drone-hexagons-fill",
              "fill-opacity",
              [
                "case",
                ["!", droneHasDataExpression], // No data for this year
                0, // Keep transparent
                ["boolean", ["feature-state", "hover"], false], // Otherwise check hover
                0.85, // Brighter on hover
                0.7, // Normal opacity (includes 0)
              ],
            );

            // Add labels for drone hexagons if they have name properties
            map.current.addLayer({
              id: "drone-hexagons-labels",
              type: "symbol",
              source: "drone-hexagons",
              layout: {
                "text-field": ["get", "name"],
                "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"],
                "text-size": 12,
                "text-anchor": "center",
                visibility: "none", // Start hidden
              },
              paint: {
                "text-color": "#ff6b35",
                "text-halo-color": "#ffffff",
                "text-halo-width": 2,
              },
            });

            // Create drone layer event handlers
            const droneHandlers = createLayerEventHandlers({
              map: map.current,
              layerType: "drone",
              sourceId: "drone-hexagons",
              selectedYearRef,
              popup: dronePopup,
              otherPopups: [hexPopup, acoPopup],
              hoverState: {
                current: null, // Drone uses filter-based hover, not state
                clearOthers: () => {
                  if (hoveredACOId !== null) {
                    map.current.setFeatureState(
                      { source: "aco-hexagons", id: hoveredACOId },
                      { hover: false },
                    );
                    hoveredACOId = null;
                  }
                  if (hoveredHexId !== null) {
                    map.current.setFeatureState(
                      { source: "kelp-hexagons", id: hoveredHexId },
                      { hover: false },
                    );
                    hoveredHexId = null;
                  }
                },
              },
              selectionState: {
                current: selectedDroneId,
                clearOthers: () => {
                  if (selectedHexId !== null) {
                    map.current.setFeatureState(
                      { source: "kelp-hexagons", id: selectedHexId },
                      { selected: false },
                    );
                    selectedHexId = null;
                  }
                  if (selectedACOId !== null) {
                    map.current.setFeatureState(
                      { source: "aco-hexagons", id: selectedACOId },
                      { selected: false },
                    );
                    selectedACOId = null;
                  }
                },
              },
              callbacks: {
                onSelect: (feature) => {
                  selectedDroneId = feature.properties._featureId;
                  const hexId =
                    feature.properties.GRID_ID ||
                    feature.properties.id ||
                    "Unknown";
                  setSelectedDronePolygon({
                    hexId,
                    properties: feature.properties,
                  });
                  setSelectedHexagon(null);
                  setSelectedACOPolygon(null);
                  setSidebarType("drone");
                  setShowSidebar(true);
                },
              },
              layerConfigs,
              isTimeSliderPlayingRef,
            });

            // Register drone layer event handlers
            map.current.on("mousemove", "drone-hexagons-fill", (e) => {
              droneHandlers.handleMouseMove(e);
            });

            map.current.on("mouseleave", "drone-hexagons-fill", () => {
              droneHandlers.handleMouseLeave();
            });

            map.current.on("click", "drone-hexagons-fill", (e) => {
              const result = droneHandlers.handleClick(e);
              if (result) selectedDroneId = result.selectionId;
            });

            // Load and add drone extent polygons
            try {
              const droneExtentResponse = await fetch(
                `${
                  import.meta.env.BASE_URL
                }Drone_Kelp_MaxExtent_Simplified.json`,
              );
              const droneExtentData = await droneExtentResponse.json();

              // Add the drone extent source
              map.current.addSource("drone-extent", {
                type: "geojson",
                data: droneExtentData,
              });

              // Add outline layer for drone extent - shown when drone layer is visible
              map.current.addLayer(
                {
                  id: "drone-extent-outline",
                  type: "line",
                  source: "drone-extent",
                  paint: {
                    "line-color": "#000",
                    "line-width": 1,
                    "line-opacity": 0.6,
                  },
                  layout: {
                    visibility: "none", // Start hidden
                  },
                },
                "drone-hexagons-fill",
              ); // Insert before the hexagon fill layer so it appears underneath
            } catch (error) {
              console.error("Error loading drone extent data:", error);
              // Don't set error state as this is optional background data
            }
          } catch (error) {
            console.error("Error loading drone data:", error);
            console.error("Drone error details:", error.message, error.stack);
            // Don't set error state as this is optional data
          }

          // Load and add Sentinel hexagon data
          try {
            if (!sentinelData) {
              throw new Error("Sentinel data was not loaded properly");
            }

            // Add source for Sentinel data
            map.current.addSource("sentinel-hexagons", {
              type: "geojson",
              data: sentinelData,
            });

            // Calculate min/max for Sentinel data color scale (years 2020-2024)
            let sentinelMinKelp = Infinity;
            let sentinelMaxKelpValue = -Infinity;

            for (let year = 2020; year <= 2024; year++) {
              const yearKey = `nKelp_Sum_${year}`;
              sentinelData.features.forEach((feature) => {
                if (feature.properties[yearKey] != null) {
                  const kelpCount = feature.properties[yearKey] || 0;
                  if (kelpCount < sentinelMinKelp) sentinelMinKelp = kelpCount;
                  if (kelpCount > sentinelMaxKelpValue)
                    sentinelMaxKelpValue = kelpCount;
                }
              });
            }

            // Handle edge cases
            if (sentinelMinKelp === Infinity) sentinelMinKelp = 0;
            if (sentinelMaxKelpValue === -Infinity) sentinelMaxKelpValue = 1;

            // Store on map object for year changes
            map.current._sentinelMaxKelpValue = sentinelMaxKelpValue;

            // Pass sentinel max to parent for legend adjustment (convert to m²)
            if (setSentinelMaxKelp) {
              setSentinelMaxKelp(
                sentinelMaxKelpValue * getPixelToM2("sentinel"),
              );
            }

            // Create color steps for Sentinel
            const sentinelColorSteps = createColorSteps(
              sentinelMaxKelpValue,
              "sentinel",
            );

            const displayYearKey = `nKelp_Sum_${selectedYear}`;

            // Add fill layer for Sentinel hexagons
            map.current.addLayer({
              id: "sentinel-hexagons-fill",
              type: "fill",
              source: "sentinel-hexagons",
              paint: {
                "fill-color": [
                  "step",
                  ["coalesce", ["get", displayYearKey], -1],
                  ...sentinelColorSteps,
                ],
                "fill-opacity": [
                  "case",
                  ["<", ["coalesce", ["get", displayYearKey], -1], 0],
                  0, // Transparent for null
                  ["boolean", ["feature-state", "hover"], false],
                  0.7, // Hover
                  0.6, // Normal
                ],
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add an outline layer for Sentinel hexagons
            map.current.addLayer({
              id: "sentinel-hexagons-outline",
              type: "line",
              source: "sentinel-hexagons",
              paint: {
                "line-color": "#666666",
                "line-width": 0.5,
                "line-opacity": 0.3,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add selected highlight layer
            map.current.addLayer({
              id: "sentinel-hexagons-selected",
              type: "line",
              source: "sentinel-hexagons",
              paint: {
                "line-color": "#ff69b4",
                "line-width": 1,
                "line-opacity": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  1.5,
                  0.0,
                ],
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add Sentinel layer event handlers (similar to satellite)
            // Create a popup for Sentinel
            const sentinelPopup = new mapboxgl.Popup({
              closeButton: false,
              closeOnClick: false,
            });

            let hoveredSentinelId = null;

            // Mouse move handler for hover effect
            map.current.on("mousemove", "sentinel-hexagons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];
                map.current.getCanvas().style.cursor = "pointer";

                // Clear previous hover state
                if (hoveredSentinelId !== null) {
                  map.current.setFeatureState(
                    { source: "sentinel-hexagons", id: hoveredSentinelId },
                    { hover: false },
                  );
                }

                hoveredSentinelId = feature.id;

                // Set new hover state
                map.current.setFeatureState(
                  { source: "sentinel-hexagons", id: hoveredSentinelId },
                  { hover: true },
                );

                // Show popup with hexagon info only if time slider is not playing
                if (!isTimeSliderPlayingRef.current) {
                  const yearKey = `nKelp_Sum_${selectedYearRef.current}`;
                  const kelpPixels = feature.properties[yearKey] || 0;
                  const kelpValueM2 = Math.round(
                    kelpPixels * getPixelToM2("sentinel"),
                  );

                  const popupContent = `
                    <div style="font-family: Arial, sans-serif; padding: 4px;">
                      <strong>Sentinel-2 Hexagon</strong><br/>
                      <strong>Year:</strong> ${selectedYearRef.current}<br/>
                      <strong>Kelp (m²):</strong> ${kelpValueM2.toLocaleString()}
                    </div>
                  `;

                  sentinelPopup
                    .setLngLat(e.lngLat)
                    .setHTML(popupContent)
                    .addTo(map.current);
                }
              }
            });

            // Mouse leave handler
            map.current.on("mouseleave", "sentinel-hexagons-fill", () => {
              map.current.getCanvas().style.cursor = "";

              if (hoveredSentinelId !== null) {
                map.current.setFeatureState(
                  { source: "sentinel-hexagons", id: hoveredSentinelId },
                  { hover: false },
                );
                hoveredSentinelId = null;
              }

              sentinelPopup.remove();
            });

            // Click handler for Sentinel hexagons
            map.current.on("click", "sentinel-hexagons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];

                // Set the selected hexagon and show the bottom panel
                setSelectedHexagon(feature.properties);
                setSidebarType("sentinel");
                setShowSidebar(true);

                // Clear other selections
                setSelectedDronePolygon(null);
                setSelectedACOPolygon(null);
                setSelectedRegion(null);

                // Update the selected state for highlighting
                if (map.current._selectedSentinelId !== undefined) {
                  map.current.setFeatureState(
                    {
                      source: "sentinel-hexagons",
                      id: map.current._selectedSentinelId,
                    },
                    { selected: false },
                  );
                }

                map.current._selectedSentinelId = feature.id;
                map.current.setFeatureState(
                  { source: "sentinel-hexagons", id: feature.id },
                  { selected: true },
                );
              }
            });
          } catch (error) {
            console.error("Error loading Sentinel data:", error);
            console.error(
              "Sentinel error details:",
              error.message,
              error.stack,
            );
            // Don't set error state as this is optional data
          }

          // Load and add Planet hexagon data
          try {
            if (!planetData) {
              throw new Error("Planet data was not loaded properly");
            }

            // Add source for Planet data
            map.current.addSource("planet-hexagons", {
              type: "geojson",
              data: planetData,
            });

            // Calculate min/max for Planet data color scale (years 2021-2025)
            let planetMinKelp = Infinity;
            let planetMaxKelpValue = -Infinity;

            for (let year = 2021; year <= 2025; year++) {
              const yearKey = `nKelp_Sum_${year}`;
              planetData.features.forEach((feature) => {
                if (feature.properties[yearKey] != null) {
                  const kelpCount = feature.properties[yearKey] || 0;
                  if (kelpCount < planetMinKelp) planetMinKelp = kelpCount;
                  if (kelpCount > planetMaxKelpValue)
                    planetMaxKelpValue = kelpCount;
                }
              });
            }

            // Handle edge cases
            if (planetMinKelp === Infinity) planetMinKelp = 0;
            if (planetMaxKelpValue === -Infinity) planetMaxKelpValue = 1;

            // Store on map object for year changes
            map.current._planetMaxKelpValue = planetMaxKelpValue;

            // Pass planet max to parent for legend adjustment (convert to m²)
            if (setPlanetMaxKelp) {
              setPlanetMaxKelp(
                planetMaxKelpValue * getPixelToM2("planet"),
              );
            }

            // Create color steps for Planet
            const planetColorSteps = createColorSteps(
              planetMaxKelpValue,
              "planet",
            );

            const displayYearKey = `nKelp_Sum_${selectedYear}`;

            // Add fill layer for Planet hexagons
            map.current.addLayer({
              id: "planet-hexagons-fill",
              type: "fill",
              source: "planet-hexagons",
              paint: {
                "fill-color": [
                  "step",
                  ["coalesce", ["get", displayYearKey], -1],
                  ...planetColorSteps,
                ],
                "fill-opacity": [
                  "case",
                  ["<", ["coalesce", ["get", displayYearKey], -1], 0],
                  0, // Transparent for null
                  ["boolean", ["feature-state", "hover"], false],
                  0.7, // Hover
                  0.6, // Normal
                ],
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add an outline layer for Planet hexagons
            map.current.addLayer({
              id: "planet-hexagons-outline",
              type: "line",
              source: "planet-hexagons",
              paint: {
                "line-color": "#666666",
                "line-width": 0.5,
                "line-opacity": 0.3,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add selected highlight layer
            map.current.addLayer({
              id: "planet-hexagons-selected",
              type: "line",
              source: "planet-hexagons",
              paint: {
                "line-color": "#ff69b4",
                "line-width": 1,
                "line-opacity": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  1.5,
                  0.0,
                ],
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Create a popup for Planet
            const planetPopup = new mapboxgl.Popup({
              closeButton: false,
              closeOnClick: false,
            });

            let hoveredPlanetId = null;

            // Mouse move handler for hover effect
            map.current.on("mousemove", "planet-hexagons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];
                map.current.getCanvas().style.cursor = "pointer";

                // Clear previous hover state
                if (hoveredPlanetId !== null) {
                  map.current.setFeatureState(
                    { source: "planet-hexagons", id: hoveredPlanetId },
                    { hover: false },
                  );
                }

                hoveredPlanetId = feature.id;

                // Set new hover state
                map.current.setFeatureState(
                  { source: "planet-hexagons", id: hoveredPlanetId },
                  { hover: true },
                );

                // Show popup with hexagon info only if time slider is not playing
                if (!isTimeSliderPlayingRef.current) {
                  const yearKey = `nKelp_Sum_${selectedYearRef.current}`;
                  const kelpPixels = feature.properties[yearKey] || 0;
                  const kelpValueM2 = Math.round(
                    kelpPixels * getPixelToM2("planet"),
                  );

                  const popupContent = `
                    <div style="font-family: Arial, sans-serif; padding: 4px;">
                      <strong>Planet Hexagon</strong><br/>
                      <strong>Year:</strong> ${selectedYearRef.current}<br/>
                      <strong>Kelp (m²):</strong> ${kelpValueM2.toLocaleString()}
                    </div>
                  `;

                  planetPopup
                    .setLngLat(e.lngLat)
                    .setHTML(popupContent)
                    .addTo(map.current);
                }
              }
            });

            // Mouse leave handler
            map.current.on("mouseleave", "planet-hexagons-fill", () => {
              map.current.getCanvas().style.cursor = "";

              if (hoveredPlanetId !== null) {
                map.current.setFeatureState(
                  { source: "planet-hexagons", id: hoveredPlanetId },
                  { hover: false },
                );
                hoveredPlanetId = null;
              }

              planetPopup.remove();
            });

            // Click handler for Planet hexagons
            map.current.on("click", "planet-hexagons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];

                // Set the selected hexagon and show the bottom panel
                setSelectedHexagon(feature.properties);
                setSidebarType("planet");
                setShowSidebar(true);

                // Clear other selections
                setSelectedDronePolygon(null);
                setSelectedACOPolygon(null);
                setSelectedRegion(null);

                // Update the selected state for highlighting
                if (map.current._selectedPlanetId !== undefined) {
                  map.current.setFeatureState(
                    {
                      source: "planet-hexagons",
                      id: map.current._selectedPlanetId,
                    },
                    { selected: false },
                  );
                }

                map.current._selectedPlanetId = feature.id;
                map.current.setFeatureState(
                  { source: "planet-hexagons", id: feature.id },
                  { selected: true },
                );
              }
            });
          } catch (error) {
            console.error("Error loading Planet data:", error);
            console.error(
              "Planet error details:",
              error.message,
              error.stack,
            );
            // Don't set error state as this is optional data
          }
        } catch (error) {
          console.error("Error loading kelp data:", error);
          setMapError("Failed to load kelp hexagon data");
        }
      });

      // Check if WebGL is supported
      if (!mapboxgl.supported()) {
        console.error("WebGL is not supported in this browser");
        setMapError(
          "Your browser does not support WebGL, which is required for Mapbox GL JS",
        );
      }
    } catch (error) {
      console.error("Error creating map:", error);
      setMapError(error.message);
    }

    // Cleanup
    return () => {
      initializingRef.current = false; // Reset flag on cleanup
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // AOI polygon layer management — skip when draw/edit mode is active (MapboxDraw manages its own layers)
  useEffect(() => {
    if (!map.current || !map.current.isStyleLoaded()) return;

    const AOI_SOURCE = "aoi-polygon";
    const AOI_FILL = "aoi-polygon-fill";
    const AOI_OUTLINE = "aoi-polygon-outline";

    // Clean up existing AOI layers/source
    if (map.current.getLayer(AOI_FILL)) map.current.removeLayer(AOI_FILL);
    if (map.current.getLayer(AOI_OUTLINE)) map.current.removeLayer(AOI_OUTLINE);
    if (map.current.getSource(AOI_SOURCE)) map.current.removeSource(AOI_SOURCE);

    // Don't add static layers when draw mode is active
    if (!aoiGeojson || drawMode === "draw" || drawMode === "edit") return;

    // Add source and layers
    map.current.addSource(AOI_SOURCE, {
      type: "geojson",
      data: aoiGeojson,
    });

    map.current.addLayer({
      id: AOI_FILL,
      type: "fill",
      source: AOI_SOURCE,
      paint: {
        "fill-color": "#3b82f6",
        "fill-opacity": 0.1,
      },
    });

    map.current.addLayer({
      id: AOI_OUTLINE,
      type: "line",
      source: AOI_SOURCE,
      paint: {
        "line-color": "#3b82f6",
        "line-width": 2,
        "line-dasharray": [2, 2],
      },
    });

    // Fly to AOI bounds
    const aoiBbox = bbox(aoiGeojson);
    map.current.fitBounds(
      [[aoiBbox[0], aoiBbox[1]], [aoiBbox[2], aoiBbox[3]]],
      { padding: 60, duration: 1500 }
    );

    // Click handler
    map.current.on("click", AOI_FILL, () => {
      setSidebarType("aoi");
      setShowSidebar(true);
    });

    // Cursor handlers
    map.current.on("mouseenter", AOI_FILL, () => {
      map.current.getCanvas().style.cursor = "pointer";
    });
    map.current.on("mouseleave", AOI_FILL, () => {
      map.current.getCanvas().style.cursor = "";
    });
  }, [aoiGeojson, setSidebarType, setShowSidebar, drawMode]);

  // Handle draw mode changes
  useEffect(() => {
    if (!drawRef?.current || !map.current) return;
    const draw = drawRef.current;

    if (drawMode === "draw") {
      draw.deleteAll();
      draw.changeMode("draw_polygon");
    } else if (drawMode === "edit") {
      if (aoiGeojson && aoiGeojson.features.length > 0) {
        draw.deleteAll();
        const ids = draw.add(aoiGeojson);
        if (ids.length > 0) {
          draw.changeMode("direct_select", { featureId: ids[0] });
        }
      }
    } else {
      // null — exit to simple_select, clear draw features
      try {
        draw.changeMode("simple_select");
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
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          backgroundColor: "#f0f0f0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1,
          transition: "opacity 0.3s ease-out",
          opacity: isDataLoaded ? 0 : 1,
          pointerEvents: isDataLoaded ? "none" : "auto",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "24px",
              color: "#333",
              marginBottom: "10px",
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
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
        }}
      />
    </>
  );
};

export default Map;
