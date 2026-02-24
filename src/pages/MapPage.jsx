import { useState, useRef } from "react";
import Map from "../components/Map";
import LeftSidebar from "../components/LeftSidebar";
import BottomBar from "../components/BottomBar";
import TimeSlider from "../components/TimeSlider";
import TimeRangeIndicator from "../components/TimeRangeIndicator";
import Navigation from "../components/Navigation";
import WelcomeModal from "../components/WelcomeModal";
import { Link } from "react-router-dom";

function MapPage() {
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [kelpStats, setKelpStats] = useState({ min: 0, max: 0 });
  const [selectedHexagon, setSelectedHexagon] = useState(null);
  const [selectedDronePolygon, setSelectedDronePolygon] = useState(null);
  const [selectedACOPolygon, setSelectedACOPolygon] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarType, setSidebarType] = useState(null); // 'hexagon', 'drone', 'aco', or 'region'
  const [droneKelpData, setDroneKelpData] = useState(null);
  const [acoKelpData, setACOKelpData] = useState(null);
  const [selectedYear, setSelectedYear] = useState(2023); // Default year within all data ranges
  const [overallMaxKelp, setOverallMaxKelp] = useState(0); // Add this state
  const [selectedDataSource, setSelectedDataSource] = useState("satellite"); // Track selected data source
  const [droneMaxKelp, setDroneMaxKelp] = useState(0); // Add drone max
  const [acoMaxKelp, setACOMaxKelp] = useState(0); // Add ACO max
  const [regionMaxKelp, setRegionMaxKelp] = useState(0); // Add region max
  const [sentinelMaxKelp, setSentinelMaxKelp] = useState(0); // Add sentinel max
  const [currentZoom, setCurrentZoom] = useState(10); // Track current map zoom level
  const [selectedAggregation, setSelectedAggregation] = useState("hexagons"); // Track aggregation type
  const [isTimeSliderPlaying, setIsTimeSliderPlaying] = useState(false); // Track if time slider is playing
  const mapRef = useRef(null);
  const layerVisibilityHandlerRef = useRef(null);
  const dataTypeToggleRef = useRef(null);
  const aggregationHandlerRef = useRef(null);
  const extentVisibilityHandlerRef = useRef(null);

  // Calculate appropriate stats based on selected data source and aggregation
  const getAdjustedStats = () => {
    switch (selectedDataSource) {
      case "drone":
        return { min: 0, max: droneMaxKelp };
      case "aco":
        return { min: 0, max: acoMaxKelp };
      case "sentinel":
        return { min: 0, max: sentinelMaxKelp };
      case "satellite":
      default:
        // For satellite, use region max if regions aggregation is selected
        if (selectedAggregation === "regions") {
          return { min: 0, max: regionMaxKelp };
        }
        return kelpStats;
    }
  };

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative" }}>
      {/* Welcome Modal */}
      <WelcomeModal />

      {/* Header with Navigation */}
      <header className="map-header">
        <div className="header-content">
          <Link to="/" className="logo">
            KelpExplorer
          </Link>
          <Navigation />
        </div>
      </header>

      {/* Left Sidebar */}
      <LeftSidebar
        mapRef={mapRef}
        selectedYear={selectedYear}
        kelpStats={getAdjustedStats()}
        selectedDataSource={selectedDataSource}
        selectedAggregation={selectedAggregation}
        currentZoom={currentZoom}
        dataTypeToggleRef={dataTypeToggleRef}
        layerVisibilityHandlerRef={layerVisibilityHandlerRef}
        aggregationHandlerRef={aggregationHandlerRef}
        setSelectedDataSource={setSelectedDataSource}
        setSelectedHexagon={setSelectedHexagon}
        setSelectedDronePolygon={setSelectedDronePolygon}
        setSelectedACOPolygon={setSelectedACOPolygon}
        setSelectedRegion={setSelectedRegion}
        setShowSidebar={setShowSidebar}
        onExtentVisibilityChange={(visible, dataSource) => {
          if (extentVisibilityHandlerRef.current) {
            extentVisibilityHandlerRef.current(visible, dataSource);
          }
        }}
      />

      {/* BottomBar for time series plot */}
      <BottomBar
        showSidebar={showSidebar}
        sidebarType={sidebarType}
        selectedHexagon={selectedHexagon}
        selectedDronePolygon={selectedDronePolygon}
        selectedACOPolygon={selectedACOPolygon}
        selectedRegion={selectedRegion}
        droneKelpData={droneKelpData}
        acoKelpData={acoKelpData}
        setShowSidebar={setShowSidebar}
        mapRef={mapRef}
        selectedYear={selectedYear}
        overallMaxKelp={overallMaxKelp}
        droneMaxKelp={droneMaxKelp}
        acoMaxKelp={acoMaxKelp}
        regionMaxKelp={regionMaxKelp}
        sentinelMaxKelp={sentinelMaxKelp}
      />

      {/* Time Range Indicator - hidden when charts are open */}
      {mapLoaded && (
        <TimeRangeIndicator
          selectedDataSource={selectedDataSource}
          showSidebar={showSidebar}
        />
      )}

      {/* Time Slider */}
      {mapLoaded && (
        <TimeSlider
          mapRef={mapRef}
          droneKelpData={droneKelpData}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          overallMaxKelp={overallMaxKelp}
          selectedDataSource={selectedDataSource}
          onPlayingChange={setIsTimeSliderPlaying}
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
        setSelectedRegion={setSelectedRegion}
        setSidebarType={setSidebarType}
        setShowSidebar={setShowSidebar}
        showSidebar={showSidebar}
        setDroneKelpData={setDroneKelpData}
        setACOKelpData={setACOKelpData}
        selectedYear={selectedYear}
        setOverallMaxKelp={setOverallMaxKelp}
        onLayerVisibilityChange={layerVisibilityHandlerRef}
        onAggregationChange={aggregationHandlerRef}
        onExtentVisibilityChange={extentVisibilityHandlerRef}
        setDroneMaxKelp={setDroneMaxKelp}
        setACOMaxKelp={setACOMaxKelp}
        setRegionMaxKelp={setRegionMaxKelp}
        setSentinelMaxKelp={setSentinelMaxKelp}
        setCurrentZoom={setCurrentZoom}
        setSelectedAggregation={setSelectedAggregation}
        isTimeSliderPlaying={isTimeSliderPlaying}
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
