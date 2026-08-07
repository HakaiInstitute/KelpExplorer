import { interpolateViridis } from 'd3-scale-chromatic';

/**
 * Color scale configuration for kelp density visualization
 * Uses reversed Viridis scale with power transformation
 *
 * IMPORTANT: This is the single source of truth for all kelp color mapping.
 *
 * For MAP hexagons:
 *   - Use createColorSteps(maxValue, dataType) to generate Mapbox step expression arrays
 *
 * For CHARTS (bars, legends):
 *   - Use getKelpColor(value, maxValue, dataType) to get individual colors
 *   - This function mirrors createColorSteps' bucketing logic to ensure charts match map
 *
 * Both read the same ladder from buildThresholds(), so a chart bar and its hexagon
 * always land on the same colour. The ladder is identical for every data type;
 * only the COLOR_SCALE_POWERS entry passed to kelpColorScale differs.
 */

/**
 * Computes a sigma-clipped max from an array of kelp values, ignoring zeros.
 * Use this instead of max to cap the color scale at mean + N standard deviations,
 * spreading the color range across the bulk of the data rather than being pulled
 * toward rare outliers.
 * @param {number[]} values - Array of kelp values
 * @param {number} sigma - Number of standard deviations above the mean, default 3
 * @returns {number} - Clipped max (or 0 if no non-zero values)
 */
export function computeSigmaClippedMax(values, sigma = 3) {
  const nonZero = values.filter((v) => v > 0);
  if (nonZero.length === 0) return 0;
  const mean = nonZero.reduce((sum, v) => sum + v, 0) / nonZero.length;
  const variance = nonZero.reduce((sum, v) => sum + (v - mean) ** 2, 0) / nonZero.length;
  const max = nonZero.reduce((m, v) => (v > m ? v : m), 0);
  // Never exceed the actual max
  return Math.min(mean + sigma * Math.sqrt(variance), max);
}

/**
 * Get the pixel to m² conversion factor for a data type.
 * All sources are pre-scaled to m² in their JSON except DFO regions,
 * which remain in Landsat pixels (30m × 30m = 900 m²/pixel).
 * @param {string} dataType - Type of data: 'landsat', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {number} - Conversion factor (m²/pixel)
 */
export function getPixelToM2(dataType) {
  return dataType === 'regions' ? 900 : 1;
}

// Kelp values are quantised into this many equal slices of the scale max before
// being coloured. Evenly spaced for every source: COLOR_SCALE_POWERS decides
// where the colours fall, so the ladder itself stays neutral.
const COLOR_STEP_COUNT = 64;
// Stands in when a source reports no usable max
const FALLBACK_MAX = 1000;
// Any value above zero takes colour, so only exact zeros stay white
const MIN_COLORED_VALUE = 1e-6;

/**
 * Builds the [threshold, normalizedValue] ladder shared by the map and the charts.
 * Keeping one builder is what guarantees a chart bar matches its hexagon.
 * @param {number} maxKelpValue - Scale max for this data type
 * @returns {Array<[number, number]>} - Ascending thresholds with their 0-1 position
 */
function buildThresholds(maxKelpValue) {
  const max = maxKelpValue > 0 ? maxKelpValue : FALLBACK_MAX;
  const thresholds = [[MIN_COLORED_VALUE, 0]];

  for (let i = 1; i <= COLOR_STEP_COUNT; i++) {
    const fraction = i / COLOR_STEP_COUNT;
    const threshold = max * fraction;
    if (threshold > MIN_COLORED_VALUE) thresholds.push([threshold, fraction]);
  }

  return thresholds;
}

/**
 * Power applied to the reversed value before sampling Viridis.
 * 1 is linear, with colour position proportional to kelp area. Raising it pulls
 * the low end apart, where these right-skewed distributions keep most of their
 * hexagons, at the cost of bunching the legend's tick labels toward zero.
 * See scripts/fit-color-powers.mjs for how each choice spreads the data.
 */
const COLOR_SCALE_POWERS = {
  landsat: 1.5,
  sentinel: 1.5,
  planet: 1.5,
  drone: 1.5,
  aco: 1.5,
  regions: 1.5,
};
const DEFAULT_COLOR_SCALE_POWER = COLOR_SCALE_POWERS.landsat;

/**
 * Gets the power transformation exponent for a data type
 * @param {string} dataType - Type of data: 'landsat', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {number} - Exponent used by kelpColorScale
 */
export function getColorScalePower(dataType = 'landsat') {
  return COLOR_SCALE_POWERS[dataType] ?? DEFAULT_COLOR_SCALE_POWER;
}

/**
 * Applies the kelp density color scale transformation
 * @param {number} normalizedValue - Value between 0 and 1
 * @param {string} dataType - Type of data: 'landsat', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {string} - Hex color from Viridis scale
 */
export function kelpColorScale(normalizedValue, dataType = 'landsat') {
  // Reverse the value (1 - value) so low values get yellow, high values get purple
  const reversed = 1 - normalizedValue;

  return interpolateViridis(Math.pow(reversed, getColorScalePower(dataType)));
}

/**
 * Inverse of kelpColorScale: the normalized value (0-1) whose colour sits at
 * `position` along an evenly spaced Viridis ramp (0 = yellow, 1 = purple).
 *
 * USE THIS FOR: placing legend tick labels on a bar drawn as a straight Viridis
 * ramp, so the labels land where the power transformation actually puts them.
 *
 * @param {number} position - Position along the colour ramp, 0 to 1
 * @param {string} dataType - Type of data: 'landsat', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {number} - Normalized value between 0 and 1
 */
export function normalizedValueAtColorPosition(position, dataType = 'landsat') {
  return 1 - Math.pow(1 - position, 1 / getColorScalePower(dataType));
}

/**
 * Creates color steps array for Mapbox styling
 *
 * USE THIS FOR: Map hexagon fill-color paint properties
 *
 * Example:
 *   const colorSteps = createColorSteps(acoMaxKelp, "aco");
 *   map.setPaintProperty("aco-hexagons-fill", "fill-color", [
 *     "step",
 *     ["case", hasDataExpression, sumExpression, -1],
 *     ...colorSteps,
 *   ]);
 *
 * @param {number} maxKelpValue - Maximum kelp value across ALL years for this data type
 * @param {string} dataType - Type of data: 'landsat', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {Array} - Array of alternating thresholds and colors for Mapbox step expression
 */
export function createColorSteps(maxKelpValue, dataType = 'landsat') {
  // White for 0 (no kelp) and for the no-data sentinel the map feeds in
  const colorSteps = ['#ffffff'];

  buildThresholds(maxKelpValue).forEach(([threshold, normalizedValue]) => {
    colorSteps.push(threshold);
    colorSteps.push(kelpColorScale(normalizedValue, dataType));
  });

  return colorSteps;
}

/**
 * Gets the color for a specific kelp density value using the same bucketing as the map
 *
 * USE THIS FOR: Chart bars, legends, or any individual value coloring
 *
 * IMPORTANT: Uses discrete bucketing to match createColorSteps() - colors will be identical
 * to what appears on map hexagons for the same value.
 *
 * Example:
 *   return getKelpColor(d.total, maxKelpForColor, dataSource);
 *
 * @param {number} value - Kelp value to color
 * @param {number} maxValue - Maximum kelp value (should be same max used for map layer)
 * @param {string} dataType - Type of data: 'landsat', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {string} - Hex color matching the map's color for this value
 */
export function getKelpColor(value, maxValue, dataType = 'landsat') {
  // Mirror the map: anything below the first threshold renders white
  if (!(value >= MIN_COLORED_VALUE)) return '#ffffff';

  // In Mapbox step expressions the highest threshold at or below the value wins
  const thresholds = buildThresholds(maxValue);
  let normalizedValue = 0;

  for (let i = thresholds.length - 1; i >= 0; i--) {
    if (value >= thresholds[i][0]) {
      normalizedValue = thresholds[i][1];
      break;
    }
  }

  return kelpColorScale(normalizedValue, dataType);
}

/**
 * Species color mapping for drone/ACO data
 * Consistent colors used across charts and trend displays
 */
export const SPECIES_COLORS = {
  Macro: '#ef4444', // red
  Nereo: '#3b82f6', // blue
  Mixed: '#10b981', // green
};

/**
 * Species display name mapping for scientific names
 */
export const SPECIES_DISPLAY_NAMES = {
  Macro: 'Macrocystis pyrifera',
  Nereo: 'Nereocystis luetkeana',
  Mixed: 'Mixed',
};

/**
 * Species short name mapping (standard scientific abbreviation: G. species)
 */
export const SPECIES_SHORT_NAMES = {
  Macro: 'M. pyrifera',
  Nereo: 'N. luetkeana',
  Mixed: 'Mixed',
};

/**
 * Gets the display name for a species
 * @param {string} species - Species key: 'Macro', 'Nereo', 'Mixed'
 * @param {boolean} short - If true, returns abbreviated scientific name (e.g., "M. pyrifera")
 * @returns {string} - Scientific name for display
 */
export function getSpeciesDisplayName(species, short = false) {
  if (short) {
    return SPECIES_SHORT_NAMES[species] || species;
  }
  return SPECIES_DISPLAY_NAMES[species] || species;
}

/**
 * Gets the color for a specific species
 * @param {string} species - Species name: 'Macro', 'Nereo', 'Mixed'
 * @returns {string} - Hex color for the species
 */
export function getSpeciesColor(species) {
  return SPECIES_COLORS[species] || '#f59e0b'; // orange fallback
}
