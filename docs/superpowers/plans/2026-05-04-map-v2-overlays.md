# Map v2 Overlays + Right Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the v2 "Field Journal" redesign into the React app — replacing Mapbox default controls with custom map overlays and replacing the BottomBar slide-up panel with a fixed right-side HexDetailPanel.

**Architecture:** Extract OLS regression into a shared utility, create a pure-SVG scatter-trend chart, build a new HexDetailPanel that reads yearly data directly from GeoJSON feature properties, and wire everything up in MapPage. Map.jsx gains new state (hoverInfo, mapCoords, legendMaxKelp) and custom overlay JSX; LeftSidebar loses the Legend component.

**Tech Stack:** React, Mapbox GL JS, `@turf/bbox` (already installed), Vitest, oklch CSS colors, Google Fonts (Newsreader + JetBrains Mono).

---

## File Map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/utils/regression.js` | OLS regression — slope, r², p-value, CI helper |
| Create | `src/utils/regression.test.js` | Unit tests for regression.js |
| Create | `src/utils/territoryLookup.js` | native-land.ca API fetch with module-level cache |
| Create | `src/utils/territoryLookup.test.js` | Unit tests for territory lookup |
| Create | `src/components/charts/ScatterTrendChart.jsx` | Pure-SVG scatter + OLS + CI + moving-average chart |
| Modify | `index.html` | Add Google Fonts (Newsreader, JetBrains Mono, Instrument Sans) |
| Modify | `src/components/Map.jsx` | Remove Mapbox controls; add state + listeners + overlay JSX |
| Modify | `src/components/LeftSidebar.jsx` | Remove Legend import/usage and `onExtentVisibilityChange` prop |
| Modify | `src/pages/MapPage.jsx` | Remove BottomBar; add HexDetailPanel; fix LeftSidebar props |
| Create | `src/components/HexDetailPanel.jsx` | Fixed right panel — stats grid, chart, territory card, share buttons |
| Delete | `src/components/BottomBar.jsx` | Replaced entirely by HexDetailPanel |

---

## Task 1: Extract OLS regression to `src/utils/regression.js`

**Files:**
- Create: `src/utils/regression.js`
- Create: `src/utils/regression.test.js`

This is the foundation used by ScatterTrendChart (Task 3) and HexDetailPanel (Task 7).

The existing `computeRegression` in `src/components/charts/AOISummaryChart.jsx:532-607` is the source of truth for the algorithm. The new function differs only in return shape — it drops `regressionLine` and `changePerYear`, adds `stderr` (standard error of the slope) and a `ciAt(year)` closure that returns the 95% CI half-width at a given year for the mean-response confidence band.

- [ ] **Step 1: Write the failing test**

Create `src/utils/regression.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { computeOLS } from './regression';

describe('computeOLS', () => {
  it('returns degenerate result for fewer than 5 points', () => {
    const r = computeOLS([{ year: 2020, value: 100 }, { year: 2021, value: 200 }]);
    expect(r.isSignificant).toBe(false);
    expect(r.slope).toBe(0);
    expect(r.r2).toBe(0);
  });

  it('detects perfect positive slope with r2=1', () => {
    const pts = Array.from({ length: 10 }, (_, i) => ({ year: 2000 + i, value: 1000 + i * 200 }));
    const r = computeOLS(pts);
    expect(r.slope).toBeCloseTo(200, 1);
    expect(r.r2).toBeCloseTo(1, 5);
    expect(r.trend).toBe('Increasing');
  });

  it('detects negative slope', () => {
    const pts = Array.from({ length: 10 }, (_, i) => ({ year: 2000 + i, value: 5000 - i * 300 }));
    const r = computeOLS(pts);
    expect(r.slope).toBeCloseTo(-300, 1);
    expect(r.trend).toBe('Decreasing');
  });

  it('ciAt returns a positive number at any year', () => {
    const pts = Array.from({ length: 10 }, (_, i) => ({ year: 2000 + i, value: 1000 + i * 100 + (i % 3) * 50 }));
    const r = computeOLS(pts);
    expect(r.ciAt(2005)).toBeGreaterThan(0);
  });

  it('ciAt returns larger values further from the mean year', () => {
    const pts = Array.from({ length: 10 }, (_, i) => ({ year: 2000 + i, value: 1000 + i * 100 + (i % 3) * 50 }));
    const r = computeOLS(pts);
    // mean year ≈ 2004.5 → point at 2000 is further than at 2004
    expect(r.ciAt(2000)).toBeGreaterThan(r.ciAt(2004));
  });

  it('stderr is positive for noisy data', () => {
    const pts = Array.from({ length: 10 }, (_, i) => ({ year: 2000 + i, value: 1000 + i * 50 + (i % 5) * 200 }));
    const r = computeOLS(pts);
    expect(r.stderr).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
npx vitest run src/utils/regression.test.js
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create `src/utils/regression.js`**

```js
export function computeOLS(dataPoints) {
  if (dataPoints.length < 5) {
    return { slope: 0, intercept: 0, r2: 0, pValue: 1, stderr: 0, isSignificant: false, trend: 'Stable', ciAt: () => 0 };
  }

  const n = dataPoints.length;
  const years = dataPoints.map(d => d.year);
  const values = dataPoints.map(d => d.value);

  const sumX = years.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = years.reduce((acc, x, i) => acc + x * values[i], 0);
  const sumX2 = years.reduce((acc, x) => acc + x * x, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  const xbar = sumX / n;
  const ssTotal = values.reduce((acc, y) => acc + Math.pow(y - meanY, 2), 0);
  const ssResidual = values.reduce((acc, y, i) => acc + Math.pow(y - (slope * years[i] + intercept), 2), 0);
  const r2 = ssTotal > 0 ? 1 - ssResidual / ssTotal : 0;

  const sxx = sumX2 - (sumX * sumX) / n;
  const mse = ssResidual / (n - 2);
  const stderr = Math.sqrt(mse / sxx);
  const tStat = Math.abs(slope / stderr);
  const df = n - 2;

  const tCritical = { 1:12.706, 2:4.303, 3:3.182, 4:2.776, 5:2.571, 6:2.447, 7:2.365, 8:2.306, 9:2.262, 10:2.228, 15:2.131, 20:2.086, 30:2.042, 40:2.021, 60:2.0, 120:1.98 };
  let criticalValue = 1.96;
  if      (df <= 10) criticalValue = tCritical[df] || 1.96;
  else if (df <= 15) criticalValue = tCritical[15];
  else if (df <= 20) criticalValue = tCritical[20];
  else if (df <= 30) criticalValue = tCritical[30];
  else if (df <= 40) criticalValue = tCritical[40];

  const isSignificant = tStat > criticalValue;
  let pValue = 0.1;
  if      (tStat > 4)             pValue = 0.001;
  else if (tStat > 3)             pValue = 0.01;
  else if (tStat > 2.5)           pValue = 0.02;
  else if (tStat > criticalValue) pValue = 0.04;

  const ciAt = (year) => 1.96 * Math.sqrt(mse * (1 / n + Math.pow(year - xbar, 2) / sxx));

  return { slope, intercept, r2, pValue, stderr, isSignificant, trend: slope > 0 ? 'Increasing' : slope < 0 ? 'Decreasing' : 'Stable', ciAt };
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx vitest run src/utils/regression.test.js
```

Expected: all 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/regression.js src/utils/regression.test.js
git commit -m "feat: extract OLS regression utility with CI helper"
```

---

## Task 2: Create `src/utils/territoryLookup.js`

**Files:**
- Create: `src/utils/territoryLookup.js`
- Create: `src/utils/territoryLookup.test.js`

Fetches First Nations territory names from native-land.ca for a given lat/lng, caching results by rounded coordinate key to avoid re-fetching when the same hex is opened multiple times.

- [ ] **Step 1: Write the failing test**

Create `src/utils/territoryLookup.test.js`:

```js
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { lookupTerritories, _clearCache } from './territoryLookup';

describe('lookupTerritories', () => {
  beforeEach(() => {
    _clearCache();
    vi.unstubAllGlobals();
  });

  it('returns territory names from API response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        features: [
          { properties: { Name: 'Heiltsuk' } },
          { properties: { Name: 'Wuikinuxv' } },
        ],
      }),
    }));
    const names = await lookupTerritories(51.651, -127.984);
    expect(names).toEqual(['Heiltsuk', 'Wuikinuxv']);
  });

  it('caches result — fetch called only once for same coordinates', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ features: [{ properties: { Name: 'Heiltsuk' } }] }),
    });
    vi.stubGlobal('fetch', mockFetch);
    await lookupTerritories(51.651, -127.984);
    await lookupTerritories(51.6514, -127.9841); // rounds to same key
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('throws on non-ok HTTP response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(lookupTerritories(51.0, -127.0)).rejects.toThrow('Territory lookup failed');
  });

  it('returns empty array when features is empty', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ features: [] }),
    }));
    const names = await lookupTerritories(48.0, -123.0);
    expect(names).toEqual([]);
  });

  it('filters out features with no Name property', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        features: [
          { properties: { Name: 'Heiltsuk' } },
          { properties: {} },
        ],
      }),
    }));
    const names = await lookupTerritories(51.0, -127.0);
    expect(names).toEqual(['Heiltsuk']);
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
npx vitest run src/utils/territoryLookup.test.js
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create `src/utils/territoryLookup.js`**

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

export function _clearCache() {
  cache.clear();
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx vitest run src/utils/territoryLookup.test.js
```

Expected: all 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/territoryLookup.js src/utils/territoryLookup.test.js
git commit -m "feat: add territory lookup utility with caching"
```

---

## Task 3: Create `src/components/charts/ScatterTrendChart.jsx`

**Files:**
- Create: `src/components/charts/ScatterTrendChart.jsx`

Pure presentational SVG scatter chart. Uses `computeOLS` from regression.js. No D3, no external deps — all math inline.

Props:
- `yearlyData`: `Array<{ year: number, value: number | null }>` — full range for this source (null = no data that year)
- `selectedYear`: `number` — draws the vertical dashed marker
- `height`: `number` — optional, default `169`

**SVG math (viewBox `0 0 300 169`):**
```
PAD = { top: 12, right: 10, bottom: 22, left: 42 }
PW  = 300 - 42 - 10 = 248   (horizontal plot pixels)
PH  = 169 - 12 - 22 = 135   (vertical plot pixels)

xScale(year)  = 42 + ((year - minYear) / (maxYear - minYear)) * 248
yScale(value) = 12 + 135 - (value / maxValue) * 135   // 0 at bottom (y=147), max at top (y=12)

maxValue = max of all non-null values (or 1 to avoid division by zero)
```

**5-year centred moving average:**
```
For each year Y in non-null data:
  window = non-null values where year ∈ [Y-2, Y+2]
  movAvg[Y] = mean(window)
Only emit if len(non-null data) >= 6
```

**CI band polygon (using ciAt from computeOLS):**
```
filtered = dataPoints where value !== null
ols = computeOLS(filtered)
for each year in [minYear..maxYear]:
  yHat = slope * year + intercept
  ci   = ols.ciAt(year)
  topPts.push(xScale(year), yScale(yHat + ci))
  botPts.push(xScale(year), yScale(yHat - ci))
polygon = topPts.concat(botPts.reverse())
```

- [ ] **Step 1: Create `src/components/charts/ScatterTrendChart.jsx`**

```jsx
/* eslint-disable react/prop-types */
import { computeOLS } from '../../utils/regression';

const PAD = { top: 12, right: 10, bottom: 22, left: 42 };
const VW = 300;
const VH = 169;
const PW = VW - PAD.left - PAD.right;
const PH = VH - PAD.top - PAD.bottom;

function xS(year, minY, maxY) {
  if (maxY === minY) return PAD.left + PW / 2;
  return PAD.left + ((year - minY) / (maxY - minY)) * PW;
}
function yS(value, maxVal) {
  const bottom = PAD.top + PH;
  if (maxVal <= 0) return bottom;
  return bottom - (value / maxVal) * PH;
}
function fmtM2(v) {
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}km²`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(0)}k`;
  return String(Math.round(v));
}

export default function ScatterTrendChart({ yearlyData, selectedYear, height = VH }) {
  if (!yearlyData || yearlyData.length === 0) return null;

  const valid = yearlyData.filter(d => d.value !== null && d.value !== undefined);
  const years = yearlyData.map(d => d.year);
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const maxValue = valid.length > 0 ? Math.max(...valid.map(d => d.value), 1) : 1;

  // OLS on valid points
  const ols = valid.length >= 5 ? computeOLS(valid) : null;

  // 5-year centred moving average
  const movAvg = valid.length >= 6
    ? valid.map(({ year }) => {
        const window = valid.filter(d => d.year >= year - 2 && d.year <= year + 2);
        return { year, ma: window.reduce((s, d) => s + d.value, 0) / window.length };
      })
    : [];

  // CI band polygon
  let ciPolygon = '';
  if (ols) {
    const bandYears = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i);
    const top = bandYears.map(y => {
      const yHat = ols.slope * y + ols.intercept;
      return `${xS(y, minYear, maxYear).toFixed(1)},${yS(yHat + ols.ciAt(y), maxValue).toFixed(1)}`;
    });
    const bot = [...bandYears].reverse().map(y => {
      const yHat = ols.slope * y + ols.intercept;
      return `${xS(y, minYear, maxYear).toFixed(1)},${yS(yHat - ols.ciAt(y), maxValue).toFixed(1)}`;
    });
    ciPolygon = [...top, ...bot].join(' ');
  }

  // Grid lines at 25% intervals
  const gridLines = [0.25, 0.5, 0.75, 1.0].map(pct => {
    const y = yS(maxValue * pct, maxValue);
    return { y, label: fmtM2(maxValue * pct) };
  });

  // X-axis tick years
  const tickCount = Math.min(5, maxYear - minYear + 1);
  const step = Math.max(1, Math.round((maxYear - minYear) / (tickCount - 1)));
  const xTicks = [];
  for (let y = minYear; y <= maxYear; y += step) xTicks.push(y);
  if (xTicks[xTicks.length - 1] !== maxYear) xTicks.push(maxYear);

  const monoFont = "'JetBrains Mono', monospace";
  const bottom = PAD.top + PH;

  return (
    <svg
      viewBox={`0 0 ${VW} ${VH}`}
      height={height}
      width="100%"
      style={{ display: 'block', overflow: 'visible' }}
    >
      {/* Grid lines */}
      {gridLines.map(({ y, label }) => (
        <g key={y}>
          <line x1={PAD.left} y1={y} x2={VW - PAD.right} y2={y}
            stroke="oklch(0.88 0.012 85 / 0.5)" strokeWidth="0.5" />
          <text x={PAD.left - 3} y={y + 2.5} textAnchor="end"
            fontFamily={monoFont} fontSize="6" fill="oklch(0.5 0.01 240)">{label}</text>
        </g>
      ))}

      {/* Baseline */}
      <line x1={PAD.left} y1={bottom} x2={VW - PAD.right} y2={bottom}
        stroke="oklch(0.88 0.012 85)" strokeWidth="0.75" />

      {/* CI band */}
      {ciPolygon && (
        <polygon points={ciPolygon} fill="oklch(0.35 0.05 200 / 0.10)" stroke="none" />
      )}

      {/* Moving average line */}
      {movAvg.length >= 2 && (
        <polyline
          points={movAvg.map(({ year, ma }) =>
            `${xS(year, minYear, maxYear).toFixed(1)},${yS(ma, maxValue).toFixed(1)}`
          ).join(' ')}
          fill="none"
          stroke="oklch(0.35 0.05 200)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}

      {/* OLS trend line */}
      {ols && (
        <line
          x1={xS(minYear, minYear, maxYear)} y1={yS(ols.slope * minYear + ols.intercept, maxValue)}
          x2={xS(maxYear, minYear, maxYear)} y2={yS(ols.slope * maxYear + ols.intercept, maxValue)}
          stroke={ols.slope < 0 ? 'oklch(0.50 0.20 25)' : 'oklch(0.50 0.14 145)'}
          strokeWidth="1.5"
        />
      )}

      {/* Scatter dots */}
      {valid.map(({ year, value }) => (
        <circle
          key={year}
          cx={xS(year, minYear, maxYear)}
          cy={yS(value, maxValue)}
          r="2"
          fill="oklch(0.35 0.05 200)"
        />
      ))}

      {/* Selected year marker */}
      {selectedYear >= minYear && selectedYear <= maxYear && (
        <line
          x1={xS(selectedYear, minYear, maxYear)} y1={PAD.top}
          x2={xS(selectedYear, minYear, maxYear)} y2={bottom}
          stroke="oklch(0.68 0.11 75)"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
      )}

      {/* X-axis tick labels */}
      {xTicks.map(y => (
        <text key={y} x={xS(y, minYear, maxYear)} y={bottom + 9}
          textAnchor="middle" fontFamily={monoFont} fontSize="7" fill="oklch(0.5 0.01 240)">
          {y}
        </text>
      ))}
    </svg>
  );
}
```

- [ ] **Step 2: Verify the file was written correctly**

```bash
node -e "const fs = require('fs'); const txt = fs.readFileSync('src/components/charts/ScatterTrendChart.jsx','utf8'); console.log('lines:', txt.split('\n').length, 'ok:', txt.includes('computeOLS'))"
```

Expected output: `lines: <N> ok: true`

- [ ] **Step 3: Commit**

```bash
git add src/components/charts/ScatterTrendChart.jsx
git commit -m "feat: add ScatterTrendChart SVG component"
```

---

## Task 4: Add Google Fonts to `index.html`

**Files:**
- Modify: `index.html`

Replace the existing Roboto font link with the design system fonts.

- [ ] **Step 1: Update `index.html`**

In `index.html`, find and replace:
```html
    <!-- Google Fonts - Roboto -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,300;0,400;0,500;0,700;1,400&display=swap"
      rel="stylesheet"
    />
```

Replace with:
```html
    <!-- Google Fonts - Field Journal design system -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=JetBrains+Mono:wght@400;500&family=Instrument+Sans:wght@400;500&display=swap"
      rel="stylesheet"
    />
```

- [ ] **Step 2: Commit**

```bash
git add index.html
git commit -m "feat: update Google Fonts to Field Journal design system"
```

---

## Task 5: Update `src/components/Map.jsx` — overlays

**Files:**
- Modify: `src/components/Map.jsx`

Five changes to Map.jsx, applied in order:

**5a — Remove Mapbox NavigationControl + ScaleControl (lines ~1117–1126):**

**5b — Add new state + refs near the top of the component (after existing state declarations ~line 91):**

**5c — Add mousemove listener + update zoom handler:**

**5d — Add dataBoundsRef assignment at fitBounds call (~line 1534):**

**5e — Add inspector useEffect + legend-max useEffect + augment click handler properties with `_lat`/`_lng`:**

**5f — Replace return JSX with full overlay set:**

- [ ] **Step 1: Remove NavigationControl and ScaleControl**

In `src/components/Map.jsx`, find and delete these lines (~1117–1126):
```js
          // Add navigation controls
          map.current.addControl(
            new mapboxgl.NavigationControl(),
            "bottom-right",
          );
          const scale = new mapboxgl.ScaleControl({
            maxWidth: 55,
          });

          map.current.addControl(scale, "bottom-left");
```

- [ ] **Step 2: Add new state and refs**

After the existing state block (after line ~`const [extentVisible, setExtentVisible] = useState(false);`), add:

```js
  // Overlay state
  const [hoverInfo, setHoverInfo] = useState(null); // { id, label, value }
  const [mapCoords, setMapCoords] = useState({ lat: '50.800', lng: '128.500', zoom: '10.0' });
  const [legendMaxKelp, setLegendMaxKelp] = useState(0);
  const dataBoundsRef = useRef(null);
```

- [ ] **Step 3: Add mousemove listener inside the map init useEffect**

Inside the map init `useEffect`, after the zoom handler (`map.current.on("zoom", () => {...})`), add:

```js
      // Update coordinate readout on mouse move
      map.current.on('mousemove', (e) => {
        setMapCoords({
          lat: e.lngLat.lat.toFixed(3),
          lng: Math.abs(e.lngLat.lng).toFixed(3),
          zoom: map.current.getZoom().toFixed(1),
        });
      });
```

Also update the existing zoom handler to also update the zoom in mapCoords. Find:
```js
      map.current.on("zoom", () => {
        if (setCurrentZoom && map.current) {
          setCurrentZoom(map.current.getZoom());
        }
      });
```

Replace with:
```js
      map.current.on("zoom", () => {
        if (setCurrentZoom && map.current) {
          const zoom = map.current.getZoom();
          setCurrentZoom(zoom);
          setMapCoords(prev => ({ ...prev, zoom: zoom.toFixed(1) }));
        }
      });
```

- [ ] **Step 4: Store dataBoundsRef at fitBounds call**

Find (~line 1534):
```js
          map.current.fitBounds(bounds, {
            padding: 50,
            duration: 0,
          });
```

Replace with:
```js
          dataBoundsRef.current = bounds;
          map.current.fitBounds(bounds, {
            padding: 50,
            duration: 0,
          });
```

- [ ] **Step 5: Augment click-handler feature properties with `_lat`/`_lng`**

The satellite, sentinel, planet, drone, aco, and region click handlers set state with `feature.properties`. We need to add the bounding-box centroid to each one. `bbox` is already imported (`import bbox from "@turf/bbox"`).

Find the satellite `onSelect` callback (~line 1404):
```js
              onSelect: (feature) => {
                selectedHexId = feature.id;
                setSelectedHexagon(feature.properties);
```
Replace with:
```js
              onSelect: (feature) => {
                selectedHexId = feature.id;
                const [minX, minY, maxX, maxY] = bbox(feature);
                setSelectedHexagon({ ...feature.properties, _lat: (minY + maxY) / 2, _lng: (minX + maxX) / 2 });
```

Find the ACO `onSelect` callback (~line 1773):
```js
              onSelect: (feature) => {
                  selectedACOId = feature.properties._featureId;
                  const regionName = feature.properties.GRID_ID || "Unknown";
                  setSelectedACOPolygon({
                    regionName,
                    properties: feature.properties,
                  });
```
Replace with:
```js
              onSelect: (feature) => {
                  selectedACOId = feature.properties._featureId;
                  const regionName = feature.properties.GRID_ID || "Unknown";
                  const [minX, minY, maxX, maxY] = bbox(feature);
                  setSelectedACOPolygon({
                    regionName,
                    properties: { ...feature.properties, _lat: (minY + maxY) / 2, _lng: (minX + maxX) / 2 },
                  });
```

Find the drone `onSelect` callback (~line 2076):
```js
              onSelect: (feature) => {
                  selectedDroneId = feature.properties._featureId;
                  const hexId =
                    feature.properties.GRID_ID ||
                    feature.properties.id ||
                    "Unknown";
                  setSelectedDronePolygon({
                    hexId,
                    properties: feature.properties,
                  });
```
Replace with:
```js
              onSelect: (feature) => {
                  selectedDroneId = feature.properties._featureId;
                  const hexId = feature.properties.GRID_ID || feature.properties.id || "Unknown";
                  const [minX, minY, maxX, maxY] = bbox(feature);
                  setSelectedDronePolygon({
                    hexId,
                    properties: { ...feature.properties, _lat: (minY + maxY) / 2, _lng: (minX + maxX) / 2 },
                  });
```

Find the region click handler (~line 1039):
```js
            setSelectedRegion(feature.properties);
```
Replace with:
```js
            const [rMinX, rMinY, rMaxX, rMaxY] = bbox(feature);
            setSelectedRegion({ ...feature.properties, _lat: (rMinY + rMaxY) / 2, _lng: (rMinX + rMaxX) / 2 });
```

- [ ] **Step 6: Add inspector useEffect (parallel mousemove/mouseleave on all hex/region layers)**

Add this new useEffect after the existing `layerVisibility` useEffects (before the map initialization useEffect that starts at ~line 1072):

```js
  // Inspector: hover label overlay for all hex/region layers
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;

    const layers = [
      { id: 'kelp-hexagons-fill',     labelKey: 'GRID_ID',   dataType: 'satellite' },
      { id: 'sentinel-hexagons-fill', labelKey: 'GRID_ID',   dataType: 'sentinel' },
      { id: 'planet-hexagons-fill',   labelKey: 'GRID_ID',   dataType: 'planet' },
      { id: 'drone-hexagons-fill',    labelKey: 'GRID_ID',   dataType: 'drone' },
      { id: 'aco-hexagons-fill',      labelKey: 'GRID_ID',   dataType: 'aco' },
      { id: 'dfo-regions-fill',       labelKey: 'MGMT_A_ID', dataType: 'regions' },
    ];

    const handlers = layers.map(({ id, labelKey, dataType }) => {
      const onMove = (e) => {
        if (!e.features?.length) return;
        const props = e.features[0].properties;
        const label = props[labelKey] || '—';
        const yearKey = `nKelp_Sum_${selectedYearRef.current}`;
        const raw = props[yearKey];
        let value = '—';
        if (raw !== undefined && raw !== null) {
          const m2 = dataType === 'regions' ? raw * 900 : raw;
          value = m2 >= 1e6
            ? `${(m2 / 1e6).toFixed(2)} km²`
            : `${Math.round(m2).toLocaleString()} m²`;
        }
        setHoverInfo({ id: label, value });
      };
      const onLeave = () => setHoverInfo(null);

      if (map.current.getLayer(id)) {
        map.current.on('mousemove', id, onMove);
        map.current.on('mouseleave', id, onLeave);
      }
      return { id, onMove, onLeave };
    });

    return () => {
      handlers.forEach(({ id, onMove, onLeave }) => {
        if (map.current?.getLayer(id)) {
          map.current.off('mousemove', id, onMove);
          map.current.off('mouseleave', id, onLeave);
        }
      });
    };
  }, [isDataLoaded]);
```

- [ ] **Step 7: Add legend-max useEffect**

Add this useEffect alongside the one above:

```js
  // Keep legend max in sync with visible layer
  useEffect(() => {
    if (!map.current || !isDataLoaded) return;
    if      (layerVisibility.drone)    setLegendMaxKelp(map.current._droneMaxKelp || 0);
    else if (layerVisibility.aco)      setLegendMaxKelp(map.current._acoMaxKelp || 0);
    else if (layerVisibility.sentinel) setLegendMaxKelp(map.current._sentinelMaxKelpValue || 0);
    else if (layerVisibility.planet)   setLegendMaxKelp(map.current._planetMaxKelpValue || 0);
    else                               setLegendMaxKelp(map.current._overallMaxKelpValue || 0);
  }, [layerVisibility, isDataLoaded]);
```

- [ ] **Step 8: Determine the active source label for the legend**

This is a derived value needed in the return JSX. Add a helper inside the component body (before the return):

```js
  const activeLegendSource = layerVisibility.drone
    ? 'Drone'
    : layerVisibility.aco
      ? 'ACO'
      : layerVisibility.sentinel
        ? 'Sentinel-2'
        : layerVisibility.planet
          ? 'Planet'
          : 'Landsat';
```

- [ ] **Step 9: Replace return JSX with overlays**

Find the current return block (from `return (` to the closing `</>`):
```jsx
  return (
    <>
      {/* Loading overlay */}
      <div
        ...
      </div>

      {/* Map container */}
      <div
        ref={mapContainer}
        ...
      />
    </>
  );
```

Replace with:

```jsx
  const mono = "'JetBrains Mono', monospace";
  const serif = "'Newsreader', Georgia, serif";
  const ink = 'oklch(0.20 0.012 240)';
  const caption = 'oklch(0.52 0.008 240)';
  const paper = 'oklch(0.975 0.006 85)';
  const rule = 'oklch(0.88 0.012 85)';
  const kelp = 'oklch(0.38 0.06 200)';

  return (
    <>
      {/* Loading overlay */}
      <div
        style={{
          position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
          backgroundColor: '#f0f0f0', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1,
          transition: 'opacity 0.3s ease-out',
          opacity: isDataLoaded ? 0 : 1,
          pointerEvents: isDataLoaded ? 'none' : 'auto',
        }}
      >
        <div style={{ textAlign: 'center', fontSize: '24px', color: '#333' }}>
          Loading Kelp Explorer...
        </div>
      </div>

      {/* Map container */}
      <div ref={mapContainer} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />

      {/* ── Compass ── */}
      <div style={{ position: 'absolute', right: 14, top: 14, zIndex: 5, pointerEvents: 'none', width: 32, height: 32 }}>
        <svg viewBox="0 0 32 32" width="32" height="32">
          <circle cx="16" cy="16" r="15" fill={paper} stroke={rule} strokeWidth="1"/>
          <polygon points="16,4 13,16 16,14 19,16" fill={ink}/>
          <polygon points="16,28 13,16 16,18 19,16" fill={caption}/>
          <text x="16" y="10" textAnchor="middle" fontFamily={mono} fontSize="5" fill={ink} fontWeight="500">N</text>
          <text x="16" y="27" textAnchor="middle" fontFamily={mono} fontSize="5" fill={caption}>S</text>
        </svg>
      </div>

      {/* ── Zoom controls ── */}
      <div style={{ position: 'absolute', right: 14, top: 74, zIndex: 5, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {[
          { label: '+', title: 'Zoom in',  action: () => map.current?.zoomIn() },
          { label: '−', title: 'Zoom out', action: () => map.current?.zoomOut() },
          { label: '⊙', title: 'Recenter', action: () => dataBoundsRef.current && map.current?.fitBounds(dataBoundsRef.current, { padding: 50 }) },
        ].map(({ label, title, action }) => (
          <button key={label} title={title} onClick={action}
            style={{
              width: 28, height: 28, border: `1px solid ${rule}`, borderRadius: 4,
              background: paper, color: ink, fontFamily: mono, fontSize: 14,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              lineHeight: 1,
            }}>
            {label}
          </button>
        ))}
      </div>

      {/* ── Floating legend ── */}
      {isDataLoaded && (
        <div style={{
          position: 'absolute', right: 74, top: 14, zIndex: 5, pointerEvents: 'none',
          width: 192, background: paper, border: `1px solid ${rule}`, borderRadius: 6,
          padding: '8px 10px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontFamily: mono, fontSize: 9, color: caption }}>{activeLegendSource}</span>
            <span style={{ fontFamily: mono, fontSize: 9, color: caption }}>{selectedYear}</span>
          </div>
          <div style={{ height: 8, borderRadius: 2, background: 'linear-gradient(to right, white, #ffffcc, #c7e9b4, #7fcdbb, #41b6c4, #1d91c0, #225ea8, #253494, #081d58)', marginBottom: 4 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: mono, fontSize: 8, color: caption }}>0</span>
            <span style={{ fontFamily: mono, fontSize: 8, color: caption }}>
              {legendMaxKelp >= 1e6 ? `${(legendMaxKelp / 1e6).toFixed(1)} km²` : `${Math.round(legendMaxKelp / 1000)}k m²`}
            </span>
          </div>
        </div>
      )}

      {/* ── Inspector tag ── */}
      {hoverInfo && (
        <div style={{
          position: 'absolute', left: 14, bottom: 48, zIndex: 5, pointerEvents: 'none',
          background: paper, border: `1px solid ${rule}`, borderRadius: 4,
          padding: '4px 8px', display: 'flex', gap: 8, alignItems: 'center',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        }}>
          <span style={{ fontFamily: mono, fontSize: 10, color: kelp, fontWeight: 500 }}>{hoverInfo.id}</span>
          <span style={{ fontFamily: mono, fontSize: 10, color: ink }}>{hoverInfo.value}</span>
        </div>
      )}

      {/* ── Scale bar ── */}
      <div style={{ position: 'absolute', left: 16, bottom: 12, zIndex: 5, pointerEvents: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <div style={{ width: 60, height: 3, background: `linear-gradient(to right, ${ink} 33%, transparent 33%, transparent 66%, ${ink} 66%)`, borderTop: `1px solid ${ink}`, borderBottom: `1px solid ${ink}` }} />
          <span style={{ fontFamily: mono, fontSize: 8, color: caption }}>0 · 10 · 20 km</span>
        </div>
      </div>

      {/* ── Coordinate readout ── */}
      <div style={{ position: 'absolute', right: 8, bottom: 34, zIndex: 5, pointerEvents: 'none' }}>
        <span style={{ fontFamily: mono, fontSize: 9, color: caption }}>
          {mapCoords.lat}°N · {mapCoords.lng}°W · z {mapCoords.zoom}
        </span>
      </div>
    </>
  );
```

- [ ] **Step 10: Run the dev server and visually verify**

```bash
npm run dev
```

Open http://localhost:5173 in a browser. Verify:
- Custom compass appears top-right
- Zoom +/− buttons appear below compass
- Coordinate readout updates as mouse moves
- Legend appears top-right of compass
- Hovering a hex shows inspector tag bottom-left
- Recenter button (⊙) returns to data extent after panning away
- Mapbox default navigation widget is gone

- [ ] **Step 11: Commit**

```bash
git add src/components/Map.jsx
git commit -m "feat: replace Mapbox controls with custom map overlays"
```

---

## Task 6: Update `src/components/LeftSidebar.jsx` — remove Legend

**Files:**
- Modify: `src/components/LeftSidebar.jsx`

The legend now lives in Map.jsx as a floating overlay. Remove it from LeftSidebar. Also remove the `onExtentVisibilityChange` prop (extent boundary checkbox was dropped per spec).

- [ ] **Step 1: Remove Legend import**

Find at top of `src/components/LeftSidebar.jsx`:
```js
import Legend from "./Legend";
```
Delete that line.

- [ ] **Step 2: Remove `onExtentVisibilityChange` from the props destructuring**

Find:
```js
  onExtentVisibilityChange,
```
Delete that line from the destructuring.

- [ ] **Step 3: Remove the Legend JSX block and `kelpStats` prop**

Find and delete the Legend JSX block:
```jsx
          {/* Legend */}
          <Legend
            kelpStats={kelpStats}
            selectedDataSource={selectedDataSource}
            selectedAggregation={selectedAggregation}
            selectedYear={selectedYear}
            currentZoom={currentZoom}
            onExtentVisibilityChange={onExtentVisibilityChange}
          />
```

Also remove `kelpStats` from LeftSidebar's props destructuring (line ~26):
```js
  kelpStats,
```
Delete that line.

- [ ] **Step 4: Verify the dev server still starts cleanly**

```bash
npm run dev
```

Check browser console for import errors. The LeftSidebar should render without a legend section.

- [ ] **Step 5: Commit**

```bash
git add src/components/LeftSidebar.jsx
git commit -m "feat: remove Legend from LeftSidebar (moved to map overlay)"
```

---

## Task 7: Create `src/components/HexDetailPanel.jsx`

**Files:**
- Create: `src/components/HexDetailPanel.jsx`

Fixed right panel. Reads all yearly data from `selectedFeature` (plain feature.properties object, augmented with `_lat`/`_lng` centroid from Task 5). Computes yearlyData arrays inline, shows stats grid, ScatterTrendChart, territory card, share buttons.

**Data helpers (internal to component):**

```js
// Year ranges per source
const YEAR_RANGES = {
  hexagon:  [1984, 2024],
  sentinel: [2015, 2024],
  planet:   [2021, 2025],
  drone:    [2015, 2025],
  aco:      [2020, 2024],
  region:   [1985, 2024],
};

// Build yearlyData array from feature properties
function buildYearlyData(sidebarType, props) {
  const [startYear, endYear] = YEAR_RANGES[sidebarType] || [1984, 2024];
  return Array.from({ length: endYear - startYear + 1 }, (_, i) => {
    const year = startYear + i;
    let value = null;
    if (sidebarType === 'drone') {
      const macro = props[`nKelp_Sum_${year}_Macro`];
      const nereo = props[`nKelp_Sum_${year}_Nereo`];
      const mixed = props[`nKelp_Sum_${year}_Mixed`];
      if (macro !== undefined || nereo !== undefined || mixed !== undefined) {
        value = (macro || 0) + (nereo || 0) + (mixed || 0);
      }
    } else if (sidebarType === 'aco') {
      const macro = props[`nKelp_Sum_${year}_Macro`];
      const nereo = props[`nKelp_Sum_${year}_Nereo`];
      if (macro !== undefined || nereo !== undefined) {
        value = (macro || 0) + (nereo || 0);
      }
    } else if (sidebarType === 'region') {
      const raw = props[`nKelp_Sum_${year}`];
      value = raw !== undefined && raw !== null ? raw * 900 : null;
    } else {
      const raw = props[`nKelp_Sum_${year}`];
      value = raw !== undefined && raw !== null ? raw : null;
    }
    return { year, value };
  });
}

// Get the feature display identifier
function featureId(sidebarType, props) {
  if (sidebarType === 'region') return props.MGMT_A_ID || '—';
  return props.GRID_ID || props.id || '—';
}

// Get dominant species for drone/aco
function dominantSpecies(sidebarType, props) {
  if (sidebarType !== 'drone' && sidebarType !== 'aco') return null;
  const species = sidebarType === 'drone' ? ['Macro', 'Nereo', 'Mixed'] : ['Macro', 'Nereo'];
  const YEAR_RANGES_LOCAL = { drone: [2015, 2025], aco: [2020, 2024] };
  const [s, e] = YEAR_RANGES_LOCAL[sidebarType];
  const totals = {};
  species.forEach(sp => { totals[sp] = 0; });
  for (let y = s; y <= e; y++) {
    species.forEach(sp => {
      totals[sp] += props[`nKelp_Sum_${y}_${sp}`] || 0;
    });
  }
  return species.reduce((best, sp) => totals[sp] > (totals[best] || 0) ? sp : best, species[0]);
}
```

- [ ] **Step 1: Create `src/components/HexDetailPanel.jsx`**

```jsx
/* eslint-disable react/prop-types */
import { useState, useEffect } from 'react';
import ScatterTrendChart from './charts/ScatterTrendChart';
import { computeOLS } from '../utils/regression';
import { lookupTerritories } from '../utils/territoryLookup';

const YEAR_RANGES = {
  hexagon:  [1984, 2024],
  sentinel: [2015, 2024],
  planet:   [2021, 2025],
  drone:    [2015, 2025],
  aco:      [2020, 2024],
  region:   [1985, 2024],
};

function buildYearlyData(sidebarType, props) {
  const [startYear, endYear] = YEAR_RANGES[sidebarType] || [1984, 2024];
  return Array.from({ length: endYear - startYear + 1 }, (_, i) => {
    const year = startYear + i;
    let value = null;
    if (sidebarType === 'drone') {
      const m = props[`nKelp_Sum_${year}_Macro`], n = props[`nKelp_Sum_${year}_Nereo`], x = props[`nKelp_Sum_${year}_Mixed`];
      if (m !== undefined || n !== undefined || x !== undefined) value = (m||0)+(n||0)+(x||0);
    } else if (sidebarType === 'aco') {
      const m = props[`nKelp_Sum_${year}_Macro`], n = props[`nKelp_Sum_${year}_Nereo`];
      if (m !== undefined || n !== undefined) value = (m||0)+(n||0);
    } else if (sidebarType === 'region') {
      const r = props[`nKelp_Sum_${year}`];
      value = r !== undefined && r !== null ? r * 900 : null;
    } else {
      const r = props[`nKelp_Sum_${year}`];
      value = r !== undefined && r !== null ? r : null;
    }
    return { year, value };
  });
}

function featureId(sidebarType, props) {
  if (sidebarType === 'region') return props.MGMT_A_ID || '—';
  return props.GRID_ID || String(props.id || '—');
}

function dominantSpecies(sidebarType, props) {
  if (sidebarType !== 'drone' && sidebarType !== 'aco') return null;
  const species = sidebarType === 'drone' ? ['Macro', 'Nereo', 'Mixed'] : ['Macro', 'Nereo'];
  const [s, e] = YEAR_RANGES[sidebarType];
  const totals = Object.fromEntries(species.map(sp => [sp, 0]));
  for (let y = s; y <= e; y++) species.forEach(sp => { totals[sp] += props[`nKelp_Sum_${y}_${sp}`] || 0; });
  return species.reduce((best, sp) => totals[sp] > totals[best] ? sp : best, species[0]);
}

function fmtM2(v) {
  if (v === null || v === undefined) return '—';
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)} km²`;
  return `${Math.round(v).toLocaleString()} m²`;
}

const TOKEN = {
  paper:   'oklch(0.975 0.006 85)',
  rule:    'oklch(0.88 0.012 85)',
  ink:     'oklch(0.20 0.012 240)',
  caption: 'oklch(0.52 0.008 240)',
  kelp:    'oklch(0.38 0.06 200)',
  ochre:   'oklch(0.68 0.11 75)',
};
const MONO  = "'JetBrains Mono', monospace";
const SERIF = "'Newsreader', Georgia, serif";

function StatCell({ label, value, sub, accent }) {
  return (
    <div style={{ padding: '8px 10px', borderRight: `1px solid ${TOKEN.rule}`, borderBottom: `1px solid ${TOKEN.rule}` }}>
      <div style={{ fontFamily: MONO, fontSize: 9, color: TOKEN.caption, marginBottom: 2 }}>{label}</div>
      <div style={{ fontFamily: MONO, fontSize: 13, color: accent || TOKEN.ink, fontWeight: 500, lineHeight: 1.2 }}>{value}</div>
      {sub && <div style={{ fontFamily: MONO, fontSize: 8, color: TOKEN.caption, marginTop: 1 }}>{sub}</div>}
    </div>
  );
}

export default function HexDetailPanel({ showSidebar, sidebarType, selectedFeature, selectedYear, onClose, mapRef }) {
  const [territory, setTerritory] = useState({ status: 'idle', names: [] });
  const [citeCopied, setCiteCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const visible = showSidebar && sidebarType !== 'aoi';

  // Territory lookup
  useEffect(() => {
    if (!visible || !selectedFeature?._lat) return;
    setTerritory({ status: 'loading', names: [] });
    lookupTerritories(selectedFeature._lat, selectedFeature._lng)
      .then(names => setTerritory({ status: 'loaded', names }))
      .catch(err => { console.error(err); setTerritory({ status: 'error', names: [] }); });
  }, [selectedFeature, visible]);

  if (!visible || !selectedFeature) return null;

  const yearlyData = buildYearlyData(sidebarType, selectedFeature);
  const validData  = yearlyData.filter(d => d.value !== null);
  const ols        = validData.length >= 5 ? computeOLS(validData) : null;

  const currentVal = yearlyData.find(d => d.year === selectedYear)?.value ?? null;
  const baselineEntry = validData[0];
  const hexId = featureId(sidebarType, selectedFeature);
  const lat = selectedFeature._lat?.toFixed(3);
  const lng = selectedFeature._lng ? Math.abs(selectedFeature._lng).toFixed(3) : null;
  const [rangeStart, rangeEnd] = YEAR_RANGES[sidebarType] || [1984, 2024];
  const rangeLabel = `${rangeStart}–${String(rangeEnd).slice(2)}`;
  const domSp = dominantSpecies(sidebarType, selectedFeature);
  const slopeColor = ols?.slope >= 0 ? '#3b82f6' : '#ef4444';

  const handleCite = () => {
    const today = new Date().toISOString().slice(0, 10);
    const text = `Hakai Institute (${selectedYear}). Kelp canopy monitoring — British Columbia Central Coast. Hexagon ${hexId} (${lat}°N, ${lng}°W). KelpExplorer v2. Accessed ${today}.`;
    navigator.clipboard.writeText(text).then(() => {
      setCiteCopied(true);
      setTimeout(() => setCiteCopied(false), 2000);
    });
  };

  const handleCopyLink = () => {
    const zoom = mapRef?.current?.getZoom()?.toFixed(1) ?? '10.0';
    const url = `${window.location.origin}${window.location.pathname}?hex=${encodeURIComponent(hexId)}&lat=${lat}&lng=${lng}&zoom=${zoom}`;
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  return (
    <div style={{
      position: 'fixed', right: 0, top: 56, width: 340, height: 'calc(100vh - 56px)',
      zIndex: 999, overflowY: 'auto', background: TOKEN.paper,
      borderLeft: `1px solid ${TOKEN.rule}`, boxShadow: '-2px 0 12px rgba(0,0,0,0.06)',
    }}>

      {/* ── Hex card ── */}
      <div style={{ padding: '14px 16px 12px', borderBottom: `1px solid ${TOKEN.rule}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontFamily: MONO, fontSize: 8, color: TOKEN.kelp, letterSpacing: '0.08em', marginBottom: 3 }}>§ HEX DETAIL</div>
            <div style={{ fontFamily: SERIF, fontSize: 20, color: TOKEN.ink, lineHeight: 1.1 }}>{hexId}</div>
            {lat && <div style={{ fontFamily: MONO, fontSize: 9, color: TOKEN.caption, marginTop: 4 }}>{lat}°N · {lng}°W</div>}
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: TOKEN.caption, fontSize: 16, padding: 4, lineHeight: 1 }}>✕</button>
        </div>

        {/* 2×2 stats grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', marginTop: 12, border: `1px solid ${TOKEN.rule}`, borderRadius: 4, overflow: 'hidden' }}>
          <StatCell label={`${selectedYear} canopy`} value={fmtM2(currentVal)} />
          <StatCell label={`Baseline (${baselineEntry?.year ?? rangeStart})`} value={fmtM2(baselineEntry?.value ?? null)} />
          <StatCell
            label="Trend (OLS)"
            value={ols ? `${ols.slope >= 0 ? '+' : ''}${Math.round(ols.slope).toLocaleString()} m²/yr` : '—'}
            accent={ols ? slopeColor : undefined}
          />
          {domSp
            ? <StatCell label="Dominant sp." value={domSp} />
            : <div style={{ padding: '8px 10px', borderBottom: `1px solid ${TOKEN.rule}` }} />
          }
        </div>
      </div>

      {/* ── Chart section ── */}
      <div style={{ padding: '12px 16px', borderBottom: `1px solid ${TOKEN.rule}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
          <span style={{ fontFamily: SERIF, fontSize: 12, color: TOKEN.ink }}>Canopy area · annual</span>
          <span style={{ fontFamily: MONO, fontSize: 9, color: TOKEN.caption }}>{rangeLabel}</span>
        </div>
        <ScatterTrendChart yearlyData={yearlyData} selectedYear={selectedYear} height={140} />
        {ols && (
          <div style={{ display: 'flex', gap: 12, marginTop: 6, fontFamily: MONO, fontSize: 9 }}>
            <span style={{ color: TOKEN.caption }}>R² <span style={{ color: TOKEN.ink }}>{ols.r2.toFixed(2)}</span></span>
            <span style={{ color: TOKEN.caption }}>p <span style={{ color: TOKEN.ink }}>{ols.pValue < 0.001 ? '< 0.001' : ols.pValue < 0.01 ? '< 0.01' : ols.pValue < 0.05 ? '< 0.05' : ols.pValue.toFixed(2)}</span></span>
            <span style={{ color: slopeColor }}>{ols.slope >= 0 ? '+' : ''}{Math.round(ols.slope).toLocaleString()} m²/yr</span>
          </div>
        )}
      </div>

      {/* ── Territory card ── */}
      <div style={{ padding: '12px 16px', borderBottom: `1px solid ${TOKEN.rule}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontFamily: MONO, fontSize: 8, color: TOKEN.kelp, letterSpacing: '0.08em' }}>§ CONTEXT</span>
          <span style={{ fontFamily: MONO, fontSize: 8, color: TOKEN.caption }}>Stewardship</span>
        </div>
        {territory.status === 'loading' && (
          <p style={{ fontFamily: MONO, fontSize: 10, color: TOKEN.caption, margin: 0 }}>Looking up territory…</p>
        )}
        {territory.status === 'loaded' && territory.names.length > 0 && (
          <p style={{ fontFamily: MONO, fontSize: 10, color: TOKEN.ink, margin: 0, lineHeight: 1.5 }}>
            This hex sits within the traditional territory of the{' '}
            {territory.names.map((n, i) => (
              <span key={n}><strong>{n}</strong>{i < territory.names.length - 1 ? ', ' : ''}</span>
            ))}{' '}
            Nation{territory.names.length > 1 ? 's' : ''}. Data surfaced here is shared in partnership with First Nations stewardship offices.
          </p>
        )}
        {territory.status === 'loaded' && territory.names.length === 0 && (
          <p style={{ fontFamily: MONO, fontSize: 10, color: TOKEN.caption, margin: 0 }}>Territory information not available for this location.</p>
        )}
        {territory.status === 'error' && (
          <p style={{ fontFamily: MONO, fontSize: 10, color: TOKEN.caption, margin: 0 }}>Territory information unavailable.</p>
        )}
      </div>

      {/* ── Share row ── */}
      <div style={{ padding: '12px 16px', display: 'flex', gap: 8 }}>
        {[
          { label: citeCopied ? 'Copied!' : 'Cite hex', action: handleCite },
          { label: linkCopied ? 'Copied!' : 'Copy link', action: handleCopyLink },
        ].map(({ label, action }) => (
          <button key={label} onClick={action}
            style={{
              flex: 1, padding: '6px 0', border: `1px solid ${TOKEN.rule}`, borderRadius: 4,
              background: TOKEN.paper, color: TOKEN.ink, fontFamily: MONO, fontSize: 10,
              cursor: 'pointer', transition: 'background 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = TOKEN.rule}
            onMouseLeave={e => e.currentTarget.style.background = TOKEN.paper}
          >{label}</button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify the file written**

```bash
node -e "const fs = require('fs'); const t = fs.readFileSync('src/components/HexDetailPanel.jsx','utf8'); console.log('lines:', t.split('\n').length, 'has ScatterTrendChart:', t.includes('ScatterTrendChart'), 'has lookupTerritories:', t.includes('lookupTerritories'))"
```

Expected: `lines: <N> has ScatterTrendChart: true has lookupTerritories: true`

- [ ] **Step 3: Commit**

```bash
git add src/components/HexDetailPanel.jsx
git commit -m "feat: add HexDetailPanel with stats, chart, territory card and share buttons"
```

---

## Task 8: Wire HexDetailPanel into `src/pages/MapPage.jsx`

**Files:**
- Modify: `src/pages/MapPage.jsx`

Remove `BottomBar` import and usage; add `HexDetailPanel` with correct props.

- [ ] **Step 1: Replace BottomBar import with HexDetailPanel**

Find at top of `src/pages/MapPage.jsx`:
```js
import BottomBar from "../components/BottomBar";
```
Replace with:
```js
import HexDetailPanel from "../components/HexDetailPanel";
```

- [ ] **Step 2: Remove the `onExtentVisibilityChange` prop from LeftSidebar JSX only**

The extent checkbox UI is removed from LeftSidebar, but Map.jsx's internal layer-visibility wiring stays intact (so the feature can be re-enabled later from a different UI entry point). Only remove the prop from the `<LeftSidebar ... />` call — leave `extentVisibilityHandlerRef` and `onExtentVisibilityChange={extentVisibilityHandlerRef}` on the Map component untouched.

Find in the `<LeftSidebar ... />` JSX block:
```jsx
        onExtentVisibilityChange={(visible, dataSource) => {
          if (extentVisibilityHandlerRef.current) {
            extentVisibilityHandlerRef.current(visible, dataSource);
          }
        }}
```
Delete those 5 lines only.

- [ ] **Step 2b: Remove `kelpStats` prop from `<LeftSidebar />` in MapPage**

Find in the `<LeftSidebar ... />` JSX block:
```jsx
        kelpStats={getAdjustedStats()}
```
Delete that line.

- [ ] **Step 3: Replace `<BottomBar ... />` with `<HexDetailPanel ... />`**

Find the entire BottomBar usage block:
```jsx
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
```

Replace with:
```jsx
      {/* HexDetailPanel — right sidebar for selected feature detail */}
      <HexDetailPanel
        showSidebar={showSidebar}
        sidebarType={sidebarType}
        selectedFeature={
          sidebarType === 'drone' ? (selectedDronePolygon?.properties ?? null) :
          sidebarType === 'aco'   ? (selectedACOPolygon?.properties ?? null) :
          selectedHexagon ?? selectedRegion ?? null
        }
        selectedYear={selectedYear}
        onClose={() => setShowSidebar(false)}
        mapRef={mapRef}
      />
```

- [ ] **Step 4: Verify the app builds without errors**

```bash
npm run build
```

Expected: Build succeeds with no errors.

- [ ] **Step 5: Run dev server and manually test**

```bash
npm run dev
```

Open http://localhost:5173. Click a satellite hexagon. Verify:
- HexDetailPanel slides in from right (fixed panel below header)
- Shows hex ID, lat/lng coordinates, stats grid
- Shows scatter+OLS chart with current year marker
- Territory card shows "Looking up territory…" then names
- "Cite hex" and "Copy link" buttons copy text to clipboard and show "Copied!" for 2 s
- ✕ button closes panel
- Click a DFO region (switch to satellite → regions in data type toggle): region panel appears with MGMT_A_ID and region stats
- Click a drone hex: drone panel shows species breakdown in dominant sp. cell

- [ ] **Step 6: Commit**

```bash
git add src/pages/MapPage.jsx
git commit -m "feat: wire HexDetailPanel into MapPage, remove BottomBar"
```

---

## Task 9: Delete `src/components/BottomBar.jsx`

**Files:**
- Delete: `src/components/BottomBar.jsx`

BottomBar is no longer imported anywhere. Delete it.

- [ ] **Step 1: Confirm BottomBar has no remaining imports**

```bash
grep -r "BottomBar" src/
```

Expected: no output.

- [ ] **Step 2: Delete the file**

```bash
rm src/components/BottomBar.jsx
```

- [ ] **Step 3: Run the full test suite to confirm nothing broke**

```bash
npm run test
```

Expected: all tests PASS (regression.test.js + territoryLookup.test.js + colorScale.test.js + parallax.test.js).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: delete BottomBar (replaced by HexDetailPanel)"
```

---

## Task 10: Final smoke test

- [ ] **Step 1: Run the full test suite**

```bash
npm run test
```

Expected: all tests PASS.

- [ ] **Step 2: Run the dev server**

```bash
npm run dev
```

- [ ] **Step 3: Manually verify all overlays and panel features**

Checklist:
- [ ] Map loads without console errors
- [ ] Custom compass (N/S pointers) visible top-right
- [ ] Zoom +/− buttons work; ⊙ recenters to data extent
- [ ] Hovering a hex shows inspector tag bottom-left with ID and m² value
- [ ] Coordinate readout bottom-right updates on mouse move; zoom updates on zoom change
- [ ] Floating legend shows source name + year + gradient + scale values
- [ ] No Mapbox navigation widget visible
- [ ] Clicking satellite hex → HexDetailPanel opens on right with stats, chart, territory, share
- [ ] Clicking drone hex → dominant species cell populated
- [ ] Clicking ACO hex → Macro+Nereo canopy total shown
- [ ] Clicking DFO region → MGMT_A_ID shown, 900× pixel conversion applied
- [ ] ✕ closes panel; clicking another hex reopens with new data
- [ ] "Cite hex" copies citation text; feedback resets after 2 s
- [ ] "Copy link" copies URL with hex/lat/lng/zoom params; feedback resets after 2 s
- [ ] Territory card shows correct territory names (or graceful fallback)
- [ ] LeftSidebar no longer contains a legend section
- [ ] AOI panel still works (draw polygon, open AOI panel, HexDetailPanel doesn't conflict)
- [ ] TimeSlider still works during panel-open state

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat: complete map v2 overlays and HexDetailPanel implementation"
```
