import { Box } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import AOIDrawToolbar from '../components/AOIDrawToolbar';
import AOIRightPanel from '../components/AOIRightPanel';
import BottomBar from '../components/BottomBar';
import LeftSidebar from '../components/LeftSidebar';
import Map from '../components/Map';
import TimeRangeIndicator from '../components/TimeRangeIndicator';
import TimeSlider from '../components/TimeSlider';
import { analyzeAOI } from '../utils/aoiAnalysis';
import { applyMapUrlState, DEFAULT_VIEW, parseMapUrlState } from '../utils/urlState';

function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // Only the query string the page opened with seeds state; later edits flow the
  // other way, from state into the URL
  const [initialUrlState] = useState(() => parseMapUrlState(searchParams));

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
  const [selectedYear, setSelectedYear] = useState(initialUrlState.year); // Default year within all data ranges
  const [overallMaxKelp, setOverallMaxKelp] = useState(0); // Add this state
  const [selectedDataSource, setSelectedDataSource] = useState(initialUrlState.dataSource); // Track selected data source
  const [droneMaxKelp, setDroneMaxKelp] = useState(0); // Add drone max
  const [acoMaxKelp, setACOMaxKelp] = useState(0); // Add ACO max
  const [regionMaxKelp, setRegionMaxKelp] = useState(0); // Add region max
  const [sentinelMaxKelp, setSentinelMaxKelp] = useState(0); // Add sentinel max
  const [planetMaxKelp, setPlanetMaxKelp] = useState(0); // Add planet max
  const [currentZoom, setCurrentZoom] = useState(initialUrlState.view?.zoom ?? DEFAULT_VIEW.zoom); // Track current map zoom level
  const [mapView, setMapView] = useState(initialUrlState.view); // Center/zoom, updated when a pan or zoom settles
  const [extentVisible, setExtentVisible] = useState(initialUrlState.extentVisible); // Kelp footprint layer toggle
  const [selectedAggregation, setSelectedAggregation] = useState('hexagons'); // Track aggregation type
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
  const isAoiPanelOpen = showSidebar && sidebarType === 'aoi';

  // Keep the query string in step with the map so the URL is always shareable.
  // Writes replace the history entry — panning shouldn't fill up the back button.
  useEffect(() => {
    const next = applyMapUrlState(searchParams, {
      dataSource: selectedDataSource,
      view: mapView,
      year: selectedYear,
      extentVisible,
    });
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [selectedDataSource, mapView, selectedYear, extentVisible, searchParams, setSearchParams]);

  // Drive the map's extent layers from state rather than straight from the
  // checkbox, so a URL that asks for them applies once the map is ready
  useEffect(() => {
    extentVisibilityHandlerRef.current?.(extentVisible, selectedDataSource);
  }, [extentVisible, selectedDataSource]);

  // Clearing the polygon closes the AOI panel — it would have nothing to report on
  const handleAoiGeojsonChange = (geojson) => {
    setAoiGeojson(geojson);
    if (!geojson && sidebarType === 'aoi') {
      setShowSidebar(false);
      setSidebarType(null);
    }
  };

  // Close whichever panel is open while an AOI is drawn or edited: features
  // can't be selected then, so a detail panel would be stale, and the AOI
  // panel's overlay would swallow clicks meant for the polygon's vertices
  const handleDrawModeChange = (mode) => {
    setDrawMode(mode);
    if (mode === 'draw' || mode === 'edit') {
      setShowSidebar(false);
    }
  };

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
    setSidebarType('aoi');
    setShowSidebar(true);
  };

  const handleDrawUpdate = (geojson) => {
    setAoiGeojson(geojson);
  };

  const handleDrawDelete = () => {
    setAoiGeojson(null);
    setAoiAnalysis(null);
    setDrawMode(null);
    if (sidebarType === 'aoi') {
      setShowSidebar(false);
      setSidebarType(null);
    }
  };

  const handleStartDraw = () => {
    handleDrawModeChange('draw');
  };

  const handleAoiPanelClose = () => {
    setShowSidebar(false);
    setSidebarType(null);
  };

  // Calculate appropriate stats based on selected data source and aggregation
  const getAdjustedStats = () => {
    switch (selectedDataSource) {
      case 'drone':
        return { min: 0, max: droneMaxKelp };
      case 'aco':
        return { min: 0, max: acoMaxKelp };
      case 'sentinel':
        return { min: 0, max: sentinelMaxKelp };
      case 'planet':
        return { min: 0, max: planetMaxKelp };
      case 'landsat':
      default:
        // For Landsat, use region max if regions aggregation is selected
        if (selectedAggregation === 'regions') {
          return { min: 0, max: regionMaxKelp };
        }
        return kelpStats;
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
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
        initialDataSource={initialUrlState.dataSource}
        extentVisible={extentVisible}
        onExtentVisibilityChange={setExtentVisible}
        aoiGeojson={aoiGeojson}
        setAoiGeojson={handleAoiGeojsonChange}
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
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
          zIndex: 998,
          opacity: isAoiPanelOpen ? 1 : 0,
          pointerEvents: isAoiPanelOpen ? 'auto' : 'none',
          transition: 'opacity 0.3s ease-in-out',
        }}
        onClick={handleAoiPanelClose}
      />

      {/* AOI click-to-open hint */}
      {aoiGeojson && !isAoiPanelOpen && !drawMode && (
        <Box
          sx={{
            position: 'fixed',
            top: 62,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1000,
            backgroundColor: 'rgba(15, 23, 42, 0.82)',
            backdropFilter: 'blur(6px)',
            color: 'white',
            borderRadius: '20px',
            px: 2,
            py: 0.75,
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            pointerEvents: 'none',
            animation: 'fadeInDown 0.3s ease',
            '@keyframes fadeInDown': {
              from: { opacity: 0, transform: 'translateX(-50%) translateY(-6px)' },
              to: { opacity: 1, transform: 'translateX(-50%) translateY(0)' },
            },
          }}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 13 13"
            fill="none"
            style={{ flexShrink: 0, opacity: 0.7 }}
          >
            <path
              d="M6.5 1.5C3.74 1.5 1.5 3.74 1.5 6.5S3.74 11.5 6.5 11.5 11.5 9.26 11.5 6.5 9.26 1.5 6.5 1.5z"
              stroke="white"
              strokeWidth="1.1"
            />
            <path d="M6.5 4.5v4M4.5 6.5h4" stroke="white" strokeWidth="1.1" strokeLinecap="round" />
          </svg>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 500,
              letterSpacing: '0.01em',
              whiteSpace: 'nowrap',
            }}
          >
            Click the polygon to open the analysis report
          </span>
        </Box>
      )}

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
        setDrawMode={handleDrawModeChange}
        aoiGeojson={aoiGeojson}
        onDelete={handleDrawDelete}
        onDone={() => {
          setDrawMode(null);
          if (aoiGeojson) {
            setSidebarType('aoi');
            setShowSidebar(true);
          }
        }}
      />

      {/* Time Range Indicator - hidden when charts are open */}
      {mapLoaded && (
        <TimeRangeIndicator selectedDataSource={selectedDataSource} showSidebar={showSidebar} />
      )}

      {/* Time Slider — dimmed when AOI panel is open */}
      {mapLoaded && (
        <TimeSlider
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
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
        onLayerVisibilityChangeRef={layerVisibilityHandlerRef}
        onAggregationChangeRef={aggregationHandlerRef}
        onExtentVisibilityChangeRef={extentVisibilityHandlerRef}
        setDroneMaxKelp={setDroneMaxKelp}
        setACOMaxKelp={setACOMaxKelp}
        setRegionMaxKelp={setRegionMaxKelp}
        setSentinelMaxKelp={setSentinelMaxKelp}
        setPlanetMaxKelp={setPlanetMaxKelp}
        setCurrentZoom={setCurrentZoom}
        setSelectedAggregation={setSelectedAggregation}
        initialDataSource={initialUrlState.dataSource}
        initialView={initialUrlState.view}
        onViewChange={setMapView}
        isTimeSliderPlaying={isTimeSliderPlaying}
        aoiGeojson={aoiGeojson}
        drawMode={drawMode}
        setDrawMode={handleDrawModeChange}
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
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
            zIndex: 1002,
          }}
        >
          <h3 style={{ color: '#ef4444', margin: '0 0 10px 0' }}>Map Error</h3>
          <p style={{ margin: 0 }}>{mapError}</p>
        </div>
      )}
    </div>
  );
}

export default MapPage;
