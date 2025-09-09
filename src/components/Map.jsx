import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { interpolateViridis } from "d3-scale-chromatic";
import * as d3 from "d3";
import "mapbox-gl/dist/mapbox-gl.css";

// Set your Mapbox access token
mapboxgl.accessToken =
  "pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg";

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
  setDroneKelpData,
  setACOKelpData,
  selectedYear = 2024,
  setOverallMaxKelp,
}) => {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  // Store selectedYear in a ref so it's accessible in event handlers
  const selectedYearRef = useRef(selectedYear);

  // Update the ref when selectedYear changes
  useEffect(() => {
    selectedYearRef.current = selectedYear;
  }, [selectedYear]);

  // Calculate overall min/max across all years (for consistent legend scale)
  useEffect(() => {
    if (!mapRef?.current) return;

    const mapInstance = mapRef.current;

    // Check if map is loaded and source exists
    if (!mapInstance.loaded() || !mapInstance.getSource("kelp-hexagons")) {
      return;
    }

    const source = mapInstance.getSource("kelp-hexagons");

    if (source && source._data) {
      const kelpData = source._data;

      let overallMin = Infinity;
      let overallMax = -Infinity;

      // Check all years from 1985 to 2024
      for (let year = 1985; year <= 2024; year++) {
        const yearKey = `nKelp_Sum_${year}`;

        kelpData.features.forEach((feature) => {
          if (feature.properties[yearKey] != null) {
            const kelpCount = feature.properties[yearKey] || 0;
            if (kelpCount < overallMin) overallMin = kelpCount;
            if (kelpCount > overallMax) overallMax = kelpCount;
          }
        });
      }

      // Handle edge cases
      if (overallMin === Infinity) {
        overallMin = 0;
      }

      // Store the max for color scaling
      setOverallMaxKelp(overallMax);

      // Convert pixel values to m² for consistency
      const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²

      console.log(
        `Overall stats across all years: min=${overallMin} pixels, max=${overallMax} pixels`
      );
      console.log(
        `Converted: min=0 m², max=${Math.round(overallMax * PIXEL_TO_M2)} m²`
      );

      setKelpStats({
        min: 0, // Always start from 0 for clarity
        max: Math.round(overallMax * PIXEL_TO_M2),
      });
    }
  }, [mapRef, setKelpStats]); // Only run once when map is ready

  useEffect(() => {
    // Prevent re-initialization
    if (map.current) return;

    // Ensure container is available
    if (!mapContainer.current) {
      console.error("Map container not available");
      return;
    }

    console.log("Initializing map...");

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: [-128.5, 50.8],
        zoom: 10,
        attributionControl: true,
        preserveDrawingBuffer: true,
      });

      // Share the map instance with parent
      if (mapRef) {
        mapRef.current = map.current;
      }

      // Add navigation controls
      map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

      // Track all events for debugging
      map.current.on("error", (e) => {
        console.error("Mapbox error:", e);
        setMapError(e.error?.message || "Unknown map error");
      });

      map.current.on("style.load", () => {
        console.log("Style loaded successfully");
      });

      map.current.on("load", async () => {
        console.log("Map fully loaded!");
        setMapLoaded(true); // Keep this for parent component
        // Don't show the map yet - wait until after bounds are set

        // Load drone kelp area data first
        let parsedDroneData = null;
        try {
          const droneDataResponse = await fetch(
            `${import.meta.env.BASE_URL}kelp_area_yearly_data.csv`
          );
          const droneDataText = await droneDataResponse.text();
          parsedDroneData = d3.csvParse(droneDataText, (d) => ({
            year: +d.year,
            siteName: d.siteName,
            species: d.species,
            avg_area: +d.avg_area,
          }));
          setDroneKelpData(parsedDroneData);
          console.log(
            "Drone kelp data loaded:",
            parsedDroneData.length,
            "records"
          );
        } catch (error) {
          console.error("Error loading drone kelp data:", error);
        }

        // Load ACO (airplane) kelp area data
        let parsedACOData = null;
        try {
          const acoDataResponse = await fetch(
            `${import.meta.env.BASE_URL}aco_yearly_averaged_kelp_data.csv`
          );
          const acoDataText = await acoDataResponse.text();
          parsedACOData = d3.csvParse(acoDataText, (d) => ({
            year: +d.year,
            Regn_name: d.Regn_name,
            species: d.species,
            avg_area: +d.avg_area,
            low_data_flag: d.low_data_flag,
          }));
          setACOKelpData(parsedACOData);
          console.log("ACO kelp data loaded:", parsedACOData.length, "records");
        } catch (error) {
          console.error("Error loading ACO kelp data:", error);
        }

        // Load and add the kelp hexagon data
        try {
          const response = await fetch(
            `${
              import.meta.env.BASE_URL
            }HexGrid_CentralCoast10k_annual_20250805.json`
          );
          const kelpData = await response.json();

          console.log("Kelp data loaded:", {
            type: kelpData.type,
            features: kelpData.features?.length || 0,
          });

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

          console.log(
            `Initial overall stats: min=${overallMinKelp} pixels, max=${overallMaxKelpValue} pixels`
          );
          console.log(
            `Initial converted: min=0 m², max=${Math.round(
              overallMaxKelpValue * PIXEL_TO_M2
            )} m²`
          );

          setKelpStats({
            min: 0, // Always start from 0 for clarity
            max: Math.round(overallMaxKelpValue * PIXEL_TO_M2),
          });

          // Create color scale with power transformation for Viridis
          // REVERSED: yellow for low values, purple for high values
          // Using power of 10 with reversed scale to emphasize low values
          const colorScale = function (normalizedValue) {
            // Reverse the value (1 - value) so low values get yellow
            const reversed = 1 - normalizedValue;
            const tNew = Math.pow(reversed, 10);
            return interpolateViridis(tNew);
          };

          // Create color steps based on the overall maximum
          // Start with white for exactly 0, then yellow for anything > 0
          const colorSteps = [];

          // White for exactly 0 pixels (no kelp)
          colorSteps.push("#ffffff");

          // First threshold: 1 pixel gets bright yellow
          colorSteps.push(1); // 1 pixel threshold
          colorSteps.push(colorScale(1 / overallMaxKelpValue)); // Very close to 0%, so very yellow

          // Add finer steps at the low end (0.5%, 1%, 2%, 3%, 5%, 7%)
          const stepPercentages = [
            0.005, 0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5,
            0.6, 0.7, 0.8, 0.9, 1.0,
          ];

          stepPercentages.forEach((percentage) => {
            const threshold = Math.round(overallMaxKelpValue * percentage);
            // Skip if threshold is 1 or less (we already handled that)
            if (threshold > 1) {
              colorSteps.push(threshold);
              colorSteps.push(colorScale(percentage));
            }
          });

          console.log("Color thresholds (pixels):", [
            0,
            1,
            ...stepPercentages
              .map((p) => Math.round(overallMaxKelpValue * p))
              .filter((t) => t > 1),
          ]);
          console.log("Max kelp value:", overallMaxKelpValue);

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

          // Add hover effect
          let hoveredHexId = null;

          // Create popup
          const popup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
          });

          map.current.on("mousemove", "kelp-hexagons-fill", (e) => {
            map.current.getCanvas().style.cursor = "pointer";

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
                    ${areaM2.toLocaleString()} m²
                  </div>
                  <div style="font-size: 12px; color: #666; margin-bottom: 4px;">
                    (${kelpCount} pixels)
                  </div>
                  <div style="font-size: 12px; color: #666;">
                    Grid ID: ${gridId}
                  </div>
                </div>
              `;

              popup.setLngLat(coordinates).setHTML(html).addTo(map.current);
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
            popup.remove();
          });

          // Add click handler for hexagons
          map.current.on("click", "kelp-hexagons-fill", (e) => {
            if (e.features.length > 0) {
              const feature = e.features[0];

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
              console.log(centerLng);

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
            0.9,
            0.7,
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

          // Now that bounds are set, show the map
          setIsDataLoaded(true);

          // Load and add ACO (airplane) polygon data
          try {
            const acoResponse = await fetch(
              `${import.meta.env.BASE_URL}Kelp_CC_ACO_Subregions_Polygons.json`
            );
            const acoData = await acoResponse.json();

            console.log("ACO data loaded:", {
              type: acoData.type,
              features: acoData.features?.length || 0,
            });

            // Add the ACO polygons source
            map.current.addSource("aco-polygons", {
              type: "geojson",
              data: acoData,
            });

            // Add a fill layer for the ACO polygons
            map.current.addLayer({
              id: "aco-polygons-fill",
              type: "fill",
              source: "aco-polygons",
              paint: {
                "fill-color": "#8b4789", // Purple color for ACO areas
                "fill-opacity": 0.0,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add an outline layer for the ACO polygons
            map.current.addLayer({
              id: "aco-polygons-outline",
              type: "line",
              source: "aco-polygons",
              paint: {
                "line-color": "#8b4789",
                "line-width": 1.2,
                "line-opacity": 1,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add hover effect for ACO polygons
            let hoveredACOId = null;

            map.current.on("mousemove", "aco-polygons-fill", (e) => {
              map.current.getCanvas().style.cursor = "pointer";

              if (e.features.length > 0) {
                // Remove previous hover state
                if (hoveredACOId !== null) {
                  map.current.setFeatureState(
                    { source: "aco-polygons", id: hoveredACOId },
                    { hover: false }
                  );
                }

                // Set new hover state
                const feature = e.features[0];
                hoveredACOId =
                  feature.id || feature.properties.id || Math.random();

                if (!feature.id) {
                  feature.id = hoveredACOId;
                }

                map.current.setFeatureState(
                  { source: "aco-polygons", id: hoveredACOId },
                  { hover: true }
                );

                // Show popup with ACO polygon properties
                const properties = feature.properties;
                console.log(properties);

                const coordinates = e.lngLat;
                const html = `
                  <div style="padding: 8px; background: #f4ebf4;">
                    <h4 style="margin: 0 0 4px 0; color: #8b4789;">Airplane Survey Area</h4>
                    <div style="font-weight: 500;">${properties.Regn_name}</div>
                    <div style="font-size: 12px; color: #666; margin-top: 4px;">
                      Area: ${Math.round(
                        (properties.Regn_area || 0) * 1000000
                      ).toLocaleString()} m²
                    </div>
                  </div>
                `;

                popup.setLngLat(coordinates).setHTML(html).addTo(map.current);
              }
            });

            map.current.on("mouseleave", "aco-polygons-fill", () => {
              map.current.getCanvas().style.cursor = "";

              if (hoveredACOId !== null) {
                map.current.setFeatureState(
                  { source: "aco-polygons", id: hoveredACOId },
                  { hover: false }
                );
                hoveredACOId = null;
              }
              popup.remove();
            });

            // Add click handler for ACO polygons
            map.current.on("click", "aco-polygons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];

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

                const regionName = feature.properties.Regn_name || "Unknown";
                setSelectedACOPolygon({ regionName });
                setSelectedHexagon(null);
                setSelectedDronePolygon(null);
                setSidebarType("aco");
                setShowSidebar(true);
              }
            });

            // Update paint property for ACO hover effect
            map.current.setPaintProperty("aco-polygons-fill", "fill-opacity", [
              "case",
              ["boolean", ["feature-state", "hover"], false],
              0.3,
              0.0,
            ]);
          } catch (error) {
            console.error("Error loading ACO data:", error);
            // Don't set error state as this is optional data
          }
          // Load and add drone polygon data
          try {
            const droneResponse = await fetch(
              `${import.meta.env.BASE_URL}Drone_AOI_Polygons.geojson`
            );
            const droneData = await droneResponse.json();

            console.log("Drone data loaded:", {
              type: droneData.type,
              features: droneData.features?.length || 0,
            });

            // Add the drone polygons source
            map.current.addSource("drone-polygons", {
              type: "geojson",
              data: droneData,
            });

            // Add a fill layer for the drone polygons
            map.current.addLayer({
              id: "drone-polygons-fill",
              type: "fill",
              source: "drone-polygons",
              paint: {
                "fill-color": "#ff6b35", // Orange color for drone areas
                "fill-opacity": 0.0,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add an outline layer for the drone polygons
            map.current.addLayer({
              id: "drone-polygons-outline",
              type: "line",
              source: "drone-polygons",
              paint: {
                "line-color": "#ff6b35",
                "line-width": 1.2,
                "line-opacity": 1,
              },
              layout: {
                visibility: "none", // Start hidden
              },
            });

            // Add labels for drone polygons if they have name properties
            map.current.addLayer({
              id: "drone-polygons-labels",
              type: "symbol",
              source: "drone-polygons",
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

            // Add hover effect for drone polygons
            let hoveredDroneId = null;

            map.current.on("mousemove", "drone-polygons-fill", (e) => {
              map.current.getCanvas().style.cursor = "pointer";

              if (e.features.length > 0) {
                // Remove previous hover state
                if (hoveredDroneId !== null) {
                  map.current.setFeatureState(
                    { source: "drone-polygons", id: hoveredDroneId },
                    { hover: false }
                  );
                }

                // Set new hover state
                const feature = e.features[0];
                hoveredDroneId =
                  feature.id || feature.properties.id || Math.random();

                if (!feature.id) {
                  feature.id = hoveredDroneId;
                }

                map.current.setFeatureState(
                  { source: "drone-polygons", id: hoveredDroneId },
                  { hover: true }
                );

                // Show popup with drone polygon properties
                const properties = feature.properties;
                console.log(properties);

                const coordinates = e.lngLat;
                const html = `
                  <div style="padding: 8px; background: #fff5f0;">
                    <h4 style="margin: 0 0 4px 0; color: #ff6b35;">Drone Survey Area</h4>
                    <div style="font-weight: 500;">${properties.siteName}</div>
                    <div style="font-size: 12px; color: #666; margin-top: 4px;">
                      Area: ${(properties.Shape_Area || 0).toLocaleString(
                        undefined,
                        { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                      )} m²
                    </div>
                  </div>
                `;

                popup.setLngLat(coordinates).setHTML(html).addTo(map.current);
              }
            });

            map.current.on("mouseleave", "drone-polygons-fill", () => {
              map.current.getCanvas().style.cursor = "";

              if (hoveredDroneId !== null) {
                map.current.setFeatureState(
                  { source: "drone-polygons", id: hoveredDroneId },
                  { hover: false }
                );
                hoveredDroneId = null;
              }
              popup.remove();
            });

            // Add click handler for drone polygons
            map.current.on("click", "drone-polygons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];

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
                  // zoom: 12, // Zoom in even closer for drone areas
                  duration: 1500,
                  essential: true,
                  offset: [150, 0], // Offset 150px to the right to avoid sidebar
                });

                const siteName =
                  feature.properties.name ||
                  feature.properties.siteName ||
                  "Unknown";
                setSelectedDronePolygon({ siteName });
                setSelectedHexagon(null);
                setSidebarType("drone");
                setShowSidebar(true);
              }
            });

            // Update paint property for drone hover effect
            map.current.setPaintProperty(
              "drone-polygons-fill",
              "fill-opacity",
              ["case", ["boolean", ["feature-state", "hover"], false], 0.3, 0.0]
            );
          } catch (error) {
            console.error("Error loading drone data:", error);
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
