import { Box } from '@mui/material';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import AOIDrawToolbar from '../components/AOIDrawToolbar';
import AOIRightPanel from '../components/AOIRightPanel';
import BottomBar from '../components/BottomBar';
import LeftSidebar from '../components/LeftSidebar';
import Map from '../components/Map';
import TimeSlider from '../components/TimeSlider';
import { useDevice } from '../hooks/useDevice';
import { useKelpData } from '../hooks/useKelpData';
import { useTimeSelection } from '../hooks/useTimeSelection';
import { analyzeAOI } from '../utils/aoiAnalysis';
import { DATASETS, LOADED_DATASETS } from '../utils/dataSources';
import { MAP_MODES, resolveMapMode, urlMapMode } from '../utils/mapModes';
import { applyMapUrlState, parseMapUrlState } from '../utils/urlState';

/**
 * @param {Object} props
 * @param {boolean} [props.active] False while another page is shown; the page stays
 *   mounted so the map survives, but leaves the URL alone
 */
function MapPage({ active = true }) {
  const [searchParams, setSearchParams] = useSearchParams();
  // Only the query string the page opened with seeds state; later edits flow the
  // other way, from state into the URL
  const [initialUrlState] = useState(() => parseMapUrlState(searchParams));

  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [selection, setSelection] = useState(null); // { key, properties } of the clicked feature
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarType, setSidebarType] = useState(null); // A dataset id, or 'aoi'
  const [selectedDataSource, setSelectedDataSource] = useState(initialUrlState.dataSource); // Track selected data source
  const [maxKelp, setMaxKelp] = useState({}); // Colour-scale max (m²) per dataset
  const [mapView, setMapView] = useState(initialUrlState.view); // Center/zoom, updated when a pan or zoom settles
  const [extentVisible, setExtentVisible] = useState(initialUrlState.extentVisible); // Kelp footprint layer toggle
  const [searchedVisible, setSearchedVisible] = useState(initialUrlState.searchedVisible); // Searched areas toggle, on by default
  const [isTimeSliderPlaying, setIsTimeSliderPlaying] = useState(false); // Track if time slider is playing
  const [aoiGeojson, setAoiGeojson] = useState(null); // Uploaded AOI polygon
  const [aoiResult, setAoiResult] = useState(null); // { geojson, datasets, analysis } last computed
  const [chosenDrawMode, setDrawMode] = useState(null); // null | 'draw' | 'edit'
  const [mapMode, setMapMode] = useState(initialUrlState.mapMode); // A MAP_MODES id
  // Coverage is the fallback until the GeoJSON loads, then derived from it
  const { datasets, searched, dataYears, error: dataError } = useKelpData();
  const { isMobile, isTouch } = useDevice();
  // Phones have no draw toolbar, so narrowing the window mid-draw leaves draw mode
  const drawMode = isMobile ? null : chosenDrawMode;
  const dataReady = LOADED_DATASETS.every((key) => datasets[key]);
  const mapRef = useRef(null);
  const drawRef = useRef(null); // MapboxDraw instance

  // Derived state
  const isAoiPanelOpen = showSidebar && sidebarType === 'aoi';
  // The previous analysis stays up while a new polygon is analysed
  const aoiActive = Boolean(aoiGeojson && dataReady);
  const aoiAnalysis = aoiActive ? (aoiResult?.analysis ?? null) : null;
  const aoiLoading =
    aoiActive && (aoiResult?.geojson !== aoiGeojson || aoiResult?.datasets !== datasets);
  const shownError = mapError ?? (dataError && `Failed to load kelp data: ${dataError}`);
  // The choice survives a switch to a source without that mode, and comes back
  // with the next source that has it
  const effectiveMapMode = resolveMapMode(
    mapMode,
    selectedDataSource,
    dataYears[selectedDataSource]
  );
  // Likewise the year and trend range: kept as chosen, resolved for the source shown
  const time = useTimeSelection({
    initialYear: initialUrlState.year,
    initialRange: initialUrlState.trendRange,
    coverage: dataYears[selectedDataSource],
    mode: effectiveMapMode,
  });
  const modeDetail = MAP_MODES[effectiveMapMode].detail({
    trendRange: time.range,
    trendMax: DATASETS[selectedDataSource].trendMax,
    referencePeriod: time.referencePeriod,
  });

  // Keep the query string in step with the map so the URL is always shareable.
  // Writes replace the history entry — panning shouldn't fill up the back button.
  useEffect(() => {
    if (!active) return;
    const next = applyMapUrlState(searchParams, {
      dataSource: selectedDataSource,
      view: mapView,
      year: time.year,
      extentVisible,
      searchedVisible,
      mapMode: urlMapMode(mapMode, effectiveMapMode),
      trendRange: time.chosenRange,
    });
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [
    selectedDataSource,
    mapView,
    time.year,
    extentVisible,
    searchedVisible,
    mapMode,
    effectiveMapMode,
    time.chosenRange,
    searchParams,
    setSearchParams,
    active,
  ]);

  // The map can't measure its container while hidden
  useEffect(() => {
    if (active) mapRef.current?.resize();
  }, [active]);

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
    if (!aoiActive) return;
    // Use setTimeout to avoid blocking the UI during spatial computation
    const timer = setTimeout(() => {
      const analysis = analyzeAOI(aoiGeojson, datasets, dataYears);
      setAoiResult({ geojson: aoiGeojson, datasets, analysis });
    }, 0);
    return () => clearTimeout(timer);
  }, [aoiActive, aoiGeojson, datasets, dataYears]);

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
    <div style={{ width: '100vw', height: 'var(--viewport-height)', position: 'relative' }}>
      {/* Left Sidebar */}
      <LeftSidebar
        selectedYear={time.year}
        maxKelp={maxKelp[selectedDataSource]}
        selectedDataSource={selectedDataSource}
        onDataSourceChange={handleDataSourceChange}
        extentVisible={extentVisible}
        onExtentVisibilityChange={setExtentVisible}
        aoiGeojson={aoiGeojson}
        setAoiGeojson={handleAoiGeojsonChange}
        onStartDraw={handleStartDraw}
        yearCoverage={dataYears[selectedDataSource]}
        mapMode={effectiveMapMode}
        onMapModeChange={setMapMode}
        trendMax={DATASETS[selectedDataSource].trendMax}
        trendRange={time.range}
        referencePeriod={time.referencePeriod}
        hasSearched={Boolean(searched[selectedDataSource]?.features.length)}
        searchedVisible={searchedVisible}
        onSearchedVisibilityChange={setSearchedVisible}
      />

      {/* BottomBar for time series plot (non-AOI panels) */}
      <BottomBar
        showSidebar={showSidebar}
        sidebarType={sidebarType}
        selection={selection}
        setShowSidebar={setShowSidebar}
        selectedYear={time.year}
        maxKelp={maxKelp}
        dataYears={dataYears}
        trendRange={modeDetail.trendRange}
        trendMax={modeDetail.trendMax}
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
            // Below the mobile top bar and legend strip
            top: isMobile ? 'var(--mobile-map-top)' : 62,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1000,
            maxWidth: 'calc(100vw - 32px)',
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
              whiteSpace: isMobile ? 'normal' : 'nowrap',
            }}
          >
            {isTouch ? 'Tap' : 'Click'} the polygon to open the analysis report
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
        selectedYear={time.year}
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
          selectedYear={time.year}
          setSelectedYear={time.setYear}
          selectedDataSource={selectedDataSource}
          onPlayingChange={setIsTimeSliderPlaying}
          dimmed={isAoiPanelOpen}
          yearCoverage={time.yearCoverage}
          sliderKind={time.sliderKind}
          trendRange={time.range}
          setTrendRange={time.setRange}
        />
      )}

      {/* Map container */}
      <Map
        mapRef={mapRef}
        setMapLoaded={setMapLoaded}
        setMapError={setMapError}
        datasets={datasets}
        searched={searched}
        dataYears={dataYears}
        setSelection={setSelection}
        setSidebarType={setSidebarType}
        setShowSidebar={setShowSidebar}
        showSidebar={showSidebar}
        selectedYear={time.year}
        dataSource={selectedDataSource}
        extentVisible={extentVisible}
        searchedVisible={searchedVisible}
        mapMode={effectiveMapMode}
        trendRange={time.chosenRange}
        setMaxKelp={handleMaxKelp}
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
      />

      {/* Error display */}
      {shownError && (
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
          <p style={{ margin: 0 }}>{shownError}</p>
        </div>
      )}
    </div>
  );
}

MapPage.propTypes = {
  active: PropTypes.bool,
};

export default MapPage;
