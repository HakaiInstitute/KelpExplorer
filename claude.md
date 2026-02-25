# Kelp Explorer - Claude Context

## Project Overview
Interactive map visualization of kelp forest data across different scales (coastal/satellite, regional, and local drone/ACO surveys) from 1985-2024.

## Tech Stack
- React + Vite
- Mapbox GL JS for mapping
- @mapbox/mapbox-gl-draw for AOI polygon drawing/editing
- Material-UI (MUI) for components
- D3 for color scales and charts (Viridis for map, species colors for charts)
- @turf/bbox and @turf/boolean-intersects for spatial analysis

## Key Components

### Map Component (`src/components/Map.jsx`)
- Main map initialization and layer management
- Handles three data types: satellite (coastal), drone (local), ACO (local)
- Supports two aggregation types: hexagons and DFO regions
- Color scales applied via `createColorSteps()` with dataType parameter
- Integrates MapboxDraw for AOI polygon drawing/editing (props: `drawMode`, `drawRef`, `onDrawComplete`, `onDrawUpdate`, `onDrawDelete`)
- AOI static layer skipped when `drawMode === "draw" || drawMode === "edit"` to avoid conflict with MapboxDraw layers

### Color Scale (`src/utils/colorScale.js`)
- Uses reversed Viridis scale (yellow = low, purple = high)
- Different transformations by data type:
  - Satellite/coastal: `Math.pow(reversed, 10)` - aggressive compression for huge value range
  - Drone/ACO/Regions: `Math.pow(reversed, 0.5)` - square root for even distribution
- White = 0 m², yellow starts at fractional pixel values
- Values in pixels internally, converted to m² for display (1 pixel = 900m²)

### Legend (`src/components/Legend.jsx`)
- Dynamic gradient bar matching map color scale
- Shows appropriate max values per data type
- Different scales for satellite hexagons vs regions/drone/ACO
- Checkbox control to show/hide kelp extent boundary layers (default: unchecked/hidden)
- Displays extent date ranges: satellite (1985-2023), drone (2015-2024), ACO (2020-2024)

### Sidebars & Panels
- **LeftSidebar**: Data type toggle, aggregation toggle, legend with extent boundary control, AOI upload/draw buttons
- **BottomBar**: Detail panels for selected hexagons/regions, trend analysis with linear regression
  - Displays R², p-value, slope (m²/yr), and trend direction (Increasing/Decreasing)
  - Slope values and increasing trends use blue (#3b82f6), decreasing use red (#ef4444)
  - Does NOT handle AOI — returns null when `sidebarType === "aoi"`
  - Note: dead comparison-feature code still present (disabled useEffects, functions, state, JSX) — pending cleanup
- **AOIRightPanel** (`src/components/AOIRightPanel.jsx`): Right-side slide-in panel (600px wide) for AOI analysis
  - Shows 4 AOIDataSection components (Landsat, Sentinel, Drone, ACO) with mini-maps and charts
  - Fixed position, z-index 1001, slides in/out with CSS transition
- **AOIDrawToolbar** (`src/components/AOIDrawToolbar.jsx`): Floating toolbar (top-right) for draw/edit/delete/done
- **AOIDataSection** (`src/components/AOIDataSection.jsx`): Reusable section showing one data source's mini-map + chart + trend info

### Charts (`src/components/charts/`)
- **SpeciesTimeSeriesChart**: Shared chart component for drone/ACO data with grouped bars by species
  - Uses distinct species colors (not viridis): red (#ef4444), blue (#3b82f6), green (#10b981), orange (#f59e0b)
  - Shows species legend below chart for drone/ACO data
  - Pattern intentionally differs from satellite charts to show species breakdown
- **HexagonChart/SubareasChart**: Satellite data charts with single bars colored by viridis scale (matches hex colors on map)
- **DroneChart/ACOChart**: Wrapper components that use SpeciesTimeSeriesChart
- **AOIComparisonChart**: Used in AOIRightPanel for side-by-side data source comparison
- **LandsatComparisonChart / ACOLandsatComparisonChart**: Comparison charts for overlapping hexagons — **currently unused**, comparison feature was disabled and dead code remains in BottomBar.jsx

## Data Structure
- **Satellite (Landsat)**: Hexagons with `nKelp_Sum_YYYY` properties (pixels, 1985-2024)
- **Sentinel**: Hexagons with `nKelp_Sum_YYYY` properties (pixels, 2020-2024)
- **Drone**: Hexagons with `nKelp_Sum_YYYY_Macro/Nereo/Mixed` properties (m², 2015-2025)
- **ACO (Airplane)**: Hexagons with `nKelp_Sum_YYYY_Macro/Nereo` properties (m², 2020-2024)
- **DFO Regions**: Polygons with `nKelp_Sum_YYYY` properties (pixels)
- **Conversion**: 1 pixel = 900 m² (30m x 30m Landsat resolution)

## Map Layers
- **Hexagon layers**: `kelp-hexagons-fill`, `sentinel-hexagons-fill`, `drone-hexagons-fill`, `aco-hexagons-fill`
- **Region layers**: `dfo-regions-fill` (DFO management areas, alternative to satellite hexagons)
- **Extent layers**: `kelp-extent-outline`, `drone-extent-outline`, `aco-extent-outline`
  - Show max extent boundaries across all years
  - Controlled by Legend checkbox (default: hidden)
  - Independent of data source visibility
- **AOI layer**: `aoi-polygon-fill`, `aoi-polygon-outline` — static display of uploaded/drawn AOI polygon
  - Removed when MapboxDraw is active (draw/edit mode) to avoid duplication

## State Management Patterns
- **Layer visibility**: Callback refs pattern via `onLayerVisibilityChange`, `onAggregationChange`, `onExtentVisibilityChange`
- **Feature selection**: Feature state API for hover/selection highlighting
- **Year changes**: Update paint properties dynamically without recreating layers
- **AOI state**: `aoiGeojson`, `aoiAnalysis`, `aoiLoading` in MapPage; `drawMode` (null|'draw'|'edit') and `drawRef` for MapboxDraw
- **AOI panel**: `isAoiPanelOpen` derived from `showSidebar && sidebarType === "aoi"`; dims map overlay + TimeSlider when open

## Common Development Tasks

### Adjusting Color Scales
1. Edit `src/utils/colorScale.js`:
   - Modify power transformation in `kelpColorScale()` function
   - Update threshold values in `createColorSteps()`
   - dataTypes: 'satellite', 'drone', 'aco', 'regions', 'sentinel'
2. Update Legend gradient if needed (`src/components/Legend.jsx`)

### Adding New Layers
1. Load data in `src/hooks/useKelpData.js`
2. Add source and layers in `Map.jsx` dataready event handler
3. Create event handlers using `createLayerEventHandlers()` in `src/utils/mapEventHandlers.js`
4. Add visibility toggle in `DataTypeToggle.jsx`
5. Update state management in `MapPage.jsx` if needed

### Adding New Map Controls
- Use callback ref pattern through MapPage → component hierarchy
- Store handler refs in MapPage, expose via useEffect in Map component
- See extent visibility control as reference implementation

## File Locations
- Map: `src/components/Map.jsx`
- Color utilities: `src/utils/colorScale.js`
- Legend: `src/components/Legend.jsx`
- Left sidebar: `src/components/LeftSidebar.jsx`
- Bottom bar: `src/components/BottomBar.jsx`
- AOI right panel: `src/components/AOIRightPanel.jsx`
- AOI data section: `src/components/AOIDataSection.jsx`
- AOI draw toolbar: `src/components/AOIDrawToolbar.jsx`
- AOI mini-maps: `src/components/charts/AOIMiniMap.jsx`
- AOI spatial analysis: `src/utils/aoiAnalysis.js`
- Charts: `src/components/charts/` (SpeciesTimeSeriesChart, HexagonChart, DroneChart, ACOChart, AOISummaryChart, etc.)
- Data hooks: `src/hooks/useKelpData.js`
- Map event handlers: `src/utils/mapEventHandlers.js`

## Important Conventions
- **Always pass correct `dataType`** parameter to color scale functions
- **Color scales**: Work with normalized values (0-1) internally, then convert to pixel thresholds
- **Data values**: Mapbox uses pixel values for thresholds, UI displays m²
- **Feature states**: Used for hover/selection highlighting (`hover: true/false`, `selected: true/false`)
- **Year changes**: Update paint properties dynamically, don't recreate layers
- **Extent layers**: All default to `visibility: "none"`, controlled only by Legend checkbox
- **Trend colors**: Blue (#3b82f6) for positive/increasing, red (#ef4444) for negative/decreasing
  - Avoids confusion with viridis scale (yellow-green-cyan-blue-purple)
- **Chart color patterns**:
  - Satellite (Landsat/Sentinel): Single bars colored by viridis scale matching hex colors on map
  - Drone/ACO: Grouped bars with species-specific colors (red, blue, green, orange) - intentionally breaks viridis pattern to show species breakdown

## Z-Index Layering
- Map: 0 (base)
- Dimmed overlay: 998 (when AOI panel open)
- BottomBar: 999
- LeftSidebar / AOIDrawToolbar / TimeSlider: 1000
- AOIRightPanel: 1001
- Error display: 1002

## Data Flow
```
MapPage (state container)
  ↓
Map.jsx (Mapbox initialization, layer setup, MapboxDraw)
  ↓
useKelpData hook (data loading)
  ↓
mapEventHandlers.js (hover, click, popup handlers)

MapPage (callback refs)
  ↓
LeftSidebar → Legend → onExtentVisibilityChange
  ↓
Map.jsx (layer visibility control)

AOI Flow:
LeftSidebar (upload/draw) → MapPage (aoiGeojson state)
  ↓                              ↓
Map.jsx (AOI layer / MapboxDraw)  aoiAnalysis.js (spatial analysis)
                                   ↓
                              AOIRightPanel → AOIDataSection × 4
                                               ↓
                                         AOIMiniMap + AOISummaryChart
```
