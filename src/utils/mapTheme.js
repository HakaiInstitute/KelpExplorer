import { DATASETS } from './dataSources';
import { EXTENT_TILESETS } from './extentTilesets';
import { NO_DATA_PATTERN } from './noDataPattern';
import { searchedSourceId } from './searchStatus';

/**
 * Dark-mode paint overrides for the map. The Hakai "bluewater" basemap already
 * draws roads and labels dark; only its land and water are light, so those are
 * the layers repainted here, plus the app's own layers whose colours were picked
 * for a light map.
 *
 * Light values are read off the live style the first time a layer is darkened
 * and restored from there, so edits to the style in Mapbox Studio still show.
 */
// Neutral, not tinted, so the kelp colours (and the trend map's grey) read true
const DARK_WATER = '#000000';
const DARK_LAND = '#262626';

const BASEMAP_PAINT = [
  ['land', 'background-color', DARK_LAND],
  ['national-park', 'fill-color', DARK_LAND],
  ['water', 'fill-color', DARK_WATER],
  ['water-shadow', 'fill-color', DARK_WATER],
  ['waterway', 'line-color', DARK_WATER],
  ['waterway-shadow', 'line-color', DARK_WATER],
];

const sourceIds = Object.values(DATASETS).map(({ sourceId }) => sourceId);

export const DARK_PAINT = [
  ...BASEMAP_PAINT,
  // Hover edges and footprints are dark lines on the light map
  ...sourceIds.map((id) => [`${id}-outline`, 'line-color', '#ffffff']),
  ...sourceIds.map((id) => [`${id}-nodata`, 'fill-pattern', NO_DATA_PATTERN.dark]),
  // Grey on black needs more alpha than grey on light blue to read
  ...sourceIds.map((id) => [`${searchedSourceId(id)}-fill`, 'fill-color', '#d4d4d4']),
  ...sourceIds.map((id) => [`${searchedSourceId(id)}-fill`, 'fill-opacity', 0.3]),
  ...sourceIds.map((id) => [`${searchedSourceId(id)}-outline`, 'line-color', '#ffffff']),
  ...Object.keys(EXTENT_TILESETS).map((id) => [id, 'line-color', '#f0f0f0']),
  ...sourceIds.map((id) => [`${id}-labels`, 'text-halo-color', DARK_WATER]),
];

const lightPaint = new WeakMap(); // map -> Map<"layer|prop", value>

/**
 * Apply `mode`'s paint to whichever of the overridden layers exist. Safe to call
 * repeatedly — call again after adding layers so they pick up the mode.
 */
export const applyMapColorMode = (map, mode) => {
  if (!lightPaint.has(map)) lightPaint.set(map, new Map());
  const saved = lightPaint.get(map);

  DARK_PAINT.forEach(([layerId, prop, dark]) => {
    if (!map.getLayer(layerId)) return;
    const key = `${layerId}|${prop}`;
    if (mode === 'dark') {
      if (!saved.has(key)) saved.set(key, map.getPaintProperty(layerId, prop));
      map.setPaintProperty(layerId, prop, dark);
    } else if (saved.has(key)) {
      map.setPaintProperty(layerId, prop, saved.get(key));
    }
  });
};
