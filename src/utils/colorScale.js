import { interpolateViridis } from "d3-scale-chromatic";

/**
 * Color scale configuration for kelp density visualization
 * Uses reversed Viridis scale with power transformation
 */

/**
 * Pixel to m² conversion factors for different satellite/sensor types
 * Note: Landsat hexagon data is now pre-scaled to m² in the JSON
 */
export const PIXEL_TO_M2 = {
  satellite: 1,    // Landsat hexagons: data is pre-scaled to m² in JSON
  landsat: 1,      // Alias for satellite
  sentinel: 1,     // Sentinel-2: data is pre-scaled to m² in JSON
  drone: 1,        // Drone data already in m²
  aco: 1,          // ACO data already in m²
  regions: 900,    // DFO regions: still in pixels, need conversion (30m × 30m)
};

/**
 * Get the pixel to m² conversion factor for a data type
 * @param {string} dataType - Type of data: 'satellite', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {number} - Conversion factor (m²/pixel)
 */
export function getPixelToM2(dataType) {
  return PIXEL_TO_M2[dataType] || PIXEL_TO_M2.satellite;
}

// Step percentages for creating color thresholds
// More granular at the low end to distinguish sparse kelp
export const STEP_PERCENTAGES = [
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
 * Applies the kelp density color scale transformation
 * @param {number} normalizedValue - Value between 0 and 1
 * @param {string} dataType - Type of data: 'satellite', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {string} - Hex color from Viridis scale
 */
export function kelpColorScale(normalizedValue, dataType = "satellite") {
  // Reverse the value (1 - value) so low values get yellow, high values get purple
  const reversed = 1 - normalizedValue;

  // Apply different transformations based on data type
  let tNew;
  switch (dataType) {
    case "sentinel":
      // Sentinel: use square root for balanced color distribution
      // This expands the yellow/green range for better visual differentiation
      tNew = Math.pow(reversed, 0.5);
      break;
    case "drone":
    case "aco":
    case "regions":
      // Use square root for more even color distribution (like coastal)
      // This expands the yellow/green range
      tNew = Math.pow(reversed, 0.5);
      break;
    case "satellite":
    default:
      // Original aggressive transformation for satellite data's huge range
      tNew = Math.pow(reversed, 10);
      break;
  }

  return interpolateViridis(tNew);
}

/**
 * Creates color steps array for Mapbox styling
 * @param {number} maxKelpValue - Maximum kelp pixel count
 * @param {string} dataType - Type of data: 'satellite', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {Array} - Array of alternating thresholds and colors for Mapbox
 */
export function createColorSteps(maxKelpValue, dataType = "satellite") {
  const colorSteps = [];

  // White for exactly 0 pixels (no kelp)
  colorSteps.push("#ffffff");

  if (!maxKelpValue || maxKelpValue <= 0) {
    // Fallback if max value not available
    return createFallbackColorSteps(dataType);
  }

  // Use different step percentages based on data type
  const stepPercentages =
    dataType === "drone" || dataType === "aco" || dataType === "regions"
      ? LINEAR_STEP_PERCENTAGES
      : STEP_PERCENTAGES;

  // Collect all thresholds with their colors
  const thresholds = new Map();

  // First threshold: any value > 0 gets yellow color
  // For drone/ACO/regions, even fractional pixels should show color
  if (dataType === "drone" || dataType === "aco" || dataType === "regions") {
    // 0.001 pixels = ~1m² - use 1% normalized value for yellow
    thresholds.set(0.001, kelpColorScale(0.01, dataType));
  }

  // Second threshold: 1 pixel gets bright yellow
  const firstThresholdValue =
    dataType === "drone" || dataType === "aco" || dataType === "regions"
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
  const sortedThresholds = Array.from(thresholds.entries()).sort(
    (a, b) => a[0] - b[0]
  );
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
 * @param {string} dataType - Type of data: 'satellite', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {Array} - Array of alternating thresholds and colors
 */
function createFallbackColorSteps(dataType = "satellite") {
  const colorSteps = [];
  const fallbackMax = 1000; // Default max for fallback

  // White for exactly 0
  colorSteps.push("#ffffff");

  // Use appropriate step percentages
  const stepPercentages =
    dataType === "drone" || dataType === "aco" || dataType === "regions"
      ? LINEAR_STEP_PERCENTAGES
      : STEP_PERCENTAGES;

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
  const sortedThresholds = Array.from(thresholds.entries()).sort(
    (a, b) => a[0] - b[0]
  );
  sortedThresholds.forEach(([threshold, color]) => {
    colorSteps.push(threshold);
    colorSteps.push(color);
  });

  return colorSteps;
}

/**
 * Formats kelp area for display
 * @param {number} pixels - Number of kelp pixels
 * @returns {number} - Area in square kilometers
 */
export function pixelsToArea(pixels) {
  const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²
  const M2_TO_KM2 = 1000000; // 1 km² = 1,000,000 m²
  return (pixels * PIXEL_TO_M2) / M2_TO_KM2;
}

/**
 * Gets the color for a specific kelp density value
 * @param {number} value - Kelp pixel count
 * @param {number} maxValue - Maximum kelp pixel count
 * @param {string} dataType - Type of data: 'satellite', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {string} - Hex color
 */
export function getKelpColor(value, maxValue, dataType = "satellite") {
  if (value === 0) return "#ffffff"; // White for no kelp
  if (!maxValue || maxValue <= 0) return kelpColorScale(0, dataType); // Yellow if no max

  const normalized = Math.min(value / maxValue, 1); // Ensure we don't exceed 1
  return kelpColorScale(normalized, dataType);
}
