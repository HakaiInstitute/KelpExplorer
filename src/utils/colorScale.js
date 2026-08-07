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
 * Both functions use the same:
 *   - Step percentages (LINEAR_STEP_PERCENTAGES for drone/aco/regions, STEP_PERCENTAGES for landsat)
 *   - Color transformation (kelpColorScale with square root for drone/aco, power-10 for landsat)
 *   - Threshold rounding (Math.round for consistency)
 */

/**
 * Computes a sigma-clipped max from an array of kelp values, ignoring zeros.
 * Use this instead of max to cap the color scale at mean + N standard deviations,
 * spreading the color range across the bulk of the data rather than being pulled
 * toward rare outliers.
 * @param {number[]} values - Array of kelp values
 * @param {number} sigma - Number of standard deviations above the mean, default 2
 * @returns {number} - Clipped max (or 0 if no non-zero values)
 */
export function computeSigmaClippedMax(values, sigma = 2) {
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

// Step percentages for creating color thresholds
// More granular at the low end to distinguish sparse kelp
const STEP_PERCENTAGES = [
  0.005, // 0.5%
  0.01, // 1%
  0.02, // 2%
  0.03, // 3%
  0.05, // 5%
  0.07, // 7%
  0.1, // 10%
  0.15, // 15%
  0.2, // 20%
  0.3, // 30%
  0.4, // 40%
  0.5, // 50%
  0.6, // 60%
  0.7, // 70%
  0.8, // 80%
  0.9, // 90%
  1.0, // 100%
];

/**
 * Power applied to the reversed value before sampling Viridis.
 * Higher powers push more of the colour range into the low end of the data,
 * which is what landsat data's huge range needs; 0.5 (square root) gives the
 * other sources a more even yellow/green spread.
 */
const COLOR_SCALE_POWERS = {
  landsat: 10,
  sentinel: 0.5,
  planet: 1.0,
  drone: 0.5,
  aco: 0.5,
  regions: 0.5,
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
  const colorSteps = [];

  // White for exactly 0 pixels (no kelp)
  colorSteps.push('#ffffff');

  if (!maxKelpValue || maxKelpValue <= 0) {
    // Fallback if max value not available
    return createFallbackColorSteps(dataType);
  }

  // Use different step percentages based on data type
  const stepPercentages =
    dataType === 'drone' || dataType === 'aco' || dataType === 'regions'
      ? LINEAR_STEP_PERCENTAGES
      : STEP_PERCENTAGES; // landsat, sentinel, planet all use STEP_PERCENTAGES

  // Collect all thresholds with their colors
  const thresholds = new Map();

  // First threshold: any value > 0 gets yellow color
  // For drone/ACO/regions, even fractional pixels should show color
  if (dataType === 'drone' || dataType === 'aco' || dataType === 'regions') {
    // 0.001 pixels = ~1m² - use 1% normalized value for yellow
    thresholds.set(0.001, kelpColorScale(0.01, dataType));
  }

  // Second threshold: 1 pixel gets bright yellow
  const firstThresholdValue =
    dataType === 'drone' || dataType === 'aco' || dataType === 'regions'
      ? 0.01 // Use 1% to get a more yellow color
      : 1 / maxKelpValue;
  thresholds.set(1, kelpColorScale(firstThresholdValue, dataType));

  // Add remaining thresholds
  stepPercentages.forEach((percentage) => {
    const threshold = Math.round(maxKelpValue * percentage);
    // Only add if threshold is greater than 1 to avoid duplicates
    if (threshold > 1) {
      thresholds.set(threshold, kelpColorScale(percentage, dataType));
    }
  });

  // Sort thresholds in ascending order and add to colorSteps
  const sortedThresholds = Array.from(thresholds.entries()).sort((a, b) => a[0] - b[0]);
  sortedThresholds.forEach(([threshold, color]) => {
    colorSteps.push(threshold);
    colorSteps.push(color);
  });

  return colorSteps;
}

// Linear step percentages for drone/ACO data
const LINEAR_STEP_PERCENTAGES = [
  0.05, // 5%
  0.1, // 10%
  0.15, // 15%
  0.2, // 20%
  0.25, // 25%
  0.3, // 30%
  0.35, // 35%
  0.4, // 40%
  0.45, // 45%
  0.5, // 50%
  0.55, // 55%
  0.6, // 60%
  0.65, // 65%
  0.7, // 70%
  0.75, // 75%
  0.8, // 80%
  0.85, // 85%
  0.9, // 90%
  0.95, // 95%
  1.0, // 100%
];

/**
 * Creates fallback color steps when max value is not available
 * @param {string} dataType - Type of data: 'landsat', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {Array} - Array of alternating thresholds and colors
 */
function createFallbackColorSteps(dataType = 'landsat') {
  const colorSteps = [];
  const fallbackMax = 1000; // Default max for fallback

  // White for exactly 0
  colorSteps.push('#ffffff');

  // Use appropriate step percentages
  const stepPercentages =
    dataType === 'drone' || dataType === 'aco' || dataType === 'regions'
      ? LINEAR_STEP_PERCENTAGES
      : STEP_PERCENTAGES; // landsat, sentinel, planet all use STEP_PERCENTAGES

  // Collect all thresholds with their colors
  const thresholds = new Map();

  // 1 pixel gets yellow
  thresholds.set(1, kelpColorScale(0.001, dataType));

  // Add remaining steps
  stepPercentages.forEach((percentage) => {
    const threshold = Math.round(fallbackMax * percentage);
    if (threshold > 1) {
      thresholds.set(threshold, kelpColorScale(percentage, dataType));
    }
  });

  // Sort thresholds in ascending order and add to colorSteps
  const sortedThresholds = Array.from(thresholds.entries()).sort((a, b) => a[0] - b[0]);
  sortedThresholds.forEach(([threshold, color]) => {
    colorSteps.push(threshold);
    colorSteps.push(color);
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
  if (value === 0) return '#ffffff'; // White for no kelp
  if (!maxValue || maxValue <= 0) return kelpColorScale(0, dataType); // Yellow if no max

  // Build the same thresholds array as createColorSteps to ensure exact matching
  const stepPercentages =
    dataType === 'drone' || dataType === 'aco' || dataType === 'regions'
      ? LINEAR_STEP_PERCENTAGES
      : STEP_PERCENTAGES; // landsat, sentinel, planet all use STEP_PERCENTAGES

  const thresholds = new Map();

  // Match the special thresholds from createColorSteps
  if (dataType === 'drone' || dataType === 'aco' || dataType === 'regions') {
    thresholds.set(0.001, 0.01); // Map threshold to percentage
  }

  const firstThresholdValue =
    dataType === 'drone' || dataType === 'aco' || dataType === 'regions' ? 0.01 : 1 / maxValue;
  thresholds.set(1, firstThresholdValue);

  // Add the same thresholds as createColorSteps (with rounding)
  stepPercentages.forEach((percentage) => {
    const threshold = Math.round(maxValue * percentage);
    if (threshold > 1) {
      thresholds.set(threshold, percentage);
    }
  });

  // Sort thresholds and find which bucket this value falls into
  const sortedThresholds = Array.from(thresholds.entries()).sort((a, b) => a[0] - b[0]);

  // In Mapbox step expressions: ["step", input, color0, threshold1, color1, ...]
  // If input < threshold1, use color0
  // If threshold1 <= input < threshold2, use color1
  // So find the highest threshold where value >= threshold
  let bucketPercentage = firstThresholdValue; // Default

  for (let i = sortedThresholds.length - 1; i >= 0; i--) {
    const [threshold, percentage] = sortedThresholds[i];
    if (value >= threshold) {
      bucketPercentage = percentage;
      break;
    }
  }

  return kelpColorScale(bucketPercentage, dataType);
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
