/**
 * The map's colouring modes: one year's area, or the trend over a range of years.
 * One entry per mode — everything generic code needs to know about a mode, the way
 * DATASETS is for data.
 *
 * - `label` / `tooltip`: the LeftSidebar toggle button and its hover text when the
 *   active source can (`available`) or can't (`unavailable`) show the mode.
 * - `supports(dataSource, coverage)`: whether a source can be shown in the mode.
 * - `scale`: mode scale (modeScales.js) for single-value sources; species sources
 *   are always drawn with SPECIES_SCALE.
 * - `slider`: 'year' picks one year, 'range' picks the trend range.
 * - `popup(ctx)`: hover popup HTML, or null for the annual popup.
 *   `ctx` is `{ layerType, properties, year, coverage, trendRange }`.
 * - `detail({ coverage, trendRange, trendMax })`: the detail panel's `trendRange` (years
 *   its trend is fitted over) and `trendMax` (colours its change), null when unused.
 * - `urlParams`: query params the mode writes, as `name: (state) => ?string`.
 *
 * Legend scales are React components, so they live in Legend.jsx (`MODE_LEGENDS`)
 * rather than here. The guard tests in mapModes.test.js check every entry is complete.
 */

import { formatYearRange } from './datasetYears';
import { createTrendPopupHTML } from './mapEventHandlers';
import { ANNUAL_SCALE, SPECIES_SCALE, TREND_SCALE } from './modeScales';
import { resolveTrendRange, supportsTrendMap, TREND_PROPS } from './trendMap';

const rangeLabel = (range) => range && formatYearRange({ firstYear: range[0], lastYear: range[1] });

export const MAP_MODES = {
  annual: {
    label: 'Annual area',
    tooltip: {
      available: 'Total kelp canopy extent detected in a given year',
      unavailable: '',
    },
    supports: () => true,
    scale: ANNUAL_SCALE,
    slider: 'year',
    popup: () => null,
    detail: () => ({ trendRange: null, trendMax: null }),
    urlParams: {},
  },
  trend: {
    label: 'Trend',
    tooltip: {
      available: 'Change in kelp canopy extent over time',
      unavailable: 'Trend view is available for satellite data only',
    },
    supports: (dataSource) => supportsTrendMap(dataSource),
    scale: TREND_SCALE,
    slider: 'range',
    popup: ({ layerType, properties, coverage, trendRange }) =>
      properties[TREND_PROPS.status]
        ? createTrendPopupHTML({
            layerType,
            properties,
            period: rangeLabel(resolveTrendRange(trendRange, coverage)),
          })
        : null,
    detail: ({ trendRange, trendMax }) => ({ trendRange, trendMax }),
    // The full record is the default, so null stays out of the URL
    urlParams: { trend: ({ trendRange }) => trendRange?.join('-') ?? null },
  },
};

export const MAP_MODE_IDS = Object.keys(MAP_MODES);
export const DEFAULT_MAP_MODE = 'annual';

/** Whether a source can be shown in a mode, given its year coverage */
export const supportsMapMode = (mode, dataSource, coverage) =>
  Boolean(MAP_MODES[mode]?.supports(dataSource, coverage));

/** The chosen mode, or annual when the source doesn't support it */
export const resolveMapMode = (mode, dataSource, coverage) =>
  supportsMapMode(mode, dataSource, coverage) ? mode : DEFAULT_MAP_MODE;

/**
 * The mode a shared URL records: the one shown, so a link opens looking as it
 * did. Returning `chosen` instead would keep e.g. trend across a Drone link.
 */
export const urlMapMode = (_chosen, shown) => shown;

/** The scale a source of `kind` is drawn with in `mode` */
export const modeScale = (mode, kind) =>
  kind === 'species' ? SPECIES_SCALE : MAP_MODES[mode].scale;
