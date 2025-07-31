import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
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
            "/Landsat_ExampleGrid_KelpExists.geojson"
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

          // Calculate statistics for better understanding of data distribution
          let minArea = Infinity;
          let maxArea = -Infinity;
          let totalHexagons = 0;
          let hexagonsWithKelp = 0;
          const areaValues = [];

          kelpData.features.forEach((feature) => {
            const area = feature.properties.total_kelp_area_km2 || 0;
            areaValues.push(area);
            if (area < minArea) minArea = area;
            if (area > maxArea) maxArea = area;
            if (area > 0) hexagonsWithKelp++;
            totalHexagons++;
          });

          // Calculate median
          const sortedAreas = [...areaValues].sort((a, b) => a - b);
          const median = sortedAreas[Math.floor(sortedAreas.length / 2)];

          console.log("Kelp statistics:", {
            min: minArea,
            max: maxArea,
            median: median,
            totalHexagons: totalHexagons,
            hexagonsWithKelp: hexagonsWithKelp,
            percentWithKelp:
              ((hexagonsWithKelp / totalHexagons) * 100).toFixed(1) + "%",
          });
          setKelpStats({ min: minArea, max: maxArea });

          // Add a fill layer for the hexagons with gradient coloring
          // Using a step-based approach for better visualization of skewed data
          map.current.addLayer({
            id: "kelp-hexagons-fill",
            type: "fill",
            source: "kelp-hexagons",
            paint: {
              "fill-color": [
                "step",
                ["get", "total_kelp_area_km2"],
                "#ffffff", // 0 - white
                0.1,
                "#e6f3ff", // 0.1+ - very light blue
                1,
                "#cce7ff", // 1+ - light blue
                5,
                "#99ceff", // 5+ - light-medium blue
                10,
                "#66b3ff", // 10+ - medium blue
                20,
                "#3399ff", // 20+ - medium-dark blue
                40,
                "#0073e6", // 40+ - dark blue
                60,
                "#0059b3", // 60+ - darker blue
                80,
                "#003d7a", // 80+ - very dark blue
                100,
                "#002952", // 100+ - darkest blue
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
              const kelpArea = properties.total_kelp_area_km2 || 0;

              const html = `
                <div style="padding: 10px;">
                  <h4 style="margin: 0 0 8px 0; color: #333;">Kelp Coverage</h4>
                  <div style="font-size: 18px; font-weight: bold; color: #08519c; margin-bottom: 8px;">
                    ${kelpArea.toFixed(3)} km²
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
            duration: 1000,
          });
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
      <div
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          zIndex: 1000,
          background: "rgba(255, 255, 255, 0.9)",
          padding: "10px",
          borderRadius: "5px",
          maxWidth: "300px",
        }}
      >
        <h3 style={{ margin: 0, color: "#333" }}>Kelp Explorer</h3>
        <p
          style={{
            margin: "5px 0",
            fontSize: "14px",
            color: mapLoaded ? "green" : "orange",
          }}
        >
          Status: {mapLoaded ? "Map Loaded" : "Loading..."}
        </p>
        {mapError && (
          <p style={{ margin: "5px 0", fontSize: "14px", color: "red" }}>
            Error: {mapError}
          </p>
        )}
      </div>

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
            Kelp Area (km²)
          </h4>

          {/* Color scale info */}

          {/* Gradient bar */}
          <div style={{ marginBottom: "8px" }}>
            <div
              style={{
                width: "200px",
                height: "20px",
                background:
                  "linear-gradient(to right, #ffffff, #e6f3ff 10%, #cce7ff 20%, #99ceff 30%, #66b3ff 40%, #3399ff 50%, #0073e6 60%, #0059b3 70%, #003d7a)",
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
              <span>{kelpStats.min.toFixed(2)}</span>
              <span>{kelpStats.max.toFixed(2)}</span>
            </div>
          </div>

          <p
            style={{
              margin: "10px 0 0 0",
              fontSize: "12px",
              color: "#666",
              fontStyle: "italic",
            }}
          ></p>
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
