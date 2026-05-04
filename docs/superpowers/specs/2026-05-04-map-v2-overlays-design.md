# Map v2 Overlays + Right Panel Design

**Date:** 2026-05-04  
**Scope:** Implement the kelpexplorerv2/project/Map.html design into the React app  
**Files affected:** `Map.jsx`, `LeftSidebar.jsx`, `MapPage.jsx`, `BottomBar.jsx` (deleted), new `HexDetailPanel.jsx`, new `ScatterTrendChart.jsx`, new `territoryLookup.js`, `index.html`

---

## Overview

Port the v2 redesign ("Field Journal" aesthetic) into the running React app. Two parallel tracks:

1. **Map canvas overlays** — replace Mapbox default controls with custom React-rendered elements matching the design system; move the legend from the sidebar onto the map
2. **Right sidebar** — replace the existing bottom-slide `BottomBar` with a fixed right panel (`HexDetailPanel`) that shows hex/region detail, a scatter trend chart, First Nations territory context, and share actions

---

## Design System

Add to `index.html` via Google Fonts:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=JetBrains+Mono:wght@400;500&family=Instrument+Sans:wght@400;500&display=swap" rel="stylesheet">
```

Key tokens used inline in components:
- `oklch(0.975 0.006 85)` — paper (warm cream)
- `oklch(0.88 0.012 85)` — rule (hairline border)
- `oklch(0.20 0.012 240)` — ink (body text)
- `oklch(0.52 0.008 240)` — fg-caption
- `oklch(0.38 0.06 200)` — kelp (ocean accent)
- `oklch(0.68 0.11 75)` — ochre (data highlight)
- `'Newsreader', Georgia, serif` — headings/display
- `'JetBrains Mono', monospace` — labels/data/UI chrome

---

## Section 1 — Map.jsx Overlays

### Removed from Map.jsx initialization
- `mapboxgl.NavigationControl` — replaced by custom zoom + compass
- `mapboxgl.ScaleControl` — replaced by custom scale bar
- `Legend` import/usage from `LeftSidebar.jsx`

### New state
```js
const [hoverInfo, setHoverInfo]     = useState(null);  // { id, label, value }
const [mapCoords, setMapCoords]     = useState({ lat: '50.800', lng: '128.500', zoom: '10.0' });
const [legendMaxKelp, setLegendMaxKelp] = useState(0);
const dataBoundsRef                 = useRef(null);     // LngLatBounds for recenter
```

### New event listeners (added during map init)
```js
map.current.on('mousemove', (e) => {
  setMapCoords({
    lat: e.lngLat.lat.toFixed(3),
    lng: Math.abs(e.lngLat.lng).toFixed(3),
    zoom: map.current.getZoom().toFixed(1),
  });
});
```
Zoom handler updated to also call `setMapCoords(prev => ({...prev, zoom: ...}))`.

`dataBoundsRef.current` is assigned when `fitBounds` is called in the `dataready` handler.

### New useEffect — inspector listeners
Runs after `isDataLoaded`. Attaches parallel `mousemove`/`mouseleave` listeners on all six hex/region layers. On move: reads the hovered feature's kelp value for `selectedYearRef.current`, formats it, calls `setHoverInfo`. On leave: `setHoverInfo(null)`. Cleans up on unmount. Does **not** touch existing Mapbox popup logic (popups continue to follow the cursor).

### New useEffect — legend max
```js
useEffect(() => {
  if (!map.current || !isDataLoaded) return;
  if (layerVisibility.drone)    setLegendMaxKelp(map.current._droneMaxKelp || 0);
  else if (layerVisibility.aco) setLegendMaxKelp(map.current._acoMaxKelp || 0);
  else if (layerVisibility.sentinel) setLegendMaxKelp(map.current._sentinelMaxKelpValue || 0);
  else if (layerVisibility.planet)   setLegendMaxKelp(map.current._planetMaxKelpValue || 0);
  else setLegendMaxKelp(map.current._overallMaxKelpValue || 0);
}, [layerVisibility, isDataLoaded]);
```

### New props added to Map.jsx
`overallMaxKelp`, `droneMaxKelp`, `acoMaxKelp`, `sentinelMaxKelp`, `planetMaxKelp` — already exist in MapPage state, just passed down. Used for legend scale display.

### New return JSX overlays
All `position: absolute`, `z-index: 5`, `pointerEvents: none` (except zoom buttons):

| Element | Position | Notes |
|---|---|---|
| Compass | `right:14, top:14` | Static SVG with N/S pointers |
| Zoom (+/−/⊙) | `right:14, top:74` | Calls `map.current.zoomIn/Out()`, recenter uses `dataBoundsRef` |
| Floating legend | `right:74, top:14`, w=192px | Gradient bar, source label, year, scale values |
| Inspector | `left:14, bottom:48` | Shown only when `hoverInfo !== null` |
| Scale bar | `left:16, bottom:12` | Static "0 · 10 · 20 km" |
| Coord readout | `right:8, bottom:34` | `{lat}°N · {lng}°W · z {zoom}` |

### Legend migration
`Legend.jsx` reference removed from `LeftSidebar.jsx`. The `onExtentVisibilityChange` prop and extent checkbox are dropped from LeftSidebar (extent boundary feature deferred). The full legend gradient + scale logic now lives in Map.jsx's return JSX, inline.

---

## Section 2 — HexDetailPanel.jsx

**File:** `src/components/HexDetailPanel.jsx`  
**Replaces:** `BottomBar.jsx` (deleted)  
**Position:** `fixed`, `right:0`, `top: 56px` (below header), `width: 340px`, `height: calc(100vh - 56px)`, `z-index: 999`, `overflow-y: auto`  
**Visibility:** Shown when `showSidebar && sidebarType !== 'aoi'` (AOI panel at z-index 1001 covers it when open)

### Props
```ts
{
  showSidebar: boolean
  sidebarType: 'hexagon' | 'sentinel' | 'planet' | 'drone' | 'aco' | 'region'
  selectedFeature: object | null       // raw feature.properties
  selectedYear: number
  onClose: () => void
  mapRef: React.MutableRefObject       // for zoom level when generating share link
}
```

`selectedFeature` is whichever of `selectedHexagon`, `selectedDronePolygon.properties`, `selectedACOPolygon.properties`, or `selectedRegion` is currently set — MapPage passes the right one based on `sidebarType`.

### Layout (top to bottom)
```
┌─────────────────────────────────┐
│  § Hex detail          HK-0912  │  ← hex card
│  Choked Passage                 │
│  51.651°N · 127.984°W           │
│  ┌─────────┬─────────┐          │
│  │ 2024    │ Baseline│          │  ← 2×2 stats grid
│  │ canopy  │         │          │
│  ├─────────┼─────────┤          │
│  │ 40-yr   │ Species │          │
│  │ trend   │         │          │
│  └─────────┴─────────┘          │
├─────────────────────────────────┤
│  Canopy area · annual   1984–24 │  ← chart header
│  [scatter + OLS + CI]           │  ← ScatterTrendChart
│  R²=0.74  p=0.04  −185 m²/yr   │
├─────────────────────────────────┤
│  § Context          Stewardship │  ← territory card
│  Territory: Heiltsuk,           │
│  Wuikinuxv Nations…             │
├─────────────────────────────────┤
│  [Cite hex]  [Copy link]        │  ← share row
└─────────────────────────────────┘
```

### Data variants

| `sidebarType` | Canopy value | Year range | "Trend" stat label | "Baseline" stat | Species row |
|---|---|---|---|---|---|
| `hexagon` (Landsat) | `nKelp_Sum_YYYY` | 1984–2024 | OLS slope m²/yr | 1984 canopy value | — |
| `sentinel` | `nKelp_Sum_YYYY` | 2015–2024 | OLS slope m²/yr | 2015 canopy value | — |
| `planet` | `nKelp_Sum_YYYY` | 2021–2025 | OLS slope m²/yr | 2021 canopy value | — |
| `drone` | sum Macro+Nereo+Mixed | 2015–2025 | OLS slope m²/yr | 2015 canopy value | Shown (species breakdown) |
| `aco` | sum Macro+Nereo | 2020–2024 | OLS slope m²/yr | 2020 canopy value | Shown (species breakdown) |
| `region` | `nKelp_Sum_YYYY × 900` | 1985–2024 | OLS slope m²/yr | 1985 canopy value | — |

"Baseline" = the first year with a non-null value for that feature, not necessarily the first year in the source's range.

For drone/ACO, "Dominant sp." stat shows the species with highest total across years.

The hex card title ("Choked Passage") is not available in data properties — display the feature identifier in its place, styled as the place name, using these rules per layer type:
- `hexagon` / `sentinel` / `planet`: `GRID_ID` property (e.g. `HK-0912`)
- `drone` / `aco`: `GRID_ID` property if present, else feature `id`
- `region`: `MGMT_A_ID` property (e.g. `CC-01`)

The coord subtitle is derived from the feature geometry centroid via `@turf/centroid`.

### MapPage wiring
- Remove `BottomBar` import and `<BottomBar />` usage
- Add `<HexDetailPanel />` with `selectedFeature` derived from the active selection state
- All existing `selectedHexagon`, `selectedDronePolygon`, `selectedACOPolygon`, `selectedRegion` state and setters remain unchanged

---

## Section 3 — ScatterTrendChart.jsx

**File:** `src/components/charts/ScatterTrendChart.jsx`  
**Pure presentational** — receives pre-assembled data, renders SVG.

### Props
```ts
{
  yearlyData: Array<{ year: number, value: number | null }>
  selectedYear: number
  height?: number   // default 169 (16:9 at 300px wide)
}
```

### SVG structure (viewBox `0 0 300 169`)
1. Grid lines — 4 horizontal at 25% intervals, `oklch(0.88 0.012 85 / 0.5)`
2. Baseline — `y=155`
3. **95% CI band** — filled polygon, `oklch(0.35 0.05 200 / 0.1)`, computed from regression standard error × 1.96
4. **Scatter dots** — `r=2`, `oklch(0.35 0.05 200)`, null values skipped
5. **Smoothed line** — 5-year centred simple moving average, `oklch(0.35 0.05 200)`, `stroke-width:1`; skip when fewer than 6 data points exist
6. **OLS trend line** — `oklch(0.50 0.20 25)` if negative slope, `oklch(0.50 0.14 145)` if positive, `stroke-width:1.5`
7. **Current year marker** — vertical dashed line, `oklch(0.68 0.11 75)`
8. Axis tick labels — JetBrains Mono, 7px, `oklch(0.5 0.01 240)`

### Regression
Reuse the OLS regression logic already in the codebase (currently in BottomBar). Extract it to `src/utils/regression.js` (simple linear regression returning `{slope, intercept, r2, pValue, stderr}`).

### Stats row (rendered by HexDetailPanel below the chart)
```
R² = 0.74   p = 0.04   slope = −185 m²/yr
```
Color: blue `#3b82f6` for positive slope, red `#ef4444` for negative — matching existing convention.

---

## Section 4 — Territory Lookup + Citation

### `src/utils/territoryLookup.js`

```js
const cache = new Map();

export async function lookupTerritories(lat, lng) {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  if (cache.has(key)) return cache.get(key);

  const url = `https://native-land.ca/api/index.php?maps=territories&position=${lat},${lng}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Territory lookup failed');
  const geojson = await res.json();
  const names = geojson.features?.map(f => f.properties.Name).filter(Boolean) ?? [];
  cache.set(key, names);
  return names;
}
```

**Context card states:**
1. **Loading** — "Looking up territory…" in caption style
2. **Loaded** — "This hex sits within the traditional territory of the **{Name1}** and **{Name2}** Nations. Data surfaced here is shared in partnership with First Nations stewardship offices."
3. **Empty** — "Territory information not available for this location."
4. **Error** — "Territory information unavailable." (silent console.error)

Territory lookup fires on `selectedFeature` change inside HexDetailPanel via `useEffect`.

---

### Citation button

On click, formats and copies to clipboard:
```
Hakai Institute ({YEAR}). Kelp canopy monitoring — British Columbia Central Coast.
Hexagon {HEX_ID} ({LAT}°N, {LNG}°W). KelpExplorer v2. Accessed {TODAY}.
```
`TODAY` = `new Date().toISOString().slice(0, 10)`.

Button label: "Cite hex" → "Copied!" for 2 s, then resets. Uses `navigator.clipboard.writeText`.

---

### Copy link button

On click, copies:
```
{window.location.origin}{window.location.pathname}?hex={HEX_ID}&lat={LAT}&lng={LNG}&zoom={ZOOM}
```
`ZOOM` from `mapRef.current?.getZoom().toFixed(1)`.

Same 2-second "Copied!" feedback pattern.

---

## Files Changed / Created

| Action | File |
|---|---|
| Modified | `index.html` — Google Fonts |
| Modified | `src/components/Map.jsx` — overlays, new state, new props |
| Modified | `src/components/LeftSidebar.jsx` — remove Legend, extent toggle |
| Modified | `src/pages/MapPage.jsx` — swap BottomBar→HexDetailPanel, pass new Map props |
| Deleted | `src/components/BottomBar.jsx` |
| Created | `src/components/HexDetailPanel.jsx` |
| Created | `src/components/charts/ScatterTrendChart.jsx` |
| Created | `src/utils/regression.js` (extracted from BottomBar) |
| Created | `src/utils/territoryLookup.js` |

---

## Out of Scope

- Basemap switching (Field/Terrain/Satellite) — deferred
- Extent boundary checkbox — deferred
- Place name lookup (hex name like "Choked Passage") — show hex ID instead
- URL-based hex restoration on page load (deep-link parsing) — deferred
- AOIRightPanel reskin — separate task
