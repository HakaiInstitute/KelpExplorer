import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import * as d3 from "d3";
import "mapbox-gl/dist/mapbox-gl.css";
import { createColorSteps } from "../utils/colorScale";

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
  setSidebarType,
  setShowSidebar,
  showSidebar,
  setDroneKelpData,
  setACOKelpData,
  selectedYear = 2024,
  setOverallMaxKelp,
  onLayerVisibilityChange,
  setDroneMaxKelp, // Add this prop
  setACOMaxKelp, // Add this prop
}) => {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const initializingRef = useRef(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  // Layer visibility state
  const [layerVisibility, setLayerVisibility] = useState({
    satellite: true,
    drone: false,
    aco: false,
  });

  // Store selectedYear in a ref so it's accessible in event handlers
  const selectedYearRef = useRef(selectedYear);

  // Update the ref when selectedYear changes
  useEffect(() => {
    selectedYearRef.current = selectedYear;
  }, [selectedYear]);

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
          { layer: "aco-hexagons-fill", source: "aco-hexagons" },
          { layer: "drone-hexagons-fill", source: "drone-hexagons" },
        ];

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
                    { selected: false }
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

  // Layer visibility management
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const mapInstance = map.current;
    console.log("Updating layer visibility:", layerVisibility);

    try {
      // Toggle satellite layers
      const satelliteVisible = layerVisibility.satellite ? "visible" : "none";
      if (mapInstance.getLayer("kelp-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          satelliteVisible
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          satelliteVisible
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-selected")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-selected",
          "visibility",
          satelliteVisible
        );
      }

      // Toggle drone layers
      const droneVisible = layerVisibility.drone ? "visible" : "none";
      if (mapInstance.getLayer("drone-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-fill",
          "visibility",
          droneVisible
        );
      }
      if (mapInstance.getLayer("drone-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-outline",
          "visibility",
          droneVisible
        );
      }
      if (mapInstance.getLayer("drone-hexagons-labels")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-labels",
          "visibility",
          droneVisible
        );
      }

      // Toggle ACO layers
      const acoVisible = layerVisibility.aco ? "visible" : "none";
      if (mapInstance.getLayer("aco-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-fill",
          "visibility",
          acoVisible
        );
      }
      if (mapInstance.getLayer("aco-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-outline",
          "visibility",
          acoVisible
        );
      }
      if (mapInstance.getLayer("aco-hexagons-labels")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-labels",
          "visibility",
          acoVisible
        );
      }

      // Toggle kelp extent layer - only visible with satellite layer
      const kelpExtentVisible = layerVisibility.satellite ? "visible" : "none";
      if (mapInstance.getLayer("kelp-extent-outline")) {
        mapInstance.setLayoutProperty(
          "kelp-extent-outline",
          "visibility",
          kelpExtentVisible
        );
      }

      console.log("Layer visibility updated successfully");
    } catch (error) {
      console.error("Error updating layer visibility:", error);
    }
  }, [layerVisibility, isDataLoaded]);

  // Expose layer visibility controls to parent via callback
  useEffect(() => {
    if (onLayerVisibilityChange) {
      const handleVisibilityChange = (visibilityState) => {
        console.log("Received visibility state:", visibilityState);
        setLayerVisibility(visibilityState);
      };

      // Store the handler so parent can use it
      onLayerVisibilityChange.current = handleVisibilityChange;
    }
  }, [onLayerVisibilityChange]);

  // Remove the duplicate useEffect hooks - we'll handle everything in the map load event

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
            style: "mapbox://styles/mapbox/light-v11",
            center: [-128.5, 50.8],
            zoom: 10,
            attributionControl: true,
            preserveDrawingBuffer: true,
            failIfMajorPerformanceCaveat: false,
          });

          // Share the map instance with parent
          if (mapRef) {
            mapRef.current = map.current;
          }

          // Add navigation controls
          map.current.addControl(
            new mapboxgl.NavigationControl(),
            "bottom-right"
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
            console.log(
              `Retrying map initialization (attempt ${retryCount}/${maxRetries})...`
            );
            setTimeout(initializeMap, 1000 * retryCount); // Exponential backoff
          } else {
            throw initError;
          }
        }
      };

      // Start initialization
      initializeMap();

      map.current.on("style.load", () => {
        console.log("Style loaded successfully");
        initializingRef.current = false; // Reset initialization flag on success
      });

      map.current.on("load", async () => {
        setMapLoaded(true); // Keep this for parent component
        // Don't show the map yet - wait until after bounds are set

        // Load drone hexagon data with aggregated kelp data
        let droneHexagonData = null;
        let parsedDroneData = [];
        try {
          const droneResponse = await fetch(
            `${
              import.meta.env.BASE_URL
            }Drone_200k_m2_Hexagons_kelpaggregated_V3.geojson`
          );
          droneHexagonData = await droneResponse.json();
          console.log(
            "Loaded new drone data with",
            droneHexagonData.features?.length,
            "features"
          );

          // Extract yearly kelp data from the hexagons for the sidebar
          const droneDataByYearSite = [];

          droneHexagonData.features.forEach((feature) => {
            const props = feature.properties;
            const siteName = props.siteName || props.siteName_1;

            if (siteName) {
              // Extract data for each year and species
              for (let year = 2015; year <= 2024; year++) {
                const macroKey = `nKelp_Sum_${year}_Macro`;
                const nereoKey = `nKelp_Sum_${year}_Nereo`;
                const mixedKey = `nKelp_Sum_${year}_Mixed`;

                if (props[macroKey] !== undefined && props[macroKey] > 0) {
                  droneDataByYearSite.push({
                    year: year,
                    siteName: siteName,
                    species: "Macro",
                    avg_area: props[macroKey], // Already in m², no conversion needed
                  });
                }

                if (props[nereoKey] !== undefined && props[nereoKey] > 0) {
                  droneDataByYearSite.push({
                    year: year,
                    siteName: siteName,
                    species: "Nereo",
                    avg_area: props[nereoKey], // Already in m², no conversion needed
                  });
                }

                if (props[mixedKey] !== undefined && props[mixedKey] > 0) {
                  droneDataByYearSite.push({
                    year: year,
                    siteName: siteName,
                    species: "Mixed",
                    avg_area: props[mixedKey], // Already in m², no conversion needed
                  });
                }
              }
            }
          });

          parsedDroneData = droneDataByYearSite;
          setDroneKelpData(parsedDroneData);
          console.log(
            "Extracted",
            parsedDroneData.length,
            "drone data records"
          );
        } catch (error) {
          console.error("Error loading drone hexagon data:", error);
        }

        // Load ACO hexagon data with aggregated kelp data
        let acoHexagonData = null;
        let parsedACOData = [];
        try {
          const acoResponse = await fetch(
            `${
              import.meta.env.BASE_URL
            }ACO_1km2_Hexagons_kelpaggregated_V3.geojson`
          );
          acoHexagonData = await acoResponse.json();
          console.log(
            "Loaded new ACO data with",
            acoHexagonData.features?.length,
            "features"
          );

          // Extract yearly kelp data from the hexagons for the sidebar
          // Using GRID_ID as the region identifier since Regn_name doesn't exist
          const acoDataByGrid = [];

          acoHexagonData.features.forEach((feature) => {
            const props = feature.properties;
            const gridId = props.GRID_ID || "Unknown Grid";

            // Extract data for each year and species
            for (let year = 2020; year <= 2024; year++) {
              const macroKey = `nKelp_Sum_${year}_Macro`;
              const nereoKey = `nKelp_Sum_${year}_Nereo`;

              // Values are already in m², no conversion needed
              if (props[macroKey] !== undefined && props[macroKey] > 0) {
                acoDataByGrid.push({
                  year: year,
                  Regn_name: gridId, // Use GRID_ID as Regn_name for compatibility
                  species: "Macro",
                  avg_area: props[macroKey], // Already in m²
                  low_data_flag: "",
                });
              }

              if (props[nereoKey] !== undefined && props[nereoKey] > 0) {
                acoDataByGrid.push({
                  year: year,
                  Regn_name: gridId, // Use GRID_ID as Regn_name for compatibility
                  species: "Nereo",
                  avg_area: props[nereoKey], // Already in m²
                  low_data_flag: "",
                });
              }
            }
          });

          parsedACOData = acoDataByGrid;
          setACOKelpData(parsedACOData);
          console.log("Extracted", parsedACOData.length, "ACO data records");
        } catch (error) {
          console.error("Error loading ACO hexagon data:", error);
        }

        // Load and add the kelp hexagon data
        try {
          const response = await fetch(
            `${
              import.meta.env.BASE_URL
            }Landsat_kelp_extent_HexagonsV4_correctHeaders.geojson`
          );
          const kelpData = await response.json();

          // Ensure features have IDs for hover effect
          if (kelpData.features) {
            kelpData.features.forEach((feature, index) => {
              if (!feature.id) {
                feature.id = index;
              }
            });
          }

          // Add the GeoJSON source
          map.current.addSource("kelp-hexagons", {
            type: "geojson",
            data: kelpData,
          });

          // Calculate statistics across ALL years for consistent scale
          let overallMinKelp = Infinity;
          let overallMaxKelpValue = -Infinity;

          // Check all years from 1985 to 2024
          for (let year = 1985; year <= 2024; year++) {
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

          // Store the max for color scaling
          setOverallMaxKelp(overallMaxKelpValue);

          // Convert pixel values to m² for consistency
          const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²

          setKelpStats({
            min: 0, // Always start from 0 for clarity
            max: Math.round(overallMaxKelpValue * PIXEL_TO_M2),
          });

          // Create color steps using the utility function
          const colorSteps = createColorSteps(overallMaxKelpValue);

          // Add a fill layer for the hexagons with dynamic color scale
          // Use the selected year for initial display
          const displayYearKey = `nKelp_Sum_${selectedYear}`;
          map.current.addLayer({
            id: "kelp-hexagons-fill",
            type: "fill",
            source: "kelp-hexagons",
            paint: {
              "fill-color": ["step", ["get", displayYearKey], ...colorSteps],
              "fill-opacity": 0.7,
            },
          });

          // Add an outline layer for the hexagons
          map.current.addLayer({
            id: "kelp-hexagons-outline",
            type: "line",
            source: "kelp-hexagons",
            paint: {
              "line-color": "#000000",
              "line-width": 1,
              "line-opacity": 0.3,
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

          // Add hover effect and selection tracking
          let hoveredHexId = null;
          let hoveredACOId = null;
          let selectedHexId = null;
          let selectedDroneId = null;
          let selectedACOId = null;

          // Create popups for all layers - declare them here so they're accessible to all handlers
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

          map.current.on("mousemove", "kelp-hexagons-fill", (e) => {
            // Check if higher priority layers are visible and if we're over them FIRST
            const droneLayerVisible =
              map.current.getLayoutProperty(
                "drone-hexagons-fill",
                "visibility"
              ) === "visible";
            if (droneLayerVisible) {
              const droneFeatures = map.current.queryRenderedFeatures(e.point, {
                layers: ["drone-hexagons-fill"],
              });
              if (droneFeatures.length > 0) {
                // We're over a drone polygon, don't do anything for hexagon
                return;
              }
            }

            const acoLayerVisible =
              map.current.getLayoutProperty(
                "aco-hexagons-fill",
                "visibility"
              ) === "visible";
            if (acoLayerVisible) {
              const acoFeatures = map.current.queryRenderedFeatures(e.point, {
                layers: ["aco-hexagons-fill"],
              });
              if (acoFeatures.length > 0) {
                // We're over an ACO hexagon, don't do anything for satellite hexagon
                return;
              }
            }

            map.current.getCanvas().style.cursor = "pointer";

            // Hide other popups if they exist
            if (acoPopup) acoPopup.remove();
            if (dronePopup) dronePopup.remove();

            // Clear hover states of higher priority layers
            map.current.setFilter("drone-hexagons-hover", [
              "==",
              ["get", "_featureId"],
              -1,
            ]);

            if (hoveredACOId !== null) {
              map.current.setFeatureState(
                { source: "aco-hexagons", id: hoveredACOId },
                { hover: false }
              );
              hoveredACOId = null;
            }

            if (e.features.length > 0) {
              if (hoveredHexId !== null) {
                map.current.setFeatureState(
                  { source: "kelp-hexagons", id: hoveredHexId },
                  { hover: false }
                );
              }

              hoveredHexId = e.features[0].id;
              map.current.setFeatureState(
                { source: "kelp-hexagons", id: hoveredHexId },
                { hover: true }
              );

              // Show popup with feature properties
              const properties = e.features[0].properties;
              const coordinates = e.lngLat;
              const currentYear = selectedYearRef.current;
              const yearKey = `nKelp_Sum_${currentYear}`;
              const kelpCount = properties[yearKey] || 0;
              const gridId = properties.GRID_ID || "Unknown";

              const areaM2 = kelpCount * 900; // Convert pixels to m²
              const html = `
                <div style="padding: 10px;">
                  <h4 style="margin: 0 0 8px 0; color: #333;">Kelp Coverage ${currentYear}</h4>
                  <div style="font-size: 18px; font-weight: bold; color: #08519c; margin-bottom: 4px;">
                    ${Math.round(areaM2).toLocaleString()} m²
                  </div>
               
                
                </div>
              `;

              hexPopup.setLngLat(coordinates).setHTML(html).addTo(map.current);
            }
          });

          map.current.on("mouseleave", "kelp-hexagons-fill", () => {
            map.current.getCanvas().style.cursor = "";

            if (hoveredHexId !== null) {
              map.current.setFeatureState(
                { source: "kelp-hexagons", id: hoveredHexId },
                { hover: false }
              );
            }
            hoveredHexId = null;
            hexPopup.remove();
          });

          // Add click handler for basemap to clear all selections
          map.current.on("click", (e) => {
            // Safety check for e.point
            if (!e.point) return;

            // Check if we clicked on any feature layer
            const layers = [
              "kelp-hexagons-fill",
              "aco-hexagons-fill",
              "drone-hexagons-fill",
            ];
            const features = map.current.queryRenderedFeatures(e.point, {
              layers,
            });

            // If no features were clicked, clear all selections
            if (features.length === 0) {
              // Clear hexagon selection
              if (selectedHexId !== null) {
                map.current.setFeatureState(
                  { source: "kelp-hexagons", id: selectedHexId },
                  { selected: false }
                );
                selectedHexId = null;
              }

              // Clear drone selection
              if (selectedDroneId !== null) {
                map.current.setFeatureState(
                  { source: "drone-hexagons", id: selectedDroneId },
                  { selected: false }
                );
                selectedDroneId = null;
              }

              // Clear ACO selection
              if (selectedACOId !== null) {
                map.current.setFeatureState(
                  { source: "aco-hexagons", id: selectedACOId },
                  { selected: false }
                );
                selectedACOId = null;
              }

              // Clear parent state and close sidebar
              setSelectedHexagon(null);
              setSelectedDronePolygon(null);
              setSelectedACOPolygon(null);
              setShowSidebar(false);
            }
          });

          // Add click handler for hexagons
          map.current.on("click", "kelp-hexagons-fill", (e) => {
            // Check if higher priority layers are visible and if we're clicking on them
            const droneLayerVisible =
              map.current.getLayoutProperty(
                "drone-hexagons-fill",
                "visibility"
              ) === "visible";
            if (droneLayerVisible) {
              const droneFeatures = map.current.queryRenderedFeatures(e.point, {
                layers: ["drone-hexagons-fill"],
              });
              if (droneFeatures.length > 0) {
                // We're clicking on a drone polygon, don't handle hex click
                return;
              }
            }

            const acoLayerVisible =
              map.current.getLayoutProperty(
                "aco-hexagons-fill",
                "visibility"
              ) === "visible";
            if (acoLayerVisible) {
              const acoFeatures = map.current.queryRenderedFeatures(e.point, {
                layers: ["aco-hexagons-fill"],
              });
              if (acoFeatures.length > 0) {
                // We're clicking on an ACO hexagon, don't handle satellite hex click
                return;
              }
            }

            if (e.features.length > 0) {
              const feature = e.features[0];

              // Clear previous hex selection
              if (selectedHexId !== null) {
                map.current.setFeatureState(
                  { source: "kelp-hexagons", id: selectedHexId },
                  { selected: false }
                );
              }

              // Clear drone and ACO selections
              if (selectedDroneId !== null) {
                map.current.setFeatureState(
                  { source: "drone-hexagons", id: selectedDroneId },
                  { selected: false }
                );
                selectedDroneId = null;
              }

              if (selectedACOId !== null) {
                map.current.setFeatureState(
                  { source: "aco-hexagons", id: selectedACOId },
                  { selected: false }
                );
                selectedACOId = null;
              }

              // Set new selection
              selectedHexId = feature.id;
              map.current.setFeatureState(
                { source: "kelp-hexagons", id: selectedHexId },
                { selected: true }
              );

              // Calculate the center of the hexagon
              const coordinates = feature.geometry.coordinates[0];
              let sumLng = 0,
                sumLat = 0;
              coordinates.forEach((coord) => {
                sumLng += coord[0];
                sumLat += coord[1];
              });
              const centerLng = sumLng / coordinates.length;
              const centerLat = sumLat / coordinates.length;

              // Fly to the hexagon center with offset to avoid sidebar
              map.current.flyTo({
                center: [centerLng, centerLat],
                // zoom: 9, // Zoom in closer
                duration: 1500, // Animation duration in ms
                essential: true, // This animation is considered essential with respect to prefers-reduced-motion
                offset: [150, 0], // Offset 150px to the right to avoid sidebar
              });

              setSelectedHexagon(feature.properties);
              setSelectedDronePolygon(null);
              setSidebarType("hexagon");
              setShowSidebar(true);
            }
          });

          // Update paint property for hover effect
          map.current.setPaintProperty("kelp-hexagons-fill", "fill-opacity", [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            0.7,
            0.6,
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
            console.log("Loading kelp extent polygon data...");
            const kelpExtentResponse = await fetch(
              `${
                import.meta.env.BASE_URL
              }Landsat_kelp_extent_smoothedPolygons.geojson`
            );
            // don't show for now
            const kelpExtentData = await kelpExtentResponse.json();
            console.log(
              "Kelp extent data loaded, features count:",
              kelpExtentData.features?.length
            );

            // Add the kelp extent source
            map.current.addSource("kelp-extent", {
              type: "geojson",
              data: kelpExtentData,
            });

            // Add outline layer for kelp extent - this will be persistent and shown under other layers
            map.current.addLayer(
              {
                id: "kelp-extent-outline",
                type: "line",
                source: "kelp-extent",
                paint: {
                  "line-color": "#000", // Sea green color for kelp extent
                  "line-width": 1,
                  "line-opacity": 0.6,
                },
              },
              "kelp-hexagons-fill"
            ); // Insert before the hexagon fill layer so it appears underneath

            console.log("Kelp extent layer added as background");
          } catch (error) {
            console.error("Error loading kelp extent data:", error);
            // Don't set error state as this is optional background data
          }

          // Now that bounds are set, show the map
          setIsDataLoaded(true);

          // Load and add ACO (airplane) hexagon data (using the already loaded data)
          try {
            console.log("Using already loaded ACO hexagon data...");
            const acoData = acoHexagonData;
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
            console.log("ACO hexagons source added");

            // Calculate min/max for ACO data color scale
            // Note: ACO data is stored in m², but color scale needs pixels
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
                  }
                );

                if (totalKelpM2 > 0) {
                  // Convert m² to pixels for color scale
                  const totalKelpPixels = totalKelpM2 / 900;
                  if (totalKelpPixels < acoMinKelp)
                    acoMinKelp = totalKelpPixels;
                  if (totalKelpPixels > acoMaxKelp)
                    acoMaxKelp = totalKelpPixels;
                }
              });
            }

            // Fallback if no data found
            if (acoMinKelp === Infinity) acoMinKelp = 0;
            if (acoMaxKelp === -Infinity) acoMaxKelp = 1;

            console.log(
              "Overall ACO kelp range (pixels):",
              acoMinKelp,
              "-",
              acoMaxKelp
            );

            // Store ACO max for legend (in m²)
            if (setACOMaxKelp) {
              setACOMaxKelp(acoMaxKelp * 900); // Convert back to m² for legend
            }

            // Create color scale for ACO data using pixel counts
            const acoColorSteps = createColorSteps(acoMaxKelp, "aco");

            // Add total kelp sum for current year as a property for visualization
            const currentACOYearKey = `nKelp_Sum_${selectedYear}`;
            acoData.features.forEach((feature) => {
              const props = feature.properties;
              let totalKelpM2 = 0;
              [
                `${currentACOYearKey}_Macro`,
                `${currentACOYearKey}_Nereo`,
              ].forEach((key) => {
                if (props[key] !== undefined && props[key] !== null) {
                  totalKelpM2 += props[key];
                }
              });
              // Store as pixels for color mapping
              props[`totalKelp_${selectedYear}`] = totalKelpM2 / 900;
            });

            // Add a fill layer for the ACO hexagons with color scale
            map.current.addLayer({
              id: "aco-hexagons-fill",
              type: "fill",
              source: "aco-hexagons",
              paint: {
                "fill-color": [
                  "step",
                  ["get", `totalKelp_${selectedYear}`],
                  ...acoColorSteps,
                ],
                "fill-opacity": 0.7,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });
            console.log("ACO hexagons fill layer added with color scale");

            // Add an outline layer for the ACO hexagons
            map.current.addLayer({
              id: "aco-hexagons-outline",
              type: "line",
              source: "aco-hexagons",
              paint: {
                "line-color": "#8b4789",
                "line-width": 1.2,
                "line-opacity": 1,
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
                "line-width": 3,
                "line-opacity": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  1.0, // Show highlight when selected
                  0.0, // Hide when not selected
                ],
              },
            });

            // Add hover effect for ACO hexagons

            map.current.on("mousemove", "aco-hexagons-fill", (e) => {
              // Check if drone layer is visible - if so, check if we're over a drone hexagon FIRST
              const droneLayerVisible =
                map.current.getLayoutProperty(
                  "drone-hexagons-fill",
                  "visibility"
                ) === "visible";
              if (droneLayerVisible) {
                const droneFeatures = map.current.queryRenderedFeatures(
                  e.point,
                  {
                    layers: ["drone-hexagons-fill"],
                  }
                );
                if (droneFeatures.length > 0) {
                  // We're over a drone hexagon, don't do anything for ACO
                  return;
                }
              }

              map.current.getCanvas().style.cursor = "pointer";

              // Hide other popups
              if (hexPopup) hexPopup.remove();
              if (dronePopup) dronePopup.remove();

              // Clear hover states of higher priority layers (drone hover filter)
              map.current.setFilter("drone-hexagons-hover", [
                "==",
                ["get", "_featureId"],
                -1,
              ]);

              // Clear hover states of lower priority layers (hexagons)
              if (hoveredHexId !== null) {
                map.current.setFeatureState(
                  { source: "kelp-hexagons", id: hoveredHexId },
                  { hover: false }
                );
                hoveredHexId = null;
              }

              if (e.features.length > 0) {
                // Remove previous hover state
                if (hoveredACOId !== null) {
                  map.current.setFeatureState(
                    { source: "aco-hexagons", id: hoveredACOId },
                    { hover: false }
                  );
                }

                // Set new hover state
                const feature = e.features[0];
                // When using promoteId, the ID comes from the promoted property
                hoveredACOId = feature.properties._featureId || feature.id;

                if (hoveredACOId !== null && hoveredACOId !== undefined) {
                  map.current.setFeatureState(
                    { source: "aco-hexagons", id: hoveredACOId },
                    { hover: true }
                  );
                }

                // Show popup with ACO polygon properties
                const properties = feature.properties;
                const coordinates = e.lngLat;
                const currentYear = selectedYearRef.current;

                // Calculate total kelp for the current year
                let totalKelp = 0;
                const species = [];

                const macroKey = `nKelp_Sum_${currentYear}_Macro`;
                const nereoKey = `nKelp_Sum_${currentYear}_Nereo`;

                if (properties[macroKey] > 0) {
                  totalKelp += properties[macroKey];
                  const macroM2 = properties[macroKey]; // Already in m²
                  species.push(
                    `Macro: ${Math.round(macroM2).toLocaleString()} m²`
                  );
                }
                if (properties[nereoKey] > 0) {
                  totalKelp += properties[nereoKey];
                  const nereoM2 = properties[nereoKey]; // Already in m²
                  species.push(
                    `Nereo: ${Math.round(nereoM2).toLocaleString()} m²`
                  );
                }

                const areaM2 = totalKelp; // Already in m²

                const html = `
                  <div style="padding: 10px; background: #f4ebf4;">
                    <h4 style="margin: 0 0 8px 0; color: #8b4789;">Airplane Survey ${currentYear}</h4>
                    <div style="font-size: 14px; font-weight: 600; margin-bottom: 4px;">
                      ${properties.GRID_ID || "Unknown Area"}
                    </div>
                    ${
                      totalKelp > 0
                        ? `
                      <div style="font-size: 18px; font-weight: bold; color: #8b4789; margin-bottom: 4px;">
                        ${Math.round(areaM2).toLocaleString()} m² total
                      </div>
                      ${
                        species.length > 0
                          ? `<div style="font-size: 12px; color: #666;">${species.join(
                              "<br>"
                            )}</div>`
                          : ""
                      }
                    `
                        : `
                      <div style="font-size: 14px; color: #666;">No kelp data for ${currentYear}</div>
                    `
                    }
                  </div>
                `;

                acoPopup
                  .setLngLat(coordinates)
                  .setHTML(html)
                  .addTo(map.current);
              }
            });

            map.current.on("mouseleave", "aco-hexagons-fill", () => {
              map.current.getCanvas().style.cursor = "";

              if (hoveredACOId !== null) {
                map.current.setFeatureState(
                  { source: "aco-hexagons", id: hoveredACOId },
                  { hover: false }
                );
                hoveredACOId = null;
              }
              acoPopup.remove();
            });

            // Add click handler for ACO hexagons
            map.current.on("click", "aco-hexagons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];
                const featureId = feature.properties._featureId;

                // Clear previous selection
                if (selectedACOId !== null) {
                  map.current.setFeatureState(
                    { source: "aco-hexagons", id: selectedACOId },
                    { selected: false }
                  );
                }

                // Clear hexagon selection
                if (selectedHexId !== null) {
                  map.current.setFeatureState(
                    { source: "kelp-hexagons", id: selectedHexId },
                    { selected: false }
                  );
                  selectedHexId = null;
                }

                // Clear drone selection
                if (selectedDroneId !== null) {
                  map.current.setFeatureState(
                    { source: "drone-hexagons", id: selectedDroneId },
                    { selected: false }
                  );
                  selectedDroneId = null;
                }

                // Set new selection
                selectedACOId = featureId;
                map.current.setFeatureState(
                  { source: "aco-hexagons", id: selectedACOId },
                  { selected: true }
                );

                // Calculate the center of the polygon
                const coordinates = feature.geometry.coordinates[0];
                let sumLng = 0,
                  sumLat = 0;
                coordinates.forEach((coord) => {
                  sumLng += coord[0];
                  sumLat += coord[1];
                });
                const centerLng = sumLng / coordinates.length;
                const centerLat = sumLat / coordinates.length;

                // Fly to the polygon center with offset to avoid sidebar
                map.current.flyTo({
                  center: [centerLng, centerLat],
                  duration: 1500,
                  essential: true,
                  offset: [150, 0], // Offset 150px to the right to avoid sidebar
                });

                const regionName = feature.properties.GRID_ID || "Unknown";
                setSelectedACOPolygon({
                  regionName,
                  properties: feature.properties,
                });
                setSelectedHexagon(null);
                setSelectedDronePolygon(null);
                setSidebarType("aco");
                setShowSidebar(true);
              }
            });
          } catch (error) {
            console.error("Error loading ACO data:", error);
            console.error("ACO error details:", error.message, error.stack);
            // Don't set error state as this is optional data
          }
          // Load and add drone hexagon data (using the already loaded data)
          try {
            console.log("Using already loaded drone hexagon data...");
            const droneData = droneHexagonData;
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
              console.log(
                "Drone hexagons: Assigned IDs to",
                droneData.features.length,
                "features"
              );
            }

            // Add the drone hexagons source with promoteId
            map.current.addSource("drone-hexagons", {
              type: "geojson",
              data: droneData,
              promoteId: "_featureId", // Use our custom property as the feature ID
            });
            console.log("Drone hexagons source added");

            // Calculate min/max for drone data color scale
            // Note: Drone data is stored in m², but color scale needs pixels
            let droneMinKelp = Infinity;
            let droneMaxKelp = -Infinity;

            // Check ALL years for drone data to get overall max
            for (let year = 2015; year <= 2024; year++) {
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
                  // Convert m² to pixels for color scale
                  const totalKelpPixels = totalKelpM2 / 900;
                  if (totalKelpPixels < droneMinKelp)
                    droneMinKelp = totalKelpPixels;
                  if (totalKelpPixels > droneMaxKelp)
                    droneMaxKelp = totalKelpPixels;
                }
              });
            }

            // Fallback if no data found
            if (droneMinKelp === Infinity) droneMinKelp = 0;
            if (droneMaxKelp === -Infinity) droneMaxKelp = 1;

            console.log(
              "Overall drone kelp range (pixels):",
              droneMinKelp,
              "-",
              droneMaxKelp
            );

            // Store drone max for legend (in m²)
            if (setDroneMaxKelp) {
              setDroneMaxKelp(droneMaxKelp * 900); // Convert back to m² for legend
            }

            // Create color scale for drone data using pixel counts
            const droneColorSteps = createColorSteps(droneMaxKelp, "drone");

            // Add total kelp sum for current year as a property for visualization
            const currentDroneYearKey = `nKelp_Sum_${selectedYear}`;
            droneData.features.forEach((feature) => {
              const props = feature.properties;
              let totalKelpM2 = 0;
              [
                `${currentDroneYearKey}_Macro`,
                `${currentDroneYearKey}_Nereo`,
                `${currentDroneYearKey}_Mixed`,
              ].forEach((key) => {
                if (props[key] !== undefined && props[key] !== null) {
                  totalKelpM2 += props[key];
                }
              });
              // Store as pixels for color mapping
              props[`totalKelp_${selectedYear}`] = totalKelpM2 / 900;
            });

            // Add a fill layer for the drone hexagons with color scale
            map.current.addLayer({
              id: "drone-hexagons-fill",
              type: "fill",
              source: "drone-hexagons",
              paint: {
                "fill-color": [
                  "step",
                  ["get", `totalKelp_${selectedYear}`],
                  ...droneColorSteps,
                ],
                "fill-opacity": 0.7,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });
            console.log("Drone hexagons fill layer added with color scale");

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
                "line-color": "#ff6b35",
                "line-width": 1.2,
                "line-opacity": 1,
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
                "line-width": 3,
                "line-opacity": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  1.0, // Show highlight when selected
                  0.0, // Hide when not selected
                ],
              },
            });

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

            // Hover state for drone hexagons
            map.current.on("mousemove", "drone-hexagons-fill", (e) => {
              map.current.getCanvas().style.cursor = "pointer";

              // Hide other popups - drone has highest priority
              if (hexPopup) hexPopup.remove();
              if (acoPopup) acoPopup.remove();

              // Clear hover states of lower priority layers
              if (hoveredACOId !== null) {
                map.current.setFeatureState(
                  { source: "aco-hexagons", id: hoveredACOId },
                  { hover: false }
                );
                hoveredACOId = null;
              }

              if (hoveredHexId !== null) {
                map.current.setFeatureState(
                  { source: "kelp-hexagons", id: hoveredHexId },
                  { hover: false }
                );
                hoveredHexId = null;
              }

              if (e.features.length > 0) {
                const feature = e.features[0];
                // Get the feature ID from properties
                const featureId = feature.properties._featureId;
                console.log("Drone hover: Feature ID =", featureId);

                // Update the hover layer visibility and filter
                if (featureId !== null && featureId !== undefined) {
                  // Make hover layer visible
                  if (
                    map.current.getLayoutProperty(
                      "drone-hexagons-hover",
                      "visibility"
                    ) === "none"
                  ) {
                    map.current.setLayoutProperty(
                      "drone-hexagons-hover",
                      "visibility",
                      "visible"
                    );
                  }
                  // Set filter to show only hovered hexagon
                  map.current.setFilter("drone-hexagons-hover", [
                    "==",
                    ["get", "_featureId"],
                    featureId,
                  ]);
                }

                // Show popup
                const properties = feature.properties;
                const coordinates = e.lngLat;
                // Calculate total kelp for the current year
                const currentYear = selectedYearRef.current;
                let totalKelp = 0;
                const species = [];

                const macroKey = `nKelp_Sum_${currentYear}_Macro`;
                const nereoKey = `nKelp_Sum_${currentYear}_Nereo`;
                const mixedKey = `nKelp_Sum_${currentYear}_Mixed`;

                if (properties[macroKey] > 0) {
                  totalKelp += properties[macroKey];
                  species.push(
                    `Macro: ${Math.round(
                      properties[macroKey]
                    ).toLocaleString()} m²`
                  );
                }
                if (properties[nereoKey] > 0) {
                  totalKelp += properties[nereoKey];
                  species.push(
                    `Nereo: ${Math.round(
                      properties[nereoKey]
                    ).toLocaleString()} m²`
                  );
                }
                if (properties[mixedKey] > 0) {
                  totalKelp += properties[mixedKey];
                  species.push(
                    `Mixed: ${Math.round(
                      properties[mixedKey]
                    ).toLocaleString()} m²`
                  );
                }

                const html = `
                  <div style="padding: 10px; background: #fff5f0;">
                    <h4 style="margin: 0 0 8px 0; color: #ff6b35;">Drone Survey ${currentYear}</h4>
                    <div style="font-size: 14px; font-weight: 600; margin-bottom: 4px;">
                      ${
                        properties.siteName ||
                        properties.GRID_ID ||
                        "Unknown Site"
                      }
                    </div>
                    <div style="font-size: 18px; font-weight: bold; color: #ff6b35; margin-bottom: 4px;">
                      ${Math.round(totalKelp).toLocaleString()} m² total
                    </div>
                    ${
                      species.length > 0
                        ? `<div style="font-size: 12px; color: #666;">${species.join(
                            "<br>"
                          )}</div>`
                        : ""
                    }
                  </div>
                `;
                dronePopup
                  .setLngLat(coordinates)
                  .setHTML(html)
                  .addTo(map.current);
              }
            });

            map.current.on("mouseleave", "drone-hexagons-fill", () => {
              map.current.getCanvas().style.cursor = "";
              // Clear the hover filter
              map.current.setFilter("drone-hexagons-hover", [
                "==",
                ["get", "_featureId"],
                -1,
              ]);
              // Hide the hover layer
              if (
                map.current.getLayoutProperty(
                  "drone-hexagons-hover",
                  "visibility"
                ) === "visible"
              ) {
                map.current.setLayoutProperty(
                  "drone-hexagons-hover",
                  "visibility",
                  "none"
                );
              }
              dronePopup.remove();
            });

            // Click handler for drone hexagons
            map.current.on("click", "drone-hexagons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];
                const featureId = feature.properties._featureId;

                // Clear previous drone selection
                if (selectedDroneId !== null) {
                  map.current.setFeatureState(
                    { source: "drone-hexagons", id: selectedDroneId },
                    { selected: false }
                  );
                }

                // Clear hexagon selection
                if (selectedHexId !== null) {
                  map.current.setFeatureState(
                    { source: "kelp-hexagons", id: selectedHexId },
                    { selected: false }
                  );
                  selectedHexId = null;
                }

                // Clear ACO selection
                if (selectedACOId !== null) {
                  map.current.setFeatureState(
                    { source: "aco-hexagons", id: selectedACOId },
                    { selected: false }
                  );
                  selectedACOId = null;
                }

                // Set new drone selection
                selectedDroneId = featureId;
                map.current.setFeatureState(
                  { source: "drone-hexagons", id: selectedDroneId },
                  { selected: true }
                );

                // Calculate hexagon center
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
                map.current.flyTo({
                  center: [centerLng, centerLat],
                  duration: 1500,
                  essential: true,
                  offset: [150, 0],
                });

                // Store hexagon ID and properties
                const hexId =
                  feature.properties.GRID_ID ||
                  feature.properties.id ||
                  "Unknown";
                setSelectedDronePolygon({
                  hexId,
                  properties: feature.properties,
                });
                setSelectedHexagon(null);
                setSidebarType("drone");
                setShowSidebar(true);
              }
            });
          } catch (error) {
            console.error("Error loading drone data:", error);
            console.error("Drone error details:", error.message, error.stack);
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
          "Your browser does not support WebGL, which is required for Mapbox GL JS"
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
  }, []);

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
