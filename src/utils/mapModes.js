/**
 * The map's colouring modes: one year's area, the trend over a range of years, or
 * one year's area relative to the pre-2014 reference period. One entry per mode —
 * everything generic code needs to know about a mode, the way DATASETS is for data.
 *
 * - `label` / `tooltip`: the LeftSidebar toggle button and its hover text when the
 *   active source can (`available`) or can't (`unavailable`) show the mode.
 * - `supports(dataSource, coverage)`: whether a source can be shown in the mode.
 * - `scale`: mode scale (modeScales.js) for single-value sources; species sources
 *   are always drawn with SPECIES_SCALE.
 * - `yearCoverage(coverage)`: the coverage whose years the mode can show, narrowing the
 *   source's; the slider spans it and a chosen year outside it resolves to its nearest end.
 * - `slider`: 'year' picks one year, 'range' picks the trend range.
 * - `popup(ctx)`: hover popup HTML, or null for the annual popup.
 *   `ctx` is `{ layerType, properties, year, coverage, trendRange }`.
 * - `detail({ trendRange, trendMax, referencePeriod })`: the detail panel's `trendRange`
 *   (years its trend is fitted over), `trendMax` (colours its change) and
 *   `referencePeriod` (status baseline), each null when the mode doesn't use it. Takes
 *   the resolved time selection (timeSelection.js).
 * - `urlParams`: query params the mode writes, as `name: (state) => ?string`.
 * - `annotate(features, coverage)`: optional once-per-source work, run when a
 *   single-value source is built.
 *
 * Legend scales are React components, so they live in Legend.jsx (`MODE_LEGENDS`)
 * rather than here. The guard tests in mapModes.test.js check every entry is complete.
 */

import { formatYearRange } from './datasetYears';
import { createStatusPopupHTML, createTrendPopupHTML } from './mapEventHandlers';
import { ANNUAL_SCALE, SPECIES_SCALE, STATUS_SCALE, TREND_SCALE } from './modeScales';
import {
  annotateStatusBaselines,
  REFERENCE_LAST_YEAR,
  referencePeriod,
  STATUS_PROPS,
  statusYearCoverage,
  supportsStatusMap,
} from './statusMap';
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
    yearCoverage: (coverage) => coverage,
    slider: 'year',
    popup: () => null,
    detail: () => ({ trendRange: null, trendMax: null, referencePeriod: null }),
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
    yearCoverage: (coverage) => coverage,
    slider: 'range',
    popup: ({ layerType, properties, coverage, trendRange }) =>
      properties[TREND_PROPS.status]
        ? createTrendPopupHTML({
            layerType,
            properties,
            period: rangeLabel(resolveTrendRange(trendRange, coverage)),
          })
        : null,
    detail: ({ trendRange, trendMax }) => ({ trendRange, trendMax, referencePeriod: null }),
    // The full record is the default, so null stays out of the URL
    urlParams: { trend: ({ trendRange }) => trendRange?.join('-') ?? null },
  },
  status: {
    label: 'Status',
    tooltip: {
      available: "Each year's recovery relative to the 2014-2016 marine heatwave",
      unavailable: `Status needs a record reaching back before ${REFERENCE_LAST_YEAR + 1} (Landsat)`,
    },
    supports: supportsStatusMap,
    scale: STATUS_SCALE,
    yearCoverage: statusYearCoverage,
    slider: 'year',
    popup: ({ layerType, properties, year, coverage }) =>
      properties[STATUS_PROPS.baseline]
        ? createStatusPopupHTML({
            layerType,
            properties,
            year,
            coverage,
            period: formatYearRange(referencePeriod(coverage)),
          })
        : null,
    detail: ({ referencePeriod: period }) => ({
      trendRange: null,
      trendMax: null,
      referencePeriod: period,
    }),
    urlParams: {},
    annotate: annotateStatusBaselines,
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
 * did. Returning `chosen` instead would keep e.g. status across a Planet link.
 */
export const urlMapMode = (_chosen, shown) => shown;

/** The scale a source of `kind` is drawn with in `mode` */
export const modeScale = (mode, kind) =>
  kind === 'species' ? SPECIES_SCALE : MAP_MODES[mode].scale;
