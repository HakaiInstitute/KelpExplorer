/**
 * The time selection: the year and trend range the user chose, resolved against
 * the active source's coverage and map mode. Every year and range rule lives
 * here or in `resolveTrendRange`, so consumers only read the resolved view.
 */

import { MAP_MODES } from './mapModes';
import { referencePeriod } from './statusMap';
import { resolveTrendRange } from './trendMap';

/** `year` clamped into the coverage; unchanged when the coverage has no bounds */
export const clampYear = (year, coverage) => {
  const { firstYear, lastYear } = coverage ?? {};
  if (!Number.isFinite(firstYear) || !Number.isFinite(lastYear)) return year;
  return Math.max(firstYear, Math.min(lastYear, year));
};

/**
 * The range to store for one the user dragged: held to the minimum span, pushing
 * the end that didn't move, and null when it covers the full record — so the
 * full record follows the source and stays out of the URL.
 *
 * @param {number[]} dragged - [start, end] from the slider
 * @param {Object} coverage - The active source's coverage
 * @param {'start'|'end'} moved - The thumb the user moved
 */
export const chosenTrendRange = (dragged, coverage, moved = 'start') => {
  const range = resolveTrendRange(dragged, coverage, moved);
  if (!range) return null;
  return range[0] === coverage.firstYear && range[1] === coverage.lastYear ? null : range;
};

/** The coverage the mode can show years from: the source's, narrowed by the mode */
export const modeYearCoverage = (mode, coverage) => MAP_MODES[mode].yearCoverage(coverage);

/**
 * The view every consumer reads.
 *
 * @param {Object} selection
 * @param {number} selection.year - Chosen year
 * @param {?number[]} selection.range - Chosen trend range; null = full record
 * @param {Object} selection.coverage - The active source's coverage
 * @param {string} selection.mode - Effective map mode
 * @returns {{year: number, yearCoverage: Object, range: ?number[], referencePeriod: ?Object, sliderKind: string}}
 */
export const resolveTimeSelection = ({ year, range, coverage, mode }) => {
  const yearCoverage = modeYearCoverage(mode, coverage);
  return {
    year: clampYear(year, yearCoverage),
    yearCoverage,
    range: resolveTrendRange(range, coverage),
    referencePeriod: referencePeriod(coverage),
    sliderKind: MAP_MODES[mode].slider,
  };
};
