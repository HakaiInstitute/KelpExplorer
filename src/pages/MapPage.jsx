import { Box } from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import AOIDrawToolbar from '../components/AOIDrawToolbar';
import AOIRightPanel from '../components/AOIRightPanel';
import BottomBar from '../components/BottomBar';
import LeftSidebar from '../components/LeftSidebar';
import Map from '../components/Map';
import TimeSlider from '../components/TimeSlider';
import { analyzeAOI } from '../utils/aoiAnalysis';
import { DEFAULT_DATA_YEARS } from '../utils/dataSources';
import { MAP_MODES, resolveMapMode, urlMapMode } from '../utils/mapModes';
import { resolveTrendRange } from '../utils/trendMap';
import { applyMapUrlState, DEFAULT_VIEW, parseMapUrlState } from '../utils/urlState';

function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // Only the query string the page opened with seeds state; later edits flow the
  // other way, from state into the URL
  const [initialUrlState] = useState(() => parseMapUrlState(searchParams));

  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [selection, setSelection] = useState(null); // { key, properties } of the clicked feature
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarType, setSidebarType] = useState(null); // A dataset id, or 'aoi'
  const [selectedYear, setSelectedYear] = useState(initialUrlState.year); // Default year within all data ranges
  const [selectedDataSource, setSelectedDataSource] = useState(initialUrlState.dataSource); // Track selected data source
  const [maxKelp, setMaxKelp] = useState({}); // Colour-scale max (m²) per dataset
  const [currentZoom, setCurrentZoom] = useState(initialUrlState.view?.zoom ?? DEFAULT_VIEW.zoom); // Track current map zoom level
  const [mapView, setMapView] = useState(initialUrlState.view); // Center/zoom, updated when a pan or zoom settles
  const [extentVisible, setExtentVisible] = useState(initialUrlState.extentVisible); // Kelp footprint layer toggle
  const [isTimeSliderPlaying, setIsTimeSliderPlaying] = useState(false); // Track if time slider is playing
  const [aoiGeojson, setAoiGeojson] = useState(null); // Uploaded AOI polygon
  const [aoiAnalysis, setAoiAnalysis] = useState(null); // Computed AOI analysis results
  const [aoiLoading, setAoiLoading] = useState(false); // Loading state for AOI analysis
  const [drawMode, setDrawMode] = useState(null); // null | 'draw' | 'edit'
  const [mapMode, setMapMode] = useState(initialUrlState.mapMode); // A MAP_MODES id
  const [trendMax, setTrendMax] = useState({}); // Trend colour-scale max (%/yr) per source
  const [trendRange, setTrendRange] = useState(initialUrlState.trendRange); // [start, end] or null = full record
  // Year/species coverage per dataset, derived from the loaded GeoJSON
  const [dataYears, setDataYears] = useState(DEFAULT_DATA_YEARS);
  const rawDataRef = useRef(null); // Raw GeoJSON datasets from Map
  const mapRef = useRef(null);
  const drawRef = useRef(null); // MapboxDraw instance

  // Derived state
  const isAoiPanelOpen = showSidebar && sidebarType === 'aoi';
  // The choice survives a switch to a source without that mode, and comes back
  // with the next source that has it
  const effectiveMapMode = resolveMapMode(
    mapMode,
    selectedDataSource,
    dataYears[selectedDataSource]
  );
  // Likewise the range: kept as chosen, clamped to whichever source is shown
  const activeTrendRange = resolveTrendRange(trendRange, dataYears[selectedDataSource]);
  const modeDetail = MAP_MODES[effectiveMapMode].detail({
    coverage: dataYears[selectedDataSource],
    trendRange: activeTrendRange,
  });

  // Keep the query string in step with the map so the URL is always shareable.
  // Writes replace the history entry — panning shouldn't fill up the back button.
  useEffect(() => {
    const next = applyMapUrlState(searchParams, {
      dataSource: selectedDataSource,
      view: mapView,
      year: selectedYear,
      extentVisible,
      mapMode: urlMapMode(mapMode, effectiveMapMode),
      trendRange,
    });
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [
    selectedDataSource,
    mapView,
    selectedYear,
    extentVisible,
    mapMode,
    effectiveMapMode,
    trendRange,
    searchParams,
    setSearchParams,
  ]);

  const handleTrendMax = useCallback(
    (key, max) => setTrendMax((prev) => ({ ...prev, [key]: max })),
    []
  );

  // The full record is stored as null so it follows the source and stays out of the URL
  const handleTrendRangeChange = useCallback(
    ([start, end]) => {
      const { firstYear, lastYear } = dataYears[selectedDataSource] ?? {};
      setTrendRange(start === firstYear && end === lastYear ? null : [start, end]);
    },
    [dataYears, selectedDataSource]
  );

  const handleMaxKelp = useCallback(
    (key, max) => setMaxKelp((prev) => ({ ...prev, [key]: max })),
    []
  );

  // A new dataset invalidates whatever was selected in the old one
  const handleDataSourceChange = (key) => {
    setSelectedDataSource(key);
    setSelection(null);
    setShowSidebar(false);
  };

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
      const result = analyzeAOI(aoiGeojson, rawDataRef.current, dataYears);
      setAoiAnalysis(result);
      setAoiLoading(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [aoiGeojson, dataYears]);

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

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      {/* Left Sidebar */}
      <LeftSidebar
        selectedYear={selectedYear}
        maxKelp={maxKelp[selectedDataSource]}
        selectedDataSource={selectedDataSource}
        currentZoom={currentZoom}
        onDataSourceChange={handleDataSourceChange}
        extentVisible={extentVisible}
        onExtentVisibilityChange={setExtentVisible}
        aoiGeojson={aoiGeojson}
        setAoiGeojson={handleAoiGeojsonChange}
        onStartDraw={handleStartDraw}
        yearCoverage={dataYears[selectedDataSource]}
        mapMode={effectiveMapMode}
        onMapModeChange={setMapMode}
        trendMax={trendMax[selectedDataSource]}
        trendRange={activeTrendRange}
      />

      {/* BottomBar for time series plot (non-AOI panels) */}
      <BottomBar
        showSidebar={showSidebar}
        sidebarType={sidebarType}
        selection={selection}
        setShowSidebar={setShowSidebar}
        selectedYear={selectedYear}
        maxKelp={maxKelp}
        dataYears={dataYears}
        trendRange={modeDetail.trendRange}
        referencePeriod={modeDetail.referencePeriod}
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
        dataYears={dataYears}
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

      {/* Time Slider — dimmed when AOI panel is open */}
      {mapLoaded && (
        <TimeSlider
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          selectedDataSource={selectedDataSource}
          onPlayingChange={setIsTimeSliderPlaying}
          dimmed={isAoiPanelOpen}
          yearCoverage={dataYears[selectedDataSource]}
          mapMode={effectiveMapMode}
          trendRange={activeTrendRange}
          setTrendRange={handleTrendRangeChange}
        />
      )}

      {/* Map container */}
      <Map
        mapRef={mapRef}
        setMapLoaded={setMapLoaded}
        setMapError={setMapError}
        setSelection={setSelection}
        setSidebarType={setSidebarType}
        setShowSidebar={setShowSidebar}
        showSidebar={showSidebar}
        selectedYear={selectedYear}
        dataSource={selectedDataSource}
        extentVisible={extentVisible}
        mapMode={effectiveMapMode}
        trendRange={trendRange}
        setTrendMax={handleTrendMax}
        setMaxKelp={handleMaxKelp}
        setCurrentZoom={setCurrentZoom}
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
        onRawDataLoaded={(data, loadedYears) => {
          rawDataRef.current = data;
          // Always a fresh object, so the AOI effect re-runs and picks up data
          // that landed after the polygon did
          setDataYears(loadedYears ?? { ...DEFAULT_DATA_YEARS });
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
            background: 'var(--surface)',
            color: 'var(--ink-1)',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
            zIndex: 1002,
          }}
        >
          <h3 style={{ color: 'var(--danger)', margin: '0 0 10px 0' }}>Map Error</h3>
          <p style={{ margin: 0 }}>{mapError}</p>
        </div>
      )}
    </div>
  );
}

export default MapPage;
