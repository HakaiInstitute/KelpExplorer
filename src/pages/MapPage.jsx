import { useState, useRef, useEffect } from "react";
import { Box } from "@mui/material";
import Map from "../components/Map";
import LeftSidebar from "../components/LeftSidebar";
import BottomBar from "../components/BottomBar";
import TimeSlider from "../components/TimeSlider";
import TimeRangeIndicator from "../components/TimeRangeIndicator";
import Navigation from "../components/Navigation";
import AOIRightPanel from "../components/AOIRightPanel";
import AOIDrawToolbar from "../components/AOIDrawToolbar";
import WelcomeModal from "../components/WelcomeModal";
import { Link } from "react-router-dom";
import { analyzeAOI } from "../utils/aoiAnalysis";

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
  const [planetMaxKelp, setPlanetMaxKelp] = useState(0); // Add planet max
  const [currentZoom, setCurrentZoom] = useState(10); // Track current map zoom level
  const [selectedAggregation, setSelectedAggregation] = useState("hexagons"); // Track aggregation type
  const [isTimeSliderPlaying, setIsTimeSliderPlaying] = useState(false); // Track if time slider is playing
  const [aoiGeojson, setAoiGeojson] = useState(null); // Uploaded AOI polygon
  const [aoiAnalysis, setAoiAnalysis] = useState(null); // Computed AOI analysis results
  const [aoiLoading, setAoiLoading] = useState(false); // Loading state for AOI analysis
  const [drawMode, setDrawMode] = useState(null); // null | 'draw' | 'edit'
  const rawDataRef = useRef(null); // Raw GeoJSON datasets from Map
  const mapRef = useRef(null);
  const drawRef = useRef(null); // MapboxDraw instance
  const layerVisibilityHandlerRef = useRef(null);
  const dataTypeToggleRef = useRef(null);
  const aggregationHandlerRef = useRef(null);
  const extentVisibilityHandlerRef = useRef(null);

  // Derived state
  const isAoiPanelOpen = showSidebar && sidebarType === "aoi";

  // Run AOI analysis when aoiGeojson changes
  useEffect(() => {
    if (!aoiGeojson || !rawDataRef.current) {
      setAoiAnalysis(null);
      return;
    }
    setAoiLoading(true);
    // Use setTimeout to avoid blocking the UI during spatial computation
    const timer = setTimeout(() => {
      const result = analyzeAOI(aoiGeojson, rawDataRef.current);
      setAoiAnalysis(result);
      setAoiLoading(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [aoiGeojson]);

  // Draw callbacks
  const handleDrawComplete = (geojson) => {
    setAoiGeojson(geojson);
    setDrawMode(null);
    setSidebarType("aoi");
    setShowSidebar(true);
  };

  const handleDrawUpdate = (geojson) => {
    setAoiGeojson(geojson);
  };

  const handleDrawDelete = () => {
    setAoiGeojson(null);
    setAoiAnalysis(null);
    setDrawMode(null);
    if (sidebarType === "aoi") {
      setShowSidebar(false);
      setSidebarType(null);
    }
  };

  const handleStartDraw = () => {
    setDrawMode("draw");
    // Close any open sidebar while drawing
    if (showSidebar) {
      setShowSidebar(false);
    }
  };

  const handleAoiPanelClose = () => {
    setShowSidebar(false);
    setSidebarType(null);
  };

  // Calculate appropriate stats based on selected data source and aggregation
  const getAdjustedStats = () => {
    switch (selectedDataSource) {
      case "drone":
        return { min: 0, max: droneMaxKelp };
      case "aco":
        return { min: 0, max: acoMaxKelp };
      case "sentinel":
        return { min: 0, max: sentinelMaxKelp };
      case "planet":
        return { min: 0, max: planetMaxKelp };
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
        selectedYear={selectedYear}
        kelpStats={getAdjustedStats()}
        selectedDataSource={selectedDataSource}
        selectedAggregation={selectedAggregation}
        currentZoom={currentZoom}
        dataTypeToggleRef={dataTypeToggleRef}
        layerVisibilityHandlerRef={layerVisibilityHandlerRef}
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
        aoiGeojson={aoiGeojson}
        setAoiGeojson={setAoiGeojson}
        onStartDraw={handleStartDraw}
      />

      {/* BottomBar for time series plot (non-AOI panels) */}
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
        planetMaxKelp={planetMaxKelp}
      />

      {/* Dimmed overlay when AOI panel is open */}
      <Box
        sx={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          backgroundColor: "rgba(0, 0, 0, 0.3)",
          zIndex: 998,
          opacity: isAoiPanelOpen ? 1 : 0,
          pointerEvents: isAoiPanelOpen ? "auto" : "none",
          transition: "opacity 0.3s ease-in-out",
        }}
        onClick={handleAoiPanelClose}
      />

      {/* AOI Right Panel */}
      <AOIRightPanel
        isOpen={isAoiPanelOpen}
        onClose={handleAoiPanelClose}
        aoiAnalysis={aoiAnalysis}
        aoiLoading={aoiLoading}
        aoiGeojson={aoiGeojson}
        selectedYear={selectedYear}
      />

      {/* AOI Draw Toolbar */}
      <AOIDrawToolbar
        drawMode={drawMode}
        setDrawMode={setDrawMode}
        aoiGeojson={aoiGeojson}
        onDelete={handleDrawDelete}
        onDone={() => {
          setDrawMode(null);
          if (aoiGeojson) {
            setSidebarType("aoi");
            setShowSidebar(true);
          }
        }}
      />

      {/* Time Range Indicator - hidden when charts are open */}
      {mapLoaded && (
        <TimeRangeIndicator
          selectedDataSource={selectedDataSource}
          showSidebar={showSidebar}
        />
      )}

      {/* Time Slider — dimmed when AOI panel is open */}
      {mapLoaded && (
        <TimeSlider
          mapRef={mapRef}
          droneKelpData={droneKelpData}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          overallMaxKelp={overallMaxKelp}
          selectedDataSource={selectedDataSource}
          onPlayingChange={setIsTimeSliderPlaying}
          dimmed={isAoiPanelOpen}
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
        setPlanetMaxKelp={setPlanetMaxKelp}
        setCurrentZoom={setCurrentZoom}
        setSelectedAggregation={setSelectedAggregation}
        isTimeSliderPlaying={isTimeSliderPlaying}
        aoiGeojson={aoiGeojson}
        drawMode={drawMode}
        setDrawMode={setDrawMode}
        drawRef={drawRef}
        onDrawComplete={handleDrawComplete}
        onDrawUpdate={handleDrawUpdate}
        onDrawDelete={handleDrawDelete}
        onRawDataLoaded={(data) => {
          rawDataRef.current = data;
          // Re-trigger AOI analysis if AOI was uploaded before data loaded
          if (aoiGeojson && !aoiAnalysis) {
            setAoiLoading(true);
            setTimeout(() => {
              const result = analyzeAOI(aoiGeojson, data);
              setAoiAnalysis(result);
              setAoiLoading(false);
            }, 0);
          }
        }}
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
