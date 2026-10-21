/**
 * Mirrors the map's view state in the query string so a URL can be shared or
 * reloaded and land on the same data source, place, year, extent layer, map mode and trend range.
 */

import { DATASETS, LOADED_DATASETS } from './dataSources';
import { DEFAULT_MAP_MODE, MAP_MODES } from './trendMap';

// Only datasets that ship a file — a URL naming another would open on an empty map
export const DATA_SOURCES = LOADED_DATASETS;

export const DEFAULT_DATA_SOURCE = 'landsat';
export const DEFAULT_VIEW = { center: [-128.5, 50.8], zoom: 10 };
export const DEFAULT_YEAR = DATASETS[DEFAULT_DATA_SOURCE].fallbackYears.lastYear;

// Structural window only — TimeSlider clamps to the range of the source actually
// selected, so this just rejects nonsense. A hardcoded upper bound would
// silently drop a valid year after a data update.
const MIN_YEAR = 1970;
const MAX_YEAR = new Date().getFullYear() + 5;

// Enough precision to land on the same hexagon without a URL full of digits
const COORD_DECIMALS = 5;
const ZOOM_DECIMALS = 2;

// `trend=2000-2025`
const TREND_RANGE_PATTERN = /^(\d{4})-(\d{4})$/;

const parseTrendRange = (raw) => {
  const match = TREND_RANGE_PATTERN.exec(raw ?? '');
  if (!match) return null;
  const [start, end] = [Number(match[1]), Number(match[2])];
  return start < end && start >= MIN_YEAR && end <= MAX_YEAR ? [start, end] : null;
};

const parseNumber = (raw, min, max) => {
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
};

/** Reads the map state out of a URLSearchParams, falling back per field */
export const parseMapUrlState = (params) => {
  const source = params.get('source');
  const lng = parseNumber(params.get('lng'), -180, 180);
  const lat = parseNumber(params.get('lat'), -90, 90);
  const zoom = parseNumber(params.get('zoom'), 0, 24);
  const year = parseNumber(params.get('year'), MIN_YEAR, MAX_YEAR);

  return {
    dataSource: DATA_SOURCES.includes(source) ? source : DEFAULT_DATA_SOURCE,
    year: year === null ? DEFAULT_YEAR : Math.round(year),
    // Null when the URL names no position — the map then falls back to fitting
    // the data, which would otherwise fight a view the URL asked for
    view:
      lng === null && lat === null && zoom === null
        ? null
        : {
            center: [lng ?? DEFAULT_VIEW.center[0], lat ?? DEFAULT_VIEW.center[1]],
            zoom: zoom ?? DEFAULT_VIEW.zoom,
          },
    extentVisible: params.get('extent') === '1',
    mapMode: MAP_MODES.includes(params.get('mode')) ? params.get('mode') : DEFAULT_MAP_MODE,
    // Null means the full record of whichever source is shown
    trendRange: parseTrendRange(params.get('trend')),
  };
};

/** Returns a new URLSearchParams with the map state written onto `params` */
export const applyMapUrlState = (
  params,
  { dataSource, view, year, extentVisible, mapMode, trendRange }
) => {
  const next = new URLSearchParams(params);

  next.set('source', dataSource);
  next.set('year', String(year));

  // Before the map reports its first view there is no position to write
  if (view) {
    next.set('lng', view.center[0].toFixed(COORD_DECIMALS));
    next.set('lat', view.center[1].toFixed(COORD_DECIMALS));
    next.set('zoom', view.zoom.toFixed(ZOOM_DECIMALS));
  }

  // Off is the default, so it stays out of the URL
  if (extentVisible) next.set('extent', '1');
  else next.delete('extent');

  // Likewise the annual view
  if (mapMode && mapMode !== DEFAULT_MAP_MODE) next.set('mode', mapMode);
  else next.delete('mode');

  // Only meaningful in trend mode; the full record is the default
  if (mapMode === 'trend' && trendRange) next.set('trend', trendRange.join('-'));
  else next.delete('trend');

  return next;
};
