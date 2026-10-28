/**
 * The map's colouring modes. One entry per mode — everything generic code needs
 * to know about a mode, the way DATASETS is for data.
 *
 * - `label` / `tooltip`: the LeftSidebar toggle button and its hover text when the
 *   active source can (`available`) or can't (`unavailable`) show the mode.
 * - `supports(dataSource, coverage)`: whether a source can be shown in the mode.
 * - `scale`: mode scale (modeScales.js) for single-value sources; species sources
 *   are always drawn with SPECIES_SCALE.
 * - `popup(ctx)`: hover popup HTML, or null for the annual popup.
 *   `ctx` is `{ layerType, properties, year, coverage }`.
 * - `urlParams`: query params the mode writes, as `name: (state) => ?string`.
 *
 * Legend scales are React components, so they live in Legend.jsx (`MODE_LEGENDS`)
 * rather than here. The guard tests in mapModes.test.js check every entry is complete.
 */

import { ANNUAL_SCALE, SPECIES_SCALE } from './modeScales';

export const MAP_MODES = {
  annual: {
    label: 'Annual area',
    tooltip: { available: '', unavailable: '' },
    supports: () => true,
    scale: ANNUAL_SCALE,
    popup: () => null,
    urlParams: {},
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
 * did. Returning `chosen` instead would keep a mode across a link to a source
 * that can't show it.
 */
export const urlMapMode = (_chosen, shown) => shown;

/** The scale a source of `kind` is drawn with in `mode` */
export const modeScale = (mode, kind) =>
  kind === 'species' ? SPECIES_SCALE : MAP_MODES[mode].scale;
