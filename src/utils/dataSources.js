/**
 * One descriptor per dataset — the static half of what Map.jsx, the sidebars and
 * the charts need to know about a data source.
 *
 * `fallbackYears` / `fallbackSpecies` are a rendering safety net: they seed the UI
 * before the GeoJSON has loaded, and they are all Sentinel ever has (it is never
 * fetched). Once a file loads, its derived coverage wins — see
 * `extractYearCoverage` in datasetYears.js. The guard test in dataSources.test.js
 * keeps these in step with the files in public/.
 */
export const DATASETS = {
  landsat: {
    label: 'Landsat',
    file: 'Landsat_kelp_extent_HexagonsV6_NC_CC_Scaled.json',
    sourceId: 'landsat-hexagons',
    maxProp: '_landsatMaxKelp',
    kind: 'single',
    fallbackYears: { firstYear: 1985, lastYear: 2024 },
  },
  sentinel: {
    label: 'Sentinel',
    file: null,
    sourceId: 'sentinel-hexagons',
    maxProp: '_sentinelMaxKelp',
    kind: 'single',
    fallbackYears: { firstYear: 2020, lastYear: 2024 },
  },
  planet: {
    label: 'Planet - Beta',
    file: 'Planet_Kelp_1kmHex_20260805.geojson',
    sourceId: 'planet-hexagons',
    maxProp: '_planetMaxKelp',
    kind: 'single',
    fallbackYears: { firstYear: 2021, lastYear: 2025 },
  },
  aco: {
    label: 'Aircraft',
    file: 'ACO_V5_Hexagons.json',
    sourceId: 'aco-hexagons',
    maxProp: '_acoMaxKelp',
    kind: 'species',
    idOffset: 3000,
    fallbackYears: { firstYear: 2020, lastYear: 2024 },
    fallbackSpecies: ['Macro', 'Nereo'],
  },
  drone: {
    label: 'Drone',
    file: 'Drone_kelp_hex_summary20251112-134934.geojson',
    sourceId: 'drone-hexagons',
    maxProp: '_droneMaxKelp',
    kind: 'species',
    idOffset: 5000,
    fallbackYears: { firstYear: 2015, lastYear: 2025 },
    fallbackSpecies: ['Macro', 'Nereo'],
  },
};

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
