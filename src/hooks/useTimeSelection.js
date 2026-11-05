import { useCallback, useState } from 'react';

import {
  chosenTrendRange,
  clampYear,
  modeYearCoverage,
  resolveTimeSelection,
} from '../utils/timeSelection';

/**
 * The chosen year and trend range, and their resolved view for the active source.
 * Both choices survive a switch to a source that can't show them, and come back
 * with the next one that can.
 *
 * @returns {{year, range, referencePeriod, sliderKind, chosenRange, setYear, setRange}}
 *   `chosenRange` is the range as stored (null = full record), for the map and URL
 */
export const useTimeSelection = ({ initialYear, initialRange, coverage, mode }) => {
  const [chosenYear, setChosenYear] = useState(initialYear);
  const [chosenRange, setChosenRange] = useState(initialRange);

  /** Takes a year, or an updater called with the year shown */
  const setYear = useCallback(
    (next) =>
      setChosenYear((prev) =>
        clampYear(
          typeof next === 'function'
            ? next(clampYear(prev, modeYearCoverage(mode, coverage)))
            : next,
          coverage
        )
      ),
    [coverage, mode]
  );

  /** Takes the dragged [start, end] and which thumb moved (0 = start, 1 = end) */
  const setRange = useCallback(
    (dragged, movedThumb = 0) =>
      setChosenRange(chosenTrendRange(dragged, coverage, movedThumb === 1 ? 'end' : 'start')),
    [coverage]
  );

  return {
    ...resolveTimeSelection({ year: chosenYear, range: chosenRange, coverage, mode }),
    chosenRange,
    setYear,
    setRange,
  };
};
