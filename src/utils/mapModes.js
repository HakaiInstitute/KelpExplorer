/**
 * The map's colouring modes: one year's area, the trend over a range of years, or
 * one year's area relative to the pre-2014 reference period.
 */

import { supportsStatusMap } from './statusMap';
import { supportsTrendMap } from './trendMap';

export const MAP_MODES = ['annual', 'trend', 'status'];
export const DEFAULT_MAP_MODE = 'annual';

/** Whether a source can be shown in a mode, given its year coverage */
export const supportsMapMode = (mode, dataSource, coverage) => {
  if (mode === 'trend') return supportsTrendMap(dataSource);
  if (mode === 'status') return supportsStatusMap(dataSource, coverage);
  return true;
};

/** The chosen mode, or annual when the source doesn't support it */
export const resolveMapMode = (mode, dataSource, coverage) =>
  supportsMapMode(mode, dataSource, coverage) ? mode : DEFAULT_MAP_MODE;
