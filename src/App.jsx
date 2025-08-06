import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { interpolateBuGn } from "d3-scale-chromatic";
import "mapbox-gl/dist/mapbox-gl.css";
import "./App.css";

// Set your Mapbox access token
mapboxgl.accessToken =
  "pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg";

function App() {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [kelpStats, setKelpStats] = useState({ min: 0, max: 0 });

  useEffect(() => {
    // Prevent re-initialization
    if (map.current) return;

    // Ensure container is available
    if (!mapContainer.current) {
      console.error("Map container not available");
      return;
    }

    console.log("Initializing map...");
    console.log("Container element:", mapContainer.current);
    console.log("Container dimensions:", {
      width: mapContainer.current.offsetWidth,
      height: mapContainer.current.offsetHeight,
    });

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: [-128.5, 50.8],
        zoom: 9,
        attributionControl: true,
        preserveDrawingBuffer: true,
      });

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
        setMapLoaded(true);

        // Load and add the kelp hexagon data
        try {
          const response = await fetch(
            "/HexGrid_CentralCoast10k_annual_20250805.json"
          );
          const kelpData = await response.json();

          console.log("Kelp data loaded:", {
            type: kelpData.type,
            features: kelpData.features?.length || 0,
          });

          // Ensure features have IDs for hover effect
          if (kelpData.features) {
            kelpData.features.forEach((feature, index) => {
              console.log(feature);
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

          // Calculate statistics for nKelp_Sum_2024 data distribution
          let minKelp = Infinity;
          let maxKelp = -Infinity;
          let totalHexagons = 0;
          let hexagonsWithKelp = 0;
          const kelpValues = [];

          kelpData.features.forEach((feature) => {
            // Filter out features without nKelp_Sum_2024 data
            kelpData.features = kelpData.features.filter((feature) => {
              // console.log(
              //   feature.properties.GRID_ID,
              //   feature.properties.nKelp_Sum_2024
              // );

              return feature.properties.nKelp_Sum_2024 != null;
            });
            const kelpCount = feature.properties.nKelp_Sum_2024 || 0;
            kelpValues.push(kelpCount);
            if (kelpCount < minKelp) minKelp = kelpCount;
            if (kelpCount > maxKelp) maxKelp = kelpCount;
            if (kelpCount > 0) hexagonsWithKelp++;
            totalHexagons++;
          });

          // Calculate median
          const sortedKelp = [...kelpValues].sort((a, b) => a - b);
          const median = sortedKelp[Math.floor(sortedKelp.length / 2)];

          console.log("Kelp statistics (nKelp_Sum_2024):", {
            min: minKelp,
            max: maxKelp,
            median: median,
            totalHexagons: totalHexagons,
            hexagonsWithKelp: hexagonsWithKelp,
            percentWithKelp:
              ((hexagonsWithKelp / totalHexagons) * 100).toFixed(1) + "%",
          });
          setKelpStats({ min: minKelp, max: maxKelp });

          // Add a fill layer for the hexagons with BuGn color scheme
          // Using d3's BuGn (Blue-Green) sequential multi-hue color scale
          map.current.addLayer({
            id: "kelp-hexagons-fill",
            type: "fill",
            source: "kelp-hexagons",
            paint: {
              "fill-color": [
                "step",
                ["get", "nKelp_Sum_2024"],
                "#ffffff", // 0 - white (no kelp)
                1,
                interpolateBuGn(0.1), // 1+ pixels
                10,
                interpolateBuGn(0.2), // 10+ pixels
                25,
                interpolateBuGn(0.3), // 25+ pixels
                50,
                interpolateBuGn(0.4), // 50+ pixels
                75,
                interpolateBuGn(0.5), // 75+ pixels
                100,
                interpolateBuGn(0.6), // 100+ pixels
                150,
                interpolateBuGn(0.7), // 150+ pixels
                200,
                interpolateBuGn(0.8), // 200+ pixels
                250,
                interpolateBuGn(0.9), // 250+ pixels
                300,
                interpolateBuGn(1.0), // 300+ pixels (darkest)
              ],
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
              const kelpCount2024 = properties.nKelp_Sum_2024 || 0;
              const gridId = properties.GRID_ID || "Unknown";

              const html = `
                <div style="padding: 10px;">
                  <h4 style="margin: 0 0 8px 0; color: #333;">Kelp Count 2024</h4>
                  <div style="font-size: 18px; font-weight: bold; color: #08519c; margin-bottom: 8px;">
                    ${kelpCount2024} 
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

          // Load and add drone polygon data
          try {
            const droneResponse = await fetch("/Drone_AOI_Polygons.geojson");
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
                "fill-opacity": 0.3,
              },
            });

            // Add an outline layer for the drone polygons
            map.current.addLayer({
              id: "drone-polygons-outline",
              type: "line",
              source: "drone-polygons",
              paint: {
                "line-color": "#ff6b35",
                "line-width": 2,
                "line-opacity": 1,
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
                const coordinates = e.lngLat;
                const html = `
                  <div style="padding: 10px; background: #fff5f0;">
                    <h4 style="margin: 0 0 8px 0; color: #ff6b35;">Drone Survey Area</h4>
                    ${Object.entries(properties)
                      .map(
                        ([key, value]) => `<strong>${key}:</strong> ${value}`
                      )
                      .join("<br>")}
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

            // Update paint property for drone hover effect
            map.current.setPaintProperty(
              "drone-polygons-fill",
              "fill-opacity",
              ["case", ["boolean", ["feature-state", "hover"], false], 0.5, 0.3]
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
    <div style={{ width: "100vw", height: "100vh", position: "relative" }}>
      {/* Status overlay */}

      {/* Legend */}
      {mapLoaded && (
        <div
          style={{
            position: "absolute",
            bottom: 30,
            left: 10,
            zIndex: 1000,
            background: "rgba(255, 255, 255, 0.95)",
            padding: "15px",
            borderRadius: "5px",
            boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
          }}
        >
          <h4 style={{ margin: "0 0 10px 0", color: "#333", fontSize: "16px" }}>
            Kelp Pixel Count (2024)
          </h4>

          {/* Color scale info */}
          <div
            style={{ marginBottom: "12px", fontSize: "11px", color: "#666" }}
          >
            <div>0 = White (no kelp)</div>
            <div>1-50 = Light blue-greens</div>
            <div>50-150 = Medium blue-greens</div>
            <div>150-250 = Dark greens</div>
            <div>&gt; 250 = Darkest greens</div>
          </div>

          {/* Gradient bar */}
          <div style={{ marginBottom: "8px" }}>
            <div
              style={{
                width: "200px",
                height: "20px",
                background:
                  `linear-gradient(to right, #ffffff, ${interpolateBuGn(0.1)} 10%, ${interpolateBuGn(0.2)} 20%, ${interpolateBuGn(0.3)} 30%, ${interpolateBuGn(0.4)} 40%, ${interpolateBuGn(0.5)} 50%, ${interpolateBuGn(0.6)} 60%, ${interpolateBuGn(0.7)} 70%, ${interpolateBuGn(0.8)} 80%, ${interpolateBuGn(0.9)} 90%, ${interpolateBuGn(1.0)})`,
                border: "1px solid #ccc",
                borderRadius: "2px",
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: "4px",
                fontSize: "12px",
                color: "#666",
              }}
            >
              <span>{kelpStats.min}</span>
              <span>{kelpStats.max}</span>
            </div>
          </div>

          <p
            style={{
              margin: "10px 0 0 0",
              fontSize: "12px",
              color: "#666",
              fontStyle: "italic",
            }}
          >
            Hover over areas for details
          </p>

          {/* Drone polygon indicator */}
          <div
            style={{
              marginTop: "15px",
              paddingTop: "15px",
              borderTop: "1px solid #ddd",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: "4px",
              }}
            >
              <div
                style={{
                  width: "20px",
                  height: "20px",
                  backgroundColor: "#ff6b35",
                  marginRight: "8px",
                  border: "2px solid #ff6b35",
                  opacity: 0.3,
                }}
              />
              <span style={{ fontSize: "14px", color: "#333" }}>
                Drone Survey Areas
              </span>
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
}

export default App;
