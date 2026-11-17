/**
 * One descriptor per dataset — everything the map, sidebars, popups, panels and
 * charts need to know about a data source. Adding a dataset means adding an
 * entry here, its file in data/, and its prose (LeftSidebar description and
 * DataPage section); nothing else names datasets individually.
 *
 * - `file`: source GeoJSON in data/, shipped trimmed and gzipped (datasetFile.js).
 *   A dataset without one is not loaded or offered.
 * - `hidden`: ships its file but is not loaded or offered yet (awaiting approval).
 * - `kind`: 'single' carries one total per year (`nKelp_Sum_YYYY`); 'species'
 *   splits each year across species columns (`nKelp_Sum_YYYY_Macro`, ...).
 * - `name` / `label`: short name in prose, and the data source picker label.
 * - `popupTitle` / `panelTitle`: hover popup heading and detail panel heading.
 * - `popup`: hover popup accent and tint. `color`: series colour in AOI charts.
 * - `priority`: wins hover/click over lower priorities where layers overlap.
 * - `labelField`: optional property drawn as a text label on each feature.
 * - `fitOnSelect`: zoom to the dataset when it's picked from far out.
 * - `trendMax`: 'single' only — trend map colour-scale max, as the fitted change
 *   across the range in % of mean area. Refit with scripts/fit-trend-max.mjs.
 *
 * `fallbackYears` / `fallbackSpecies` are a rendering safety net: they seed the UI
 * before the GeoJSON has loaded, and they are all a dataset without a `file` ever
 * has. Once a file loads, its derived coverage wins — see `extractYearCoverage` in
 * datasetYears.js. The guard tests in dataSources.test.js keep these in step with
 * the files in data/ and check every entry is complete.
 */
export const DATASETS = {
  landsat: {
    name: 'Landsat',
    label: 'Landsat',
    popupTitle: 'Landsat',
    panelTitle: 'Landsat satellite data',
    file: 'Landsat_Kelp_10kmHex_20261103.geojson',
    sourceId: 'landsat-hexagons',
    kind: 'single',
    priority: 1,
    popup: { accent: '#08519c', bg: '#eef4fb' },
    color: '#7c3aed',
    trendMax: 200,
    fallbackYears: { firstYear: 1984, lastYear: 2025 },
  },
  sentinel: {
    name: 'Sentinel-2',
    label: 'Sentinel-2 - Beta',
    popupTitle: 'Sentinel-2',
    panelTitle: 'Sentinel-2 satellite data',
    file: 'S2_Kelp_5kmHex_20261117.geojson',
    hidden: false,
    sourceId: 'sentinel-hexagons',
    kind: 'single',
    priority: 1,
    popup: { accent: '#0e7490', bg: '#edf7fa' },
    color: '#2563eb',
    trendMax: 300,
    fallbackYears: { firstYear: 2016, lastYear: 2026 },
  },
  planet: {
    name: 'Planet',
    label: 'Planet - Beta',
    popupTitle: 'Planet',
    panelTitle: 'Planet satellite data',
    file: 'Planet_Kelp_1kmHex_20261103.geojson',
    sourceId: 'planet-hexagons',
    kind: 'single',
    priority: 1,
    popup: { accent: '#047857', bg: '#edf8f3' },
    color: '#0891b2',
    trendMax: 300,
    fallbackYears: { firstYear: 2020, lastYear: 2026 },
  },
  aco: {
    name: 'Aircraft',
    label: 'Aircraft',
    popupTitle: 'Aircraft Survey',
    panelTitle: 'Airplane Survey Data',
    file: 'ACO_V5_Hexagons.json',
    sourceId: 'aco-hexagons',
    kind: 'species',
    priority: 2,
    popup: { accent: '#8b4789', bg: '#f4ebf4' },
    color: '#d97706',
    fallbackYears: { firstYear: 2020, lastYear: 2024 },
    fallbackSpecies: ['Macro', 'Nereo'],
  },
  drone: {
    name: 'Drone',
    label: 'Drone',
    popupTitle: 'Drone Survey',
    panelTitle: 'Drone Survey Data',
    file: 'Drone_kelp_hex_summary20251112-134934.geojson',
    sourceId: 'drone-hexagons',
    kind: 'species',
    priority: 3,
    popup: { accent: '#ff6b35', bg: '#fff5f0' },
    color: '#059669',
    labelField: 'name',
    fitOnSelect: true,
    fallbackYears: { firstYear: 2015, lastYear: 2025 },
    fallbackSpecies: ['Macro', 'Nereo'],
  },
};

/** Datasets that ship a file and aren't hidden, in picker order — the ones the app loads and offers */
export const LOADED_DATASETS = Object.keys(DATASETS).filter(
  (key) => DATASETS[key].file && !DATASETS[key].hidden
);

/** One series per loaded dataset, for charts that compare them */
export const DATASET_SERIES = LOADED_DATASETS.map((key) => ({
  key,
  label: DATASETS[key].name,
  color: DATASETS[key].color,
}));

/** Heading for a dataset's AOI section, e.g. "Planet Satellite" or "Drone Survey" */
export const aoiTitle = (key) =>
  `${DATASETS[key].name} ${DATASETS[key].kind === 'species' ? 'Survey' : 'Satellite'}`;

/** Anchor of a dataset's Data page section; the sidebar links to it */
export const dataSectionId = (key) => `${key}-kelp-data`;
export const dataSectionPath = (key) => `/data#${dataSectionId(key)}`;

const yearsBetween = (firstYear, lastYear) =>
  Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);

/**
 * The fallbacks shaped like the runtime `dataYears` from useKelpData, so state
 * can be seeded with them before any data loads. `years` is filled in from the
 * range so a consumer that iterates it pre-load still gets a usable axis.
 */
export const DEFAULT_DATA_YEARS = Object.fromEntries(
  Object.entries(DATASETS).map(([id, { fallbackYears, fallbackSpecies }]) => [
    id,
    {
      ...fallbackYears,
      years: yearsBetween(fallbackYears.firstYear, fallbackYears.lastYear),
      species: fallbackSpecies ?? [],
    },
  ])
);
