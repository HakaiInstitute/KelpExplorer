import { useState, useRef } from "react";
import Map from "../components/Map";
import Legend from "../components/Legend";
import DataTypeToggle from "../components/DataTypeToggle";
import DataAggregationToggle from "../components/DataAggregationToggle";
import BottomBar from "../components/BottomBar";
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
  const [selectedDataSource, setSelectedDataSource] = useState("satellite"); // Track selected data source
  const [droneMaxKelp, setDroneMaxKelp] = useState(0); // Add drone max
  const [acoMaxKelp, setACOMaxKelp] = useState(0); // Add ACO max
  const [currentZoom, setCurrentZoom] = useState(10); // Track current map zoom level
  const [selectedAggregation, setSelectedAggregation] = useState("hexagons"); // Track aggregation type
  const mapRef = useRef(null);
  const layerVisibilityHandlerRef = useRef(null);
  const dataTypeToggleRef = useRef(null);
  const aggregationHandlerRef = useRef(null);

  // Calculate appropriate stats based on selected data source
  const getAdjustedStats = () => {
    switch (selectedDataSource) {
      case "drone":
        return { min: 0, max: droneMaxKelp };
      case "aco":
        return { min: 0, max: acoMaxKelp };
      case "satellite":
      default:
        return kelpStats;
    }
  };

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

      {/* BottomBar for time series plot */}
      <BottomBar
        showSidebar={showSidebar}
        sidebarType={sidebarType}
        selectedHexagon={selectedHexagon}
        selectedDronePolygon={selectedDronePolygon}
        selectedACOPolygon={selectedACOPolygon}
        droneKelpData={droneKelpData}
        acoKelpData={acoKelpData}
        setShowSidebar={setShowSidebar}
        mapRef={mapRef}
        selectedYear={selectedYear}
      />

      {/* Search Bar */}
      {mapLoaded && <SearchBar mapRef={mapRef} topOffset={520} />}

      {/* Data Type Toggle Buttons */}
      <DataTypeToggle
        ref={dataTypeToggleRef}
        onLayerVisibilityChange={(visibilityState) => {
          // Use the ref-based handler from Map component
          if (layerVisibilityHandlerRef.current) {
            layerVisibilityHandlerRef.current(visibilityState);
          }

          // Update selected data source
          if (visibilityState.satellite) setSelectedDataSource("satellite");
          else if (visibilityState.drone) setSelectedDataSource("drone");
          else if (visibilityState.aco) setSelectedDataSource("aco");

          // Clear selections and close sidebar when layers change
          // Clear non-visible layer selections
          if (!visibilityState.satellite) {
            setSelectedHexagon(null);
          }
          if (!visibilityState.drone) {
            setSelectedDronePolygon(null);
          }
          if (!visibilityState.aco) {
            setSelectedACOPolygon(null);
          }

          // Close sidebar when switching layers
          setShowSidebar(false);
        }}
      />

      {/* Data Aggregation Toggle Buttons */}
      <DataAggregationToggle
        onAggregationChange={(aggregationType) => {
          setSelectedAggregation(aggregationType);

          // Use the ref-based handler from Map component
          if (aggregationHandlerRef.current) {
            aggregationHandlerRef.current(aggregationType);
          }

          // Clear selections and close sidebar when aggregation changes
          setSelectedHexagon(null);
          setSelectedDronePolygon(null);
          setSelectedACOPolygon(null);
          setShowSidebar(false);
        }}
      />

      {/* Simplified Legend */}
      <Legend
        kelpStats={getAdjustedStats()}
        topOffset={300}
        selectedDataSource={selectedDataSource}
        selectedYear={selectedYear}
        currentZoom={currentZoom}
      />

      {/* Time Slider */}
      {mapLoaded && (
        <TimeSlider
          mapRef={mapRef}
          droneKelpData={droneKelpData}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          overallMaxKelp={overallMaxKelp}
          selectedDataSource={selectedDataSource}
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
        onLayerVisibilityChange={layerVisibilityHandlerRef}
        onAggregationChange={aggregationHandlerRef}
        setDroneMaxKelp={setDroneMaxKelp}
        setACOMaxKelp={setACOMaxKelp}
        setCurrentZoom={setCurrentZoom}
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
