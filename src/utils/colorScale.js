import { interpolateViridis } from "d3-scale-chromatic";

/**
 * Color scale configuration for kelp density visualization
 * Uses reversed Viridis scale with power transformation
 */

// Step percentages for creating color thresholds
// More granular at the low end to distinguish sparse kelp
export const STEP_PERCENTAGES = [
  0.005, // 0.5%
  0.01,  // 1%
  0.02,  // 2%
  0.03,  // 3%
  0.05,  // 5%
  0.07,  // 7%
  0.1,   // 10%
  0.15,  // 15%
  0.2,   // 20%
  0.3,   // 30%
  0.4,   // 40%
  0.5,   // 50%
  0.6,   // 60%
  0.7,   // 70%
  0.8,   // 80%
  0.9,   // 90%
  1.0    // 100%
];

/**
 * Applies the kelp density color scale transformation
 * @param {number} normalizedValue - Value between 0 and 1
 * @returns {string} - Hex color from Viridis scale
 */
export function kelpColorScale(normalizedValue) {
  // Reverse the value (1 - value) so low values get yellow, high values get purple
  const reversed = 1 - normalizedValue;
  // Apply power transformation to emphasize differences at low densities
  const tNew = Math.pow(reversed, 10);
  return interpolateViridis(tNew);
}

/**
 * Creates color steps array for Mapbox styling
 * @param {number} maxKelpValue - Maximum kelp pixel count
 * @returns {Array} - Array of alternating thresholds and colors for Mapbox
 */
export function createColorSteps(maxKelpValue) {
  const colorSteps = [];
  
  // White for exactly 0 pixels (no kelp)
  colorSteps.push("#ffffff");
  
  if (!maxKelpValue || maxKelpValue <= 0) {
    // Fallback if max value not available
    return createFallbackColorSteps();
  }
  
  // First threshold: 1 pixel gets bright yellow
  colorSteps.push(1); // 1 pixel threshold
  colorSteps.push(kelpColorScale(1 / maxKelpValue)); // Very close to 0%, so very yellow
  
  // Add remaining thresholds
  STEP_PERCENTAGES.forEach(percentage => {
    const threshold = Math.round(maxKelpValue * percentage);
    // Skip if threshold is 1 or less (we already handled that)
    if (threshold > 1) {
      colorSteps.push(threshold);
      colorSteps.push(kelpColorScale(percentage));
    }
  });
  
  return colorSteps;
}

/**
 * Creates fallback color steps when max value is not available
 * @returns {Array} - Array of alternating thresholds and colors
 */
function createFallbackColorSteps() {
  const colorSteps = [];
  const fallbackMax = 1000; // Default max for fallback
  
  // White for exactly 0
  colorSteps.push("#ffffff");
  
  // 1 pixel gets yellow
  colorSteps.push(1);
  colorSteps.push(kelpColorScale(0.001));
  
  // Add remaining steps
  STEP_PERCENTAGES.forEach(percentage => {
    const threshold = Math.round(fallbackMax * percentage);
    if (threshold > 1) {
      colorSteps.push(threshold);
      colorSteps.push(kelpColorScale(percentage));
    }
  });
  
  return colorSteps;
}

/**
 * Formats kelp area for display
 * @param {number} pixels - Number of kelp pixels
 * @returns {number} - Area in square meters
 */
export function pixelsToArea(pixels) {
  const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²
  return pixels * PIXEL_TO_M2;
}

/**
 * Gets the color for a specific kelp density value
 * @param {number} value - Kelp pixel count
 * @param {number} maxValue - Maximum kelp pixel count
 * @returns {string} - Hex color
 */
export function getKelpColor(value, maxValue) {
  if (value === 0) return "#ffffff"; // White for no kelp
  if (!maxValue || maxValue <= 0) return kelpColorScale(0); // Yellow if no max
  
  const normalized = Math.min(value / maxValue, 1); // Ensure we don't exceed 1
  return kelpColorScale(normalized);
}
