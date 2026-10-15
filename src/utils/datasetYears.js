/**
 * Derives each dataset's year range and species list from the data itself.
 *
 * IMPORTANT: this is the single source of truth for "which years does this
 * dataset cover". Nothing downstream should hardcode a year — read the coverage
 * off the loaded FeatureCollection instead, so a new data drop needs no code
 * change.
 */

// `nKelp_Sum_2024` (single value) or `nKelp_Sum_2024_Macro` (per species)
const YEAR_KEY = /^nKelp_Sum_(\d{4})(?:_([A-Za-z]+))?$/;

// Steps a year axis is allowed to use, smallest first
const TICK_STEPS = [1, 2, 3, 5, 10, 20];

const EMPTY_COVERAGE = { years: [], firstYear: null, lastYear: null, species: [] };

/**
 * Scans a FeatureCollection's property names for the years and species it carries.
 *
 * USE THIS FOR: year sliders, chart x-domains, anything that would otherwise
 * hardcode a range.
 *
 * @param {Object} featureCollection - GeoJSON FeatureCollection (null-safe)
 * @returns {{years: number[], firstYear: number|null, lastYear: number|null, species: string[]}}
 */
export function extractYearCoverage(featureCollection) {
  const features = featureCollection?.features;
  if (!Array.isArray(features)) return { ...EMPTY_COVERAGE };

  const years = new Set();
  const species = new Set();

  // Property sets can vary per feature, so every feature is scanned
  features.forEach((feature) => {
    const props = feature?.properties;
    if (!props) return;

    Object.keys(props).forEach((key) => {
      const match = YEAR_KEY.exec(key);
      if (!match) return;
      years.add(Number(match[1]));
      if (match[2]) species.add(match[2]);
    });
  });

  const sortedYears = [...years].sort((a, b) => a - b);

  return {
    years: sortedYears,
    firstYear: sortedYears.length ? sortedYears[0] : null,
    lastYear: sortedYears.length ? sortedYears[sortedYears.length - 1] : null,
    species: [...species].sort(),
  };
}

/**
 * Evenly spaced axis ticks across a range, always including firstYear and lastYear.
 *
 * Picks the smallest step that fits within maxTicks and lands exactly on lastYear.
 * When no such step exists, the smallest fitting step is used: lastYear is appended
 * off the grid and any tick that would crowd it is dropped.
 *
 * @param {number|null} firstYear - Start of the range
 * @param {number|null} lastYear - End of the range
 * @param {number} maxTicks - Ceiling on how many labels the axis can show
 * @returns {number[]} - Ascending ticks
 */
export function yearTicks(firstYear, lastYear, maxTicks = 10) {
  if (!Number.isFinite(firstYear) || !Number.isFinite(lastYear)) return [];
  if (lastYear <= firstYear) return [firstYear];

  const build = (step) => {
    const ticks = [];
    for (let year = firstYear; year <= lastYear; year += step) ticks.push(year);

    if (ticks[ticks.length - 1] !== lastYear) {
      // Drop the penultimate label so it cannot collide with lastYear
      while (ticks.length && lastYear - ticks[ticks.length - 1] <= 1) ticks.pop();
      ticks.push(lastYear);
    }

    return ticks;
  };

  const fitting = TICK_STEPS.filter((step) => build(step).length <= maxTicks);
  const landsOnEnd = fitting.find((step) => (lastYear - firstYear) % step === 0);
  const step = landsOnEnd ?? fitting[0];
  if (step !== undefined) return build(step);

  return build(TICK_STEPS[TICK_STEPS.length - 1]);
}

/**
 * Union of several coverages, for charts that share one x-domain.
 * @param {Array<{firstYear: number|null, lastYear: number|null}>} coverages
 * @returns {{firstYear: number|null, lastYear: number|null}}
 */
export function mergeCoverage(coverages) {
  let firstYear = null;
  let lastYear = null;

  (coverages ?? []).forEach((coverage) => {
    if (Number.isFinite(coverage?.firstYear)) {
      firstYear = firstYear === null ? coverage.firstYear : Math.min(firstYear, coverage.firstYear);
    }
    if (Number.isFinite(coverage?.lastYear)) {
      lastYear = lastYear === null ? coverage.lastYear : Math.max(lastYear, coverage.lastYear);
    }
  });

  return { firstYear, lastYear };
}

/**
 * Renders a coverage as a year-range string.
 *
 * The styles exist to preserve each call site's current appearance — they are
 * deliberately not unified.
 *
 * @param {{firstYear: number|null, lastYear: number|null}} coverage
 * @param {'dash'|'parens'|'prose'} style - `1985–2024`, `(1985 - 2024)`, `1985 to 2024`
 * @returns {string} - Empty string when the coverage has no bounds
 */
export function formatYearRange(coverage, style = 'dash') {
  const firstYear = coverage?.firstYear;
  const lastYear = coverage?.lastYear;
  if (!Number.isFinite(firstYear) || !Number.isFinite(lastYear)) return '';

  if (firstYear === lastYear) {
    return style === 'parens' ? `(${firstYear})` : String(firstYear);
  }

  switch (style) {
    case 'parens':
      return `(${firstYear} - ${lastYear})`;
    case 'prose':
      return `${firstYear} to ${lastYear}`;
    default:
      return `${firstYear}–${lastYear}`;
  }
}

/**
 * Flattens one species feature's `nKelp_Sum_YYYY_Species` properties into chart
 * records. A null/missing value means not surveyed and is left out; 0 is kept.
 *
 * @param {Object} properties - Feature properties (null-safe)
 * @param {{years: number[], species: string[]}} coverage - The dataset's coverage
 * @returns {Array<{year: number, species: string, avg_area: number}>}
 */
export function speciesRecords(properties, coverage) {
  if (!properties || !coverage) return [];

  return coverage.years.flatMap((year) =>
    coverage.species
      .filter((species) => properties[`nKelp_Sum_${year}_${species}`] != null)
      .map((species) => ({
        year,
        species,
        avg_area: properties[`nKelp_Sum_${year}_${species}`],
      }))
  );
}
