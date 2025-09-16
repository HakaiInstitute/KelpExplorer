import { useState, useRef } from "react";
import Map from "../components/Map";
import Legend from "../components/Legend";
import Sidebar from "../components/Sidebar";
import SearchBar from "../components/SearchBar";
import TimeSlider from "../components/TimeSlider";
import Navigation from "../components/Navigation";
import { Link } from "react-router-dom";

function MapPage() {
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [kelpStats, setKelpStats] = useState({ min: 0, max: 0 });
  const [selectedHexagon, setSelectedHexagon] = useState(null);
  const [selectedDronePolygon, setSelectedDronePolygon] = useState(null);
  const [selectedACOPolygon, setSelectedACOPolygon] = useState(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarType, setSidebarType] = useState(null); // 'hexagon', 'drone', or 'aco'
  const [droneKelpData, setDroneKelpData] = useState(null);
  const [acoKelpData, setACOKelpData] = useState(null);
  const [selectedYear, setSelectedYear] = useState(2024); // Default to most recent year
  const [overallMaxKelp, setOverallMaxKelp] = useState(0); // Add this state
  const mapRef = useRef(null);

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative" }}>
      {/* Header with Navigation */}
      <header className="map-header">
        <div className="header-content">
          <Link to="/" className="logo">
            KelpExplorer
          </Link>
          <Navigation />
        </div>
      </header>

      {/* Sidebar for time series plot */}
      <Sidebar
        showSidebar={showSidebar}
        sidebarType={sidebarType}
        selectedHexagon={selectedHexagon}
        selectedDronePolygon={selectedDronePolygon}
        selectedACOPolygon={selectedACOPolygon}
        droneKelpData={droneKelpData}
        acoKelpData={acoKelpData}
        setShowSidebar={setShowSidebar}
        mapRef={mapRef}
      />

      {/* Search Bar */}
      {mapLoaded && <SearchBar mapRef={mapRef} topOffset={420} />}

      {/* Map Legend */}
      <Legend
        mapLoaded={mapLoaded}
        kelpStats={kelpStats}
        map={mapRef}
        selectedYear={selectedYear}
        topOffset={90}
        onLayerVisibilityChange={(layerType, visible) => {
          // Clear selections and close sidebar when layers are hidden
          if (!visible && mapRef.current) {
            // Clear parent state
            if (layerType === "satellite") {
              setSelectedHexagon(null);
            } else if (layerType === "drone") {
              setSelectedDronePolygon(null);
            } else if (layerType === "aco") {
              setSelectedACOPolygon(null);
            }

            // Clear map-level feature highlighting by querying and clearing all features of this type
            try {
              const canvas = mapRef.current.getCanvas();
              const bbox = [
                [0, 0],
                [canvas.width, canvas.height],
              ];

              let layerName, sourceName;
              if (layerType === "satellite") {
                layerName = "kelp-hexagons-fill";
                sourceName = "kelp-hexagons";
              } else if (layerType === "drone") {
                layerName = "drone-hexagons-fill";
                sourceName = "drone-hexagons";
              } else if (layerType === "aco") {
                layerName = "aco-hexagons-fill";
                sourceName = "aco-hexagons";
              }

              if (layerName && sourceName) {
                const features = mapRef.current.queryRenderedFeatures(bbox, {
                  layers: [layerName],
                });
                features.forEach((feature) => {
                  const featureId =
                    feature.id || feature.properties?._featureId;
                  if (featureId !== null && featureId !== undefined) {
                    try {
                      if (layerType === "drone") {
                        // Drone uses hover filter, so clear it
                        mapRef.current.setFilter("drone-hexagons-hover", [
                          "==",
                          ["get", "_featureId"],
                          -1,
                        ]);
                      }
                      // Clear selection state for all layer types
                      mapRef.current.setFeatureState(
                        { source: sourceName, id: featureId },
                        { selected: false }
                      );
                    } catch (err) {
                      // Ignore individual feature errors
                    }
                  }
                });
              }
            } catch (err) {
              // Ignore clearing errors
            }

            // Close sidebar when any layer is hidden (simple approach)
            setShowSidebar(false);
          }
        }}
      />

      {/* Time Slider */}
      {mapLoaded && (
        <TimeSlider
          mapRef={mapRef}
          droneKelpData={droneKelpData}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          overallMaxKelp={overallMaxKelp}
        />
      )}

      {/* Map container */}
      <Map
        mapRef={mapRef}
        setMapLoaded={setMapLoaded}
        setMapError={setMapError}
        setKelpStats={setKelpStats}
        setSelectedHexagon={setSelectedHexagon}
        setSelectedDronePolygon={setSelectedDronePolygon}
        setSelectedACOPolygon={setSelectedACOPolygon}
        setSidebarType={setSidebarType}
        setShowSidebar={setShowSidebar}
        showSidebar={showSidebar}
        setDroneKelpData={setDroneKelpData}
        setACOKelpData={setACOKelpData}
        selectedYear={selectedYear}
        setOverallMaxKelp={setOverallMaxKelp}
      />

      {/* Error display */}
      {mapError && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            background: "white",
            padding: "20px",
            borderRadius: "8px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
            zIndex: 1002,
          }}
        >
          <h3 style={{ color: "#ef4444", margin: "0 0 10px 0" }}>Map Error</h3>
          <p style={{ margin: 0 }}>{mapError}</p>
        </div>
      )}
    </div>
  );
}

export default MapPage;
