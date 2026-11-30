# Kelp Explorer - Claude Context

## Project Overview

Interactive map visualization of kelp forest data across different scales (coastal/satellite, regional, and local drone/ACO surveys) from 1985-2024.

## Tech Stack

- React + Vite 8 (Rolldown). `package.json` is `type: module`, so a default import of a CJS file
  gets `module.exports`: import MUI icons from `@mui/icons-material/esm/<Icon>`
- Mapbox GL JS for mapping
- @mapbox/mapbox-gl-draw for AOI polygon drawing/editing
- Material-UI (MUI) for components
- D3 for color scales and charts (Viridis for map, species colors for charts)
- @turf/bbox and @turf/boolean-intersects for spatial analysis

## Key Components

### Map Component (`src/components/Map.jsx`)

- Imports Mapbox's ESM build (`mapbox-gl/esm`): its optional modules load on demand, and its worker
  is bundled by Vite (`?worker&url` → `setWorkerUrl`, `worker.format: 'es'`) because Vite can't
  see the one Mapbox creates. `codeSplitting` groups in `vite.config.js` keep Mapbox off the other pages
- Map initialization and the React wiring around it: hover/click handlers, MapboxDraw, AOI layer
- Handles five data types: landsat (coastal), sentinel (coastal), planet (coastal), drone (local), ACO (local)
- Every source is aggregated into hexagons
- Each kelp source is built and repainted by a source controller (`src/utils/sourceController.js`):
  plain JS, no React, tested against a fake map in `sourceController.test.js`
  - `build(view)` copies the features (annotations never reach MapPage's GeoJSON, which AOI
    analysis reads), computes the colour-scale max, runs `MAP_MODES[*].annotate` and adds the
    source and layers
  - `repaint({ year, mode, range, visible })` touches the map only where that changed: toggles
    visibility (clearing hover when hidden), refits trends and `setData`s only when the range
    changed and the source is visible (hidden ones refit when shown), and swaps paint/filter
  - The trend cache (the range last fitted over) lives only in the controller; popups read
    `controller.state` for the mode and range
- Map keeps one controller per source in `controllersRef`, builds them in one effect once the map
  and data are ready, and calls `repaint` from one effect
- Fill paint and `-nodata` filter come from the mode scales (`src/utils/modeScales.js`)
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
- White = 0 m², yellow starts just above it
- Values are m² end to end — no unit conversion anywhere in the pipeline

### Map Modes (`src/utils/mapModes.js`)

- `MAP_MODES` is the mode registry, shaped like `DATASETS`: one entry per mode (annual, trend,
  status) holding its label/tooltip, `supports()`, scale, slider kind, popup, detail-panel props,
  URL params and optional once-per-source `annotate()`. The doc comment there lists every field
- Generic code looks modes up instead of branching on ids: LeftSidebar's toggle, TimeSlider
  (`slider`), Map's paint and popups, MapPage's detail-panel props, `urlState.js`
- Legend components are React, so they live in `Legend.jsx` as `MODE_LEGENDS` (keyed like
  `MAP_MODES`, same props each) — keeps the registry free of React and import cycles
- `resolveMapMode()` falls back to annual for sources a mode doesn't support; `urlMapMode()`
  decides whether the URL records the mode shown (current) or the one chosen
- `mapModes.test.js` checks every entry is complete and has a legend

### Mode Scales (`src/utils/modeScales.js`)

- One scale per way of colouring a hexagon: `ANNUAL_SCALE`, `SPECIES_SCALE`, `TREND_SCALE`,
  `STATUS_SCALE`; each `MAP_MODES` entry holds its own and `modeScale(mode, kind)` in
  `mapModes.js` picks it (species sources are always `SPECIES_SCALE`)
- Each states `visible(ctx)` and `position(ctx)` once as Mapbox expressions, plus `fillColor(ctx)`;
  `ctx` is `{ yearKey, maxKelp, dataType, species, trendMax }`
- `scalePaint(scale, ctx)` derives the fill paint (`fill-opacity` = `fillOpacity(visible)`) and
  the `-nodata` filter (`['!', visible]`), so a hexagon is always filled or hatched, never both
- JS side: `color(value, ctx)`, `positionOf(value, ctx)` (diverging scales) and
  `rampStops(samples, ctx)`, which the Legend draws its bars from
- `modeScales.test.js` evaluates the expressions with mapbox-gl's bundled style-spec and checks
  them against the JS colours, and fill vs hatch per case. Change a scale's expression and its JS
  side together; the tests fail otherwise

### Trend Map Mode (`src/utils/trendMap.js`)

- `MAP_MODES.trend` (`src/utils/mapModes.js`) holds what the rest of the app knows about it; trend mode shades each single-value hexagon
  (Landsat, Planet) by its GLS trend over a range of years instead of one year's area
- Its `slider: 'range'` makes TimeSlider a range slider (min `MIN_TREND_YEARS` = 5 wide) for
  that range. `resolveTrendRange()` clamps a range to a source's coverage and holds the
  minimum span (pushing the end that didn't move); Map's controllers resolve it per source
  through the same function
- **Time selection** (`src/utils/timeSelection.js`, `src/hooks/useTimeSelection.js`): MapPage's
  one owner of the chosen year and trend range. `resolveTimeSelection()` turns them, with the
  active coverage and mode, into `{ year, range, referencePeriod, sliderKind }`, which every
  consumer reads; `chosenRange` (null = full record) goes to Map and the URL. `setYear` clamps,
  `setRange(dragged, thumb)` applies the span and full-record → null rules. Both choices are
  kept across a source switch and re-resolved for the source shown. TimeSlider only renders
  and reports
- `annotateTrends()` runs `trendOf()` (`src/utils/featureSeries.js`, shared with the panel and AOI)
  per feature and writes `_trendStatus`/`_trendPct`/`_trendChange`/`_trendSlope`/`_trendP`;
  the source controller refits and `setData`s a visible source when the range changes, in any
  mode, so the fit always matches `trendRange` (the range only moves in trend mode)
- Colour (`TREND_SCALE` in `modeScales.js`) is `_trendChange` — the fitted change across the
  range (slope × years) as % of the feature's mean — on an orange–blue ramp
  (`DIVERGING_RAMP` in `src/utils/divergingRamp.js`, shared with status mode; orange = decreasing, blue = increasing); non-significant (p ≥ 0.05) is solid neutral grey (`NOT_SIGNIFICANT_COLOR`, `#8c8c8c`), < 5 years is transparent
  and hatched by `-nodata`
- Scale max is the dataset's fixed `trendMax` in `DATASETS` (% change), the same for every
  range. %/yr would not do: it shrinks ~10× from a 5-year range to the full Landsat record,
  while the change across the range holds steady. `scripts/fit-trend-max.mjs` refits it
- Drone/ACO disable the toggle; `effectiveMapMode` in MapPage falls back to annual
  for them. The detail panel fits its trend over the same range and fades the other years; AOI charts fit the full record

### Status Map Mode (`src/utils/statusMap.js`)

- Method from the West Coast Kelp Indicator (doi:10.1021/acs.est.5c07501; R code at
  github.com/SCCWRP/KelpAreaIndicator): the selected year's area as a percentile of the
  hexagon's own reference-period areas (every year ≤ `REFERENCE_LAST_YEAR` = 2013, before the
  2014 marine heatwave), scored by the paper's Fig. 2 rubric into `STATUS_CATEGORIES`:
  < 10 Far below (−2), < 25 Below, 25–75 Meeting, ≤ 90 Above, > 90 Far above (+2).
  `percentileRank()` counts ties as half
- Only single-value sources with ≥ `MIN_REFERENCE_YEARS` reference years — in practice Landsat;
  `resolveMapMode()` falls back to annual otherwise
- `MAP_MODES.status.annotate` runs `annotateStatusBaselines()`, which writes
  `_refMedian`/`_refYears`/`_refBaseline` and a score per covered year under
  `statusScoreKey(yearKey)` once when the source is built, so a year change only swaps the key.
  Unsurveyed years are skipped, zeros count; kelp in < half the reference years is
  "ephemeral" (no baseline, hatched)
- Colour (`STATUS_SCALE` in `modeScales.js`): five even samples of `DIVERGING_RAMP`, pale
  neutral = Meeting; the legend is a swatch per category. The paper's red/yellow/green/blue
  palette was tried and dropped: red–green fails CVD and its lightness isn't ordered
- The sidebar links to the Status row of the About page Methods (`#kelp-status`), which draws the rubric from `STATUS_CATEGORIES` (`percentiles` sizes each band) and `STATUS_SCALE` colours
- Only years after the reference period are shown: `MAP_MODES.status.yearCoverage` narrows the
  coverage (`statusYearCoverage()`), so the slider starts at 2014 and an earlier chosen year
  resolves to 2014 while the choice is kept for annual. `resolveTimeSelection()` returns the
  narrowed `yearCoverage`, which TimeSlider reads
- Popup and detail panel show the category, percentile and % of reference median (dashed line on the chart)

### Light/Dark Mode (`src/utils/colorMode.js`, `src/components/ColorModeProvider.jsx`)

- Follows `prefers-color-scheme` until the header toggle (`ColorModeToggle`) is used; the
  choice is stored in localStorage, and toggling back to the system's mode clears it
- `<html data-theme>` is set before first paint by an inline script in `index.html` — keep it
  in step with `colorMode.js`
- Chrome colours are CSS tokens in `index.css` (`--surface`, `--ink-1..4`, `--line*`,
  `--trend-up/down`, `--action`, `--chart-*`, `--tooltip-*`); use them instead of hex in
  `sx`, inline styles and D3. Set D3 colours with `.style()`, not `.attr()` — `var()` is
  not reliable in SVG presentation attributes
- Dark chrome is neutral grey (panels `#2c2c2c`, a step above the `#262626` land) with the
  brand seafoam `#5eead4` as its one accent
- `theme.js` `createAppTheme(mode)` builds the MUI palette from the same dark values
- Map: `applyMapColorMode()` (`src/utils/mapTheme.js`) repaints the basemap's land/water
  (neutral black water, `#262626` land — untinted so the kelp colours read true) and
  the outline/label layers in place — no `setStyle`, so data layers and feature state survive.
  Light paint is read from the live style, so Studio edits still apply
- Data colours (Viridis, trend ramps, species, dataset series) are the same in both modes; white
  still means 0 m²
- Home/Data/About pages are dark in both modes by design; only the header and map page switch

### Legend (`src/components/Legend.jsx`)

- `Legend` is the active mode's colour key (`MODE_LEGENDS`)
- `MapLayers` holds the overlay checkboxes — footprint (default hidden, with the source's year
  range) and searched areas — shown in their own "Show on map" sidebar section

### Sidebars & Panels

- **LeftSidebar**: Data type toggle (MUI Select dropdown: Landsat/Sentinel/Planet/Aircraft/Drone),
  map mode toggle, an "About … data" link to the dataset's Data page section (`dataSectionPath()`,
  `SidebarLink`), then labelled sections: legend, "Show on map" overlays (`MapLayers`), AOI upload/draw buttons
- **BottomBar**: Detail panel for the selected feature of any dataset, trend analysis (GLS with AR(1) errors)
  - `sidebarType` is the dataset id; the panel picks LandsatTimeSeriesChart or SpeciesTimeSeriesChart by `kind`
  - Computes everything it shows during render from `featureSeries()` (value, trend over the
    range, status) and passes the series and trend to the chart, which only draws
  - Displays AR(1) φ, p-value (`formatPValue`, same as the popup), slope (m²/yr), and a `TrendChip`
    (`trendLabel`)
  - Increasing trends use `--trend-up` (blue #3b82f6), decreasing `--trend-down` (orange #d1490c);
    the detail chart's regression line too
  - Does NOT handle AOI — returns null when `sidebarType === "aoi"`
  - Uses extracted `SpeciesSummaryHeader` component for shared drone/ACO species trend display
  - Uses extracted `InsufficientDataLabel` component for missing data indicators
- **AOIRightPanel** (`src/components/AOIRightPanel.jsx`): Right-side slide-in panel (600px wide) for AOI analysis
  - One AOIDataSection per loaded dataset (`LOADED_DATASETS` order), titled by `aoiTitle()`, with mini-maps and charts
  - Fixed position, z-index 1001, slides in/out with CSS transition
- **AOIDrawToolbar** (`src/components/AOIDrawToolbar.jsx`): Floating toolbar (top-right) for draw/edit/delete/done
- **AOIDataSection** (`src/components/AOIDataSection.jsx`): Reusable section showing one data source's mini-map + chart + trend info; the trend is `aoiTrend()` (`aoiAnalysis.js`), computed during render

### Feature Series (`src/utils/featureSeries.js`)

- `featureSeries(properties, datasetKey, coverage)`: a feature's `points` (single) or `records`
  (species), `value(year)`, `trend(range)` and `status(year)`
- `linearTrend()` (`src/utils/trend.js`) is REML GLS with continuous-time AR(1) errors, matching
  R's `nlme::gls(y ~ year, correlation = corCAR1(form = ~ year), method = "REML")`: observations
  `d` years apart correlate as `phi^d`. phi is searched in [0, `MAX_PHI` = 0.99] (nlme runs to ~1 on
  some short series; the fixture reference fixes phi at 0.99 there), p is a t-test on n − 2 df, and
  it returns `phi`, no R². `scripts/gls-fixtures.R` regenerates `src/utils/fixtures/gls-fixtures.json`
- `trendOf(points, range)` is the one trend path — popups (via `annotateTrends`), the detail
  panel, species panels and AOI all use it; it adds `pctPerYear`, `change` and `status` to
  `linearTrend()`'s result
- `formatPValue` / `trendLabel` / `trendColor` format a trend the same everywhere
- Methods links: `METHODS` (`src/components/MethodsInfo.jsx`) maps trend/status to their About page
  Methods rows (`#kelp-trend`, `#kelp-status`). The sidebar shows a text link (`MethodsLink`, under
  "About … data", for the mode shown) and the detail panel an ⓘ (`MethodsInfo`, new tab so the
  selection survives); not in the hover popup, which follows the cursor
- No chart calls `linearTrend` or reports stats upward

### Charts (`src/components/charts/`)

- **SpeciesTimeSeriesChart**: Shared chart component for drone/ACO data with grouped bars by species
  - Uses distinct species colors (not viridis): red (#ef4444), blue (#3b82f6), green (#10b981), orange (#f59e0b)
  - Shows species legend below chart for drone/ACO data
  - Pattern intentionally differs from satellite charts to show species breakdown
- **LandsatTimeSeriesChart**: Satellite data chart with single bars colored by viridis scale (matches hex colors on map); takes `points` and `trend` props
- AOI charts take their series (label, colour) from `DATASET_SERIES` in `dataSources.js`
- **AOIComparisonChart**: Used in AOIRightPanel for multi-source comparison; supports zoom/pan (d3.zoom, x-axis only) with synced zoom between comparison and percent-cover charts via `zoomTransform`/`onZoomChange` props
- **AOIPercentCoverChart**: Normalized % cover chart; also zoomable with synced zoom to AOIComparisonChart
- Chart tooltips go through `bindTooltip()` (`src/utils/chartTouch.js`): pointer events, so a mouse
  hovers as before and a tap shows the tooltip until a tap elsewhere. On mobile (`useDevice().isMobile`)
  the left margin drops from 84 (TimeSlider alignment) to 48 and `leftAxis()` ticks are compact (`12k`)

## Mobile Layout

- `useDevice()` (`src/hooks/useDevice.js`): `isMobile` (≤768px, the header's CSS breakpoint) picks
  layout; `isTouch` (`hover: none`) picks hover behaviour. Kept apart so a touch laptop keeps the
  desktop layout. Desktop must render unchanged — gate mobile-only changes behind these
- `BottomSheet` (`src/components/BottomSheet.jsx`): non-modal bottom sheet with `peek` and `full`
  (content height, capped) snaps; drag or tap the handle, drag down from peek closes
- BottomBar renders its content in a BottomSheet on mobile, opened at full (its content's height,
  no peek; dragging down closes). The sheet stays mounted so it slides, and stops at
  `--mobile-map-top` so the legend shows. It covers the TimeSlider while open; the Layers sheet sits above it
- `DeviceOverride` (`useDevice.js`) fixes `useDevice()` fields for a subtree: the AOI PDF copy renders
  as desktop on any screen
- Use `var(--viewport-height)` (dvh where supported), not `100vh`
- Map taps: on touch (`isTouch`) map clicks go through `onTapOrClick()` (`Map.jsx`), which selects
  on a tap recognised from Mapbox touch events (`createTapDetector()`, 10px / 500ms). The browser's
  click is lost once a finger drifts past Mapbox's 3px pan threshold. A click soon after a touch
  is that tap's and is skipped; other clicks (a mouse on a touch device) still select. Use it for
  any new map click
- LeftSidebar builds its pieces once (mode toggle, links, legend, layers, AOI controls) and on
  mobile hands them to `MobileMapControls`: a top bar (dataset, mode, Layers button), a collapsible
  legend strip under it (at the top, so neither sheet covers it), and a Layers sheet with the rest.
  No "Draw on map" on mobile
- Mobile CSS vars in `index.css`: `--mobile-top-bar-height`, `--mobile-bottom-inset` (the TimeSlider,
  pinned full-width), `--mobile-legend-height` (set by the strip), `--mobile-map-top` (below the
  legend: where pills over the map go), `--mobile-sheet-max-height` (sheets stop below the top bar)

## Data Structure

- **Satellite (Landsat)**: Hexagons with `nKelp_Sum_YYYY` properties (pre-scaled to m², 1985-2024)
- **Sentinel**: Hexagons with `nKelp_Sum_YYYY` properties (pre-scaled to m², 2016-2025);
  `hidden: true` in `DATASETS` until the data is approved for release
- **Planet**: 1km hexagons with `nKelp_Sum_YYYY` properties (pre-scaled to m², 2021-2026), file: `Planet_Kelp_1kmHex_20261103.geojson`
- **Drone**: Hexagons with `nKelp_Sum_YYYY_Macro/Nereo/Mixed` properties (m², 2015-2025)
- **ACO (Airplane)**: Hexagons with `nKelp_Sum_YYYY_Macro/Nereo` properties (m², 2020-2024)
- **Conversion**: Every source is pre-scaled to m² in its JSON, so no pixel conversion is applied
- **Shipped files**: sources live in `data/`; `scripts/prepare-data.mjs` (runs before `dev`/`build`)
  trims each to what the app reads (year values, non-default `status`, `labelField`; drops
  `not_observed` hexagons and nulls) and gzips it to `public/<name>.json.gz` (not committed).
  `src/utils/datasetFile.js` holds the trim and `readDataset()`, which inflates in the browser —
  Amplify doesn't compress GeoJSON. The script fails if trimming changes a file's coverage
- **Loading**: `MapPage` is a lazy route (`App.jsx`) so other pages skip Mapbox; loading it calls
  `prefetchKelpData()`, so the data downloads alongside the map code. Requests are cached per page
  load, so returning to the map doesn't refetch. `useKelpData` publishes each dataset as it arrives. Map builds the default (Landsat)
  first and reveals the map, then the rest in arrival order; a source still loading shows a
  "Loading … data" pill. AOI analysis waits for all

## Map Layers

Layer ids are derived from the source id — every source owns `<sourceId>-fill`,
`<sourceId>-nodata`, `<sourceId>-outline`, `<sourceId>-selected` and optionally `<sourceId>-labels`.
Fills are solid up to zoom 8, easing to 0.6 by zoom 12 (`fillOpacity()`, `src/utils/fillOpacity.js`;
0 when not surveyed), with no resting outline;
`-nodata` hatches the unsurveyed hexagons instead (the mode scale's `['!', visible]` via `scalePaint()`, re-filtered on year change;
pattern images in `src/utils/noDataPattern.js`, dark variant swapped by `applyMapColorMode()`);
`-outline` only draws the hovered hexagon's edge (feature state `hover`).

**Searched hexagons**: each hexagon's `status` column (`src/utils/searchStatus.js`) says whether
it has stats. `useKelpData` splits each file: `reported` (or no status) → `datasets`;
`below_threshold`/`no_kelp` → `searched`; `not_observed` is dropped. Nothing that reads kelp
values sees searched hexagons. The controller draws them from a `<sourceId>-searched` source,
under the fill. The "All searched areas" checkbox (`MapLayers`) (`searchedVisible`, on by default;
`?searched=0` when off) shows them for the active source. `-searched-fill` is a flat low-alpha wash
with no resting edges, so neighbours merge into one band, and is the same in every year and
mode. `-searched-outline` only draws the hovered hexagon's edge. The popup says which status it
is; there's no click selection. Per-hexagon outlines were tried and dropped: there are about
twice as many searched hexagons as reported ones, so their edges drowned out the data.

Sources come from `DATASETS` (`src/utils/dataSources.js`); their `kind` picks the builder:

- **`single`** — one kelp total per year (`nKelp_Sum_YYYY`): Landsat, Sentinel, Planet
- **`species`** — yearly total split across species columns (`nKelp_Sum_YYYY_Macro`, ...):
  ACO, Drone
- **Extent layers**: `landsat-extent-outline`, `s2-extent-outline`, `planet-extent-outline`,
  `aco-extent-outline`, `drone-extent-outline` — declared in `EXTENT_TILESETS` (Mapbox vector tilesets, not GeoJSON)
  - Show max extent boundaries across all years
  - Controlled by Legend checkbox (default: hidden)
  - Only the one matching the active data source is shown
- **AOI layer**: `aoi-polygon-fill`, `aoi-polygon-outline` — static display of uploaded/drawn AOI polygon
  - Removed when MapboxDraw is active (draw/edit mode) to avoid duplication

## State Management Patterns

- **Layer visibility**: `dataSource` and `extentVisible` props from MapPage state; Map shows only
  the active dataset's layers and its footprint
- **Selection**: one `selection` state (`{ key, properties }`) in MapPage, set by Map on click
- **Colour-scale max**: Map reports `setMaxKelp(key, m²)`; MapPage keeps a `maxKelp` map
- **Feature selection**: Feature state API for hover/selection highlighting
- **Year changes**: Update paint properties dynamically without recreating layers
- **AOI state**: `aoiGeojson` and `aoiResult` in MapPage, with `aoiAnalysis`/`aoiLoading` derived from them; `drawMode` (null|'draw'|'edit') and `drawRef` for MapboxDraw
- **AOI panel**: `isAoiPanelOpen` derived from `showSidebar && sidebarType === "aoi"`; dims map overlay + TimeSlider when open
- **AOI chart zoom sync**: `syncedZoom` state in AOIRightPanel links AOIComparisonChart and AOIPercentCoverChart zoom/pan.
  It holds `sharedZoom()` (`chartTouch.js`: x as a fraction of plot width), so the 600px PDF copy shows the years on
  screen. Each chart's series visibility also lives in AOIRightPanel (`useSeriesVisibility`) so the PDF matches
- **URL state** (`src/utils/urlState.js`): `?source=&year=&lng=&lat=&zoom=&extent=1&searched=0&mode=trend&trend=2000-2025`
  mirrors the active data source, selected year, map view, footprint checkbox, map mode and trend range
  - MapPage parses the query string once into the initial state, then writes state back on
    every change with `replace: true` — panning must not fill the history stack
  - `source` accepts the `DATA_SOURCES` keys only; `extent`, `mode` and `trend` are omitted at their
    defaults (`trend` also outside trend mode — each mode writes its own via `urlParams`)
  - `mode` is the mode shown, not the one chosen (`urlMapMode()`), so a Planet link drops `status`
  - `year` is validated against the widest range any source covers; the URL records the
    resolved year (`useTimeSelection` clamps it to the active source's range)
  - With no position in the URL, `initialView` is null and Map fits to the Landsat extent as
    before; with one, that fit is skipped so the URL wins
  - Map reports its view on `moveend`, not `move`, to keep the URL off the animation path

## Common Development Tasks

### Adjusting Color Scales

1. Edit `src/utils/colorScale.js`:
   - Adjust the exponent for that data type in `COLOR_SCALE_POWERS`
   - `createColorSteps()` and `getKelpColor()` share one `buildThresholds()` ladder,
     identical for every data type — change `COLOR_STEP_COUNT` to reband, not the
     per-source branches (there are none)
   - dataTypes: 'landsat', 'drone', 'aco', 'sentinel', 'planet'
2. The map and the Legend both restretch on HMR — no separate gradient to update
3. Trend/status colours live in `src/utils/modeScales.js` (see Mode Scales)

### Adding a Dataset

1. Put the GeoJSON in `data/` (pre-scaled to m², `nKelp_Sum_YYYY[_Species]` properties)
2. Add an entry to `DATASETS` in `src/utils/dataSources.js` — the doc comment there lists
   every field; `dataSources.test.js` fails until it's complete and its fallback years
   match the file. Entry order is the picker order
3. Write its prose: a section in `DataPage.jsx` with `id: dataSectionId('<key>')` — the sidebar links there
4. Optional: a footprint in `EXTENT_TILESETS`, a colour-scale exponent in `COLOR_SCALE_POWERS`.
   A `single` dataset also needs a `trendMax` — run `scripts/fit-trend-max.mjs` for it
   and an `AREA_METHODS` entry (`src/utils/annualArea.js`) — its column in the annual-area
   table under the About page's "Why Hexagons?"; `annualArea.test.js` fails without it
5. Not ready to show it? `hidden: true` keeps it out of `LOADED_DATASETS` (and its DataPage
   section out of the page) while its file and tests stay in place

Loading, layers, picker, URL, popups, detail panel, AOI analysis and trend mode (for
`single`) all loop over `DATASETS` — don't add per-dataset branches to them.

### Adding a Map Mode

1. Add an entry to `MAP_MODES` in `src/utils/mapModes.js` — the doc comment there lists every
   field; `mapModes.test.js` fails until it's complete. Entry order is the toggle order
2. Add its scale to `src/utils/modeScales.js` (see Mode Scales) and test it there
3. Add its legend component to `MODE_LEGENDS` in `Legend.jsx`
4. Optional: popup HTML in `mapEventHandlers.js`, per-feature props written by `annotate`

The toggle, slider, paint, popups, detail panel and URL all look the mode up — don't add
`mapMode === '<id>'` branches to them.

Repainting for the selected year, map mode and trend range is owned by the source controllers,
driven by one repaint effect in `Map.jsx`. `TimeSlider.jsx` only moves the year or range — do not repaint there.

## File Locations

- Map: `src/components/Map.jsx`; per-source build/repaint: `src/utils/sourceController.js`
- Color utilities: `src/utils/colorScale.js`; map-mode colour (paint, no-data, legend): `src/utils/modeScales.js`
- Legend: `src/components/Legend.jsx`
- Left sidebar: `src/components/LeftSidebar.jsx`
- Bottom bar: `src/components/BottomBar.jsx`
- AOI right panel: `src/components/AOIRightPanel.jsx`
- AOI data section: `src/components/AOIDataSection.jsx`
- AOI draw toolbar: `src/components/AOIDrawToolbar.jsx`
- AOI mini-maps: `src/components/charts/AOIMiniMap.jsx`
- AOI spatial analysis: `src/utils/aoiAnalysis.js`
- Dataset descriptors: `src/utils/dataSources.js`
- Annual-area method (About page table, linked from each satellite's Data page section): `src/utils/annualArea.js`
- Charts: `src/components/charts/` (SpeciesTimeSeriesChart, LandsatTimeSeriesChart, AOISummaryChart, AOIComparisonChart, AOIPercentCoverChart, etc.)
- Data hooks: `src/hooks/useKelpData.js` (called in MapPage; Map gets `datasets`/`dataYears` as props)
- Map event handlers: `src/utils/mapEventHandlers.js`
- Map modes: `src/utils/mapModes.js`; legends: `MODE_LEGENDS` in `src/components/Legend.jsx`
- Trend regression: `src/utils/trend.js`; feature series (value/trend/status): `src/utils/featureSeries.js`; trend map mode: `src/utils/trendMap.js`

## Removed Components (no longer in codebase)

- `DataAggregationToggle.jsx` — replaced by DataTypeToggle Select dropdown
- `charts/HexagonChart.jsx` — a pass-through to LandsatTimeSeriesChart; BottomBar renders that directly.
  `onTrendInfoChange` went with it: charts no longer report stats, `featureSeries.js` computes them
- `speciesRecords()` (`datasetYears.js`) — absorbed into `featureSeries().records`
- `charts/SubareasChart.jsx` — removed with the Landsat DFO regions dataset, which was never
  reachable from the UI. The `dfo-regions` source, `regions` dataType, `aggregationType` state
  and every `selectedRegion`/`regionMaxKelp` prop went with it
- `SearchBar.jsx` — removed
- `charts/LandsatComparisonChart.jsx`, `charts/ACOLandsatComparisonChart.jsx` — replaced by AOIComparisonChart
- `stats/HexagonStats.jsx`, `stats/DroneStats.jsx`, `stats/ACOStats.jsx` — logic consolidated into BottomBar.jsx
- `charts/DroneChart.jsx`, `charts/ACOChart.jsx` — BottomBar renders SpeciesTimeSeriesChart directly
- Per-dataset tables `SINGLE_VALUE_SOURCES`/`SPECIES_SOURCES` (Map.jsx), `LAYER_PRIORITY`/
  `POPUP_STYLES`/`SINGLE_VALUE_LAYER_TYPES` (mapEventHandlers.js), per-source max/selection
  state and the layer/extent visibility callback refs — all replaced by `DATASETS`
- `idOffset` — feature state is per source, so feature ids only need to be unique within one
- `colorScale.js` exports removed: `PIXEL_TO_M2` object, `getPixelToM2()`, `pixelsToArea()`,
  `validateColorConsistency()` — every source is pre-scaled to m², so there is nothing to convert
- `colorScale.js` internals removed: `STEP_PERCENTAGES`, `LINEAR_STEP_PERCENTAGES`,
  `createFallbackColorSteps()` — replaced by the single `buildThresholds()` ladder

## Important Conventions

- **Always pass correct `dataType`** parameter to color scale functions
- **Color scales**: Work with normalized values (0-1) internally, then convert to m² thresholds
- **No unit conversion**: Every source ships pre-scaled to m², so values pass through untouched from JSON to map thresholds to UI. A source arriving in raw pixels would need a conversion step reintroduced
- **Feature states**: Used for hover/selection highlighting (`hover: true/false`, `selected: true/false`)
- **Year changes**: Update paint properties dynamically, don't recreate layers
- **Extent layers**: All default to `visibility: "none"`, controlled only by Legend checkbox
- **Trend colors**: `--trend-up` blue (#3b82f6) for increasing, `--trend-down` orange (#d1490c) for
  decreasing, matching the trend map ramp; dark mode lifts both (#60a5fa / #ff8a4c)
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
- AOIRightPanel: 1001 (mobile sheets too; the mobile Layers sheet is 1002, above the detail sheet)
- Error display: 1002

## Data Flow

```
useKelpData hook (data loading, called once in MapPage)
  ↓
MapPage (state container; owns datasets + dataYears)
  ↓ datasets, dataYears props
Map.jsx (Mapbox initialization, MapboxDraw; builds sources from an effect once map + data are ready)
  ↓
mapEventHandlers.js (hover, click, popup handlers)

MapPage (selectedDataSource, extentVisible, mapMode state)
  ↓                    ↓
LeftSidebar / Legend   Map.jsx (layer visibility control)

AOI Flow:
LeftSidebar (upload/draw) → MapPage (aoiGeojson state)
  ↓                              ↓
Map.jsx (AOI layer / MapboxDraw)  aoiAnalysis.js (spatial analysis)
                                   ↓
                              AOIRightPanel → AOIDataSection per dataset
                                               ↓
                                         AOIMiniMap + AOISummaryChart
```

## Agent skills

### Issue tracker

Issues live in GitHub Issues on HakaiInstitute/KelpExplorer (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
