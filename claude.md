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
- Handles five data types: landsat (coastal), sentinel (coastal), planet (coastal), drone (local), ACO (local)
- Supports two aggregation types: hexagons and DFO regions
- Color scales applied via `createColorSteps()` with dataType parameter
- Integrates MapboxDraw for AOI polygon drawing/editing (props: `drawMode`, `drawRef`, `onDrawComplete`, `onDrawUpdate`, `onDrawDelete`)
- AOI static layer skipped when `drawMode === "draw" || drawMode === "edit"` to avoid conflict with MapboxDraw layers

### Color Scale (`src/utils/colorScale.js`)

- Uses reversed Viridis scale (yellow = low, purple = high)
- `kelpColorScale()` samples Viridis at `Math.pow(reversed, power)`, where `power`
  comes from `COLOR_SCALE_POWERS` — one exponent per data type; 1 is linear,
  higher pulls the low end apart. Scale max is `computeSigmaClippedMax()` at 3σ.
  `scripts/fit-color-powers.mjs` reports how each exponent spreads each dataset
- `normalizedValueAtColorPosition()` inverts the transform; the Legend uses it to
  place tick labels on a bar drawn as an even Viridis ramp
- White = 0 m², yellow starts at fractional pixel values
- Values in pixels internally, converted to m² for display (1 pixel = 900m²)
- Scale max is sigma-clipped (mean + N SD) via `computeSigmaClippedMax()`, so the top bucket is open-ended

### Viewport Color Scaling (`src/utils/viewportScale.js`)

- Rescales every source's colour ramp to the features in the current viewport, so the colour range is spent on what the user is looking at
- `buildViewportIndex(features, config)` indexes each feature once as `{ bbox, values }`, where `values` are that feature's positive totals across all years; `maxInBounds(index, bounds)` sigma-clips over the features whose bbox intersects the view (pass `null` bounds for the whole dataset)
- `config` is `{ firstYear, lastYear, suffixes }`, built by `indexSource()` in Map.jsx from the `SINGLE_VALUE_SOURCES` / `SPECIES_SOURCES` entry — those tables stay the only place year ranges and species columns are defined
- Max is taken across **all years**, so colours stay fixed while scrubbing the time slider; only panning/zooming rescales
- A view containing no kelp falls back to the dataset-wide max rather than rescaling to nothing
- Controlled by the Legend's "Scale colours to view" checkbox (default: checked) → `autoScaleToViewport` in MapPage

### Legend (`src/components/Legend.jsx`)

- Dynamic gradient bar matching map color scale
- Shows appropriate max values per data type
- Different scales for landsat hexagons vs regions/drone/ACO
- Checkbox control to show/hide kelp extent boundary layers (default: unchecked/hidden)
- Checkbox control for viewport colour scaling (default: checked) — `onAutoScaleChange`
- Displays extent date ranges: landsat (1985-2023), drone (2015-2024), ACO (2020-2024)

### Sidebars & Panels

- **LeftSidebar**: Data type toggle (MUI Select dropdown: Landsat/Sentinel/Planet/Aircraft/Drone), legend with extent boundary control, AOI upload/draw buttons
- **BottomBar**: Detail panels for selected hexagons/regions, trend analysis with linear regression
  - Displays R², p-value, slope (m²/yr), and trend direction (Increasing/Decreasing)
  - Slope values and increasing trends use blue (#3b82f6), decreasing use red (#ef4444)
  - Does NOT handle AOI — returns null when `sidebarType === "aoi"`
  - Uses extracted `SpeciesSummaryHeader` component for shared drone/ACO species trend display
  - Uses extracted `InsufficientDataLabel` component for missing data indicators
- **AOIRightPanel** (`src/components/AOIRightPanel.jsx`): Right-side slide-in panel (600px wide) for AOI analysis
  - Shows 5 AOIDataSection components (Landsat, Sentinel, Planet, Drone, ACO) with mini-maps and charts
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
- **AOIComparisonChart**: Used in AOIRightPanel for multi-source comparison; supports zoom/pan (d3.zoom, x-axis only) with synced zoom between comparison and percent-cover charts via `zoomTransform`/`onZoomChange` props
- **AOIPercentCoverChart**: Normalized % cover chart; also zoomable with synced zoom to AOIComparisonChart

## Data Structure

- **Satellite (Landsat)**: Hexagons with `nKelp_Sum_YYYY` properties (pre-scaled to m², 1985-2024)
- **Sentinel**: Hexagons with `nKelp_Sum_YYYY` properties (pre-scaled to m², 2020-2024)
- **Planet**: 1km hexagons with `nKelp_Sum_YYYY` properties (pre-scaled to m², 2021-2025), file: `Planet_Kelp_1kmHex_20260520.json`
- **Drone**: Hexagons with `nKelp_Sum_YYYY_Macro/Nereo/Mixed` properties (m², 2015-2025)
- **ACO (Airplane)**: Hexagons with `nKelp_Sum_YYYY_Macro/Nereo` properties (m², 2020-2024)
- **DFO Regions**: Polygons with `nKelp_Sum_YYYY` properties (pixels, need 900× conversion)
- **Conversion**: All hexagon sources are pre-scaled to m² in JSON. Only DFO regions remain in pixels (1 pixel = 900 m²)

## Map Layers

Layer ids are derived from the source id — every source owns `<sourceId>-fill`,
`<sourceId>-outline`, `<sourceId>-selected` and optionally `<sourceId>-labels`.
Sources are declared in two tables at the top of `Map.jsx`:

- **`SINGLE_VALUE_SOURCES`** — one kelp total per year (`nKelp_Sum_YYYY`):
  `landsat-hexagons`, `sentinel-hexagons`, `planet-hexagons`, `dfo-regions`
- **`SPECIES_SOURCES`** — yearly total split across species columns
  (`nKelp_Sum_YYYY_Macro`, ...): `aco-hexagons`, `drone-hexagons`
- **Extent layers**: `landsat-extent-outline`, `planet-extent-outline`, `aco-extent-outline`,
  `drone-extent-outline` — declared in `EXTENT_TILESETS` (Mapbox vector tilesets, not GeoJSON)
  - Show max extent boundaries across all years
  - Controlled by Legend checkbox (default: hidden)
  - Only the one matching the active data source is shown; Sentinel shares the Landsat footprint
- **AOI layer**: `aoi-polygon-fill`, `aoi-polygon-outline` — static display of uploaded/drawn AOI polygon
  - Removed when MapboxDraw is active (draw/edit mode) to avoid duplication

## State Management Patterns

- **Layer visibility**: Callback refs pattern via `onLayerVisibilityChange`, `onAggregationChange`, `onExtentVisibilityChange`
- **Feature selection**: Feature state API for hover/selection highlighting
- **Year changes**: Update paint properties dynamically without recreating layers
- **AOI state**: `aoiGeojson`, `aoiAnalysis`, `aoiLoading` in MapPage; `drawMode` (null|'draw'|'edit') and `drawRef` for MapboxDraw
- **AOI panel**: `isAoiPanelOpen` derived from `showSidebar && sidebarType === "aoi"`; dims map overlay + TimeSlider when open
- **AOI chart zoom sync**: `syncedZoom` state in AOIRightPanel links AOIComparisonChart and AOIPercentCoverChart zoom/pan transforms
- **URL state** (`src/utils/urlState.js`): `?source=&year=&lng=&lat=&zoom=&extent=1` mirrors the
  active data source, selected year, map view and footprint checkbox
  - MapPage parses the query string once into the initial state, then writes state back on
    every change with `replace: true` — panning must not fill the history stack
  - `source` accepts the `DATA_SOURCES` keys only; `extent` is omitted when off
  - `year` is validated against the widest range any source covers; TimeSlider clamps it to
    the active source's range and that clamp flows back into the URL
  - With no position in the URL, `initialView` is null and Map fits to the Landsat extent as
    before; with one, that fit is skipped so the URL wins
  - Map reports its view on `moveend`, not `move`, to keep the URL off the animation path
- **Colour scale maxes**: each source's current max lives on the map object under its table entry's `maxProp` (`_landsatMaxKelp`, `_regionsMaxKelp`, `_sentinelMaxKelp`, `_planetMaxKelp`, `_acoMaxKelp`, `_droneMaxKelp`). `indexSource()` records each source's index, dataset-wide max and `reportMax` setter in `map._scaleIndexes`; the viewport rescale walks that map, writes the new maxes, calls the same `reportMax` the source was built with, then bumps `scaleVersion` to re-trigger the repaint effect

## Common Development Tasks

### Adjusting Color Scales

1. Edit `src/utils/colorScale.js`:
   - Adjust the exponent for that data type in `COLOR_SCALE_POWERS`
   - `createColorSteps()` and `getKelpColor()` share one `buildThresholds()` ladder,
     identical for every data type — change `COLOR_STEP_COUNT` to reband, not the
     per-source branches (there are none)
   - dataTypes: 'landsat', 'drone', 'aco', 'regions', 'sentinel', 'planet'
2. The map and the Legend both restretch on HMR — no separate gradient to update

### Adding New Layers

1. Load data in `src/hooks/useKelpData.js`
2. Add an entry to `SINGLE_VALUE_SOURCES` or `SPECIES_SOURCES` in `Map.jsx`
3. Call `addSingleValueSource()` / `addSpeciesSource()` from the `dataready` handler — these
   own the colour scale, layers and event handlers, so the new source picks up the same
   guards (layer priority, cross-layer hover/selection clearing, AOI-draw suppression) as
   the rest. Add the source to the `visibleBySource` map in the visibility effect.
4. Add a priority to `LAYER_PRIORITY` in `src/utils/mapEventHandlers.js` (and to
   `SINGLE_VALUE_LAYER_TYPES` if it has one value per year)
5. Add visibility toggle in `DataTypeToggle.jsx`
6. Update state management in `MapPage.jsx` if needed

Repainting for the selected year is owned by the year-change effect in `Map.jsx`, which
loops over both source tables. `TimeSlider.jsx` only moves the year — do not repaint there.

### Adding New Map Controls

- Use callback ref pattern through MapPage → component hierarchy
- Store handler refs in MapPage, expose via useEffect in Map component
- See extent visibility control as reference implementation

## File Locations

- Map: `src/components/Map.jsx`
- Color utilities: `src/utils/colorScale.js`
- Viewport color scaling: `src/utils/viewportScale.js`
- Legend: `src/components/Legend.jsx`
- Left sidebar: `src/components/LeftSidebar.jsx`
- Bottom bar: `src/components/BottomBar.jsx`
- AOI right panel: `src/components/AOIRightPanel.jsx`
- AOI data section: `src/components/AOIDataSection.jsx`
- AOI draw toolbar: `src/components/AOIDrawToolbar.jsx`
- AOI mini-maps: `src/components/charts/AOIMiniMap.jsx`
- AOI spatial analysis: `src/utils/aoiAnalysis.js`
- Charts: `src/components/charts/` (SpeciesTimeSeriesChart, HexagonChart, DroneChart, ACOChart, AOISummaryChart, AOIComparisonChart, AOIPercentCoverChart, etc.)
- Data hooks: `src/hooks/useKelpData.js`
- Map event handlers: `src/utils/mapEventHandlers.js`

## Removed Components (no longer in codebase)

- `DataAggregationToggle.jsx` — replaced by DataTypeToggle Select dropdown
- `SearchBar.jsx` — removed
- `charts/LandsatComparisonChart.jsx`, `charts/ACOLandsatComparisonChart.jsx` — replaced by AOIComparisonChart
- `stats/HexagonStats.jsx`, `stats/DroneStats.jsx`, `stats/ACOStats.jsx` — logic consolidated into BottomBar.jsx
- `colorScale.js` exports removed: `PIXEL_TO_M2` object, `pixelsToArea()`, `validateColorConsistency()`
- `colorScale.js` internals removed: `STEP_PERCENTAGES`, `LINEAR_STEP_PERCENTAGES`,
  `createFallbackColorSteps()` — replaced by the single `buildThresholds()` ladder

## Important Conventions

- **Always pass correct `dataType`** parameter to color scale functions
- **Color scales**: Work with normalized values (0-1) internally, then convert to pixel thresholds
- **Pixel-to-m² conversion**: Use `getPixelToM2(dataType)` from colorScale.js — returns 900 for regions, 1 for all others (pre-scaled to m²). `PIXEL_TO_M2` object removed; use `getPixelToM2()` function instead
- **Data values**: Mapbox uses pixel values for thresholds, UI displays m²
- **Feature states**: Used for hover/selection highlighting (`hover: true/false`, `selected: true/false`)
- **Year changes**: Update paint properties dynamically, don't recreate layers
- **Extent layers**: All default to `visibility: "none"`, controlled only by Legend checkbox
- **Trend colors**: Blue (#3b82f6) for positive/increasing, red (#ef4444) for negative/decreasing
  - Avoids confusion with viridis scale (yellow-green-cyan-blue-purple)
- **Chart tooltips**: AOI comparison/percent-cover chart tooltips always position to the left of the cursor to prevent overflow in the constrained 600px AOI panel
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
                              AOIRightPanel → AOIDataSection × 5
                                               ↓
                                         AOIMiniMap + AOISummaryChart
```
