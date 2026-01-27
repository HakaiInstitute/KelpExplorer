import { interpolateViridis } from "d3-scale-chromatic";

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
 *   - Step percentages (LINEAR_STEP_PERCENTAGES for drone/aco/regions, STEP_PERCENTAGES for satellite)
 *   - Color transformation (kelpColorScale with square root for drone/aco, power-10 for satellite)
 *   - Threshold rounding (Math.round for consistency)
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
 * @param {string} dataType - Type of data: 'satellite', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {Array} - Array of alternating thresholds and colors for Mapbox step expression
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
 * @param {string} dataType - Type of data: 'satellite', 'sentinel', 'drone', 'aco', or 'regions'
 * @returns {string} - Hex color matching the map's color for this value
 */
export function getKelpColor(value, maxValue, dataType = "satellite") {
  if (value === 0) return "#ffffff"; // White for no kelp
  if (!maxValue || maxValue <= 0) return kelpColorScale(0, dataType); // Yellow if no max

  // Build the same thresholds array as createColorSteps to ensure exact matching
  const stepPercentages =
    dataType === "drone" || dataType === "aco" || dataType === "regions"
      ? LINEAR_STEP_PERCENTAGES
      : STEP_PERCENTAGES;

  const thresholds = new Map();

  // Match the special thresholds from createColorSteps
  if (dataType === "drone" || dataType === "aco" || dataType === "regions") {
    thresholds.set(0.001, 0.01); // Map threshold to percentage
  }

  const firstThresholdValue =
    dataType === "drone" || dataType === "aco" || dataType === "regions"
      ? 0.01
      : 1 / maxValue;
  thresholds.set(1, firstThresholdValue);

  // Add the same thresholds as createColorSteps (with rounding)
  stepPercentages.forEach((percentage) => {
    const threshold = Math.round(maxValue * percentage);
    if (threshold > 1) {
      thresholds.set(threshold, percentage);
    }
  });

  // Sort thresholds and find which bucket this value falls into
  const sortedThresholds = Array.from(thresholds.entries()).sort(
    (a, b) => a[0] - b[0]
  );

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
 * Validates that getKelpColor produces colors matching createColorSteps thresholds
 * Use this in development to verify chart/map color consistency
 * @param {number} maxValue - Maximum kelp value to test
 * @param {string} dataType - Data type to test
 * @returns {boolean} - True if validation passes
 */
/**
 * Species color mapping for drone/ACO data
 * Consistent colors used across charts and trend displays
 */
export const SPECIES_COLORS = {
  Macro: "#ef4444", // red
  Nereo: "#3b82f6", // blue
  Mixed: "#10b981", // green
};

/**
 * Species display name mapping for scientific names
 */
export const SPECIES_DISPLAY_NAMES = {
  Macro: "Macrocystis pyrifera",
  Nereo: "Nereocystis luetkeana",
  Mixed: "Mixed",
};

/**
 * Species short name mapping (standard scientific abbreviation: G. species)
 */
export const SPECIES_SHORT_NAMES = {
  Macro: "M. pyrifera",
  Nereo: "N. luetkeana",
  Mixed: "Mixed",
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
  return SPECIES_COLORS[species] || "#f59e0b"; // orange fallback
}

export function validateColorConsistency(maxValue, dataType = "aco") {
  const colorSteps = createColorSteps(maxValue, dataType);

  // Extract thresholds from the color steps array
  // Format: [baseColor, threshold1, color1, threshold2, color2, ...]
  const thresholds = [];
  for (let i = 1; i < colorSteps.length; i += 2) {
    thresholds.push({ threshold: colorSteps[i], expectedColor: colorSteps[i + 1] });
  }

  // Test each threshold
  let allMatch = true;
  thresholds.forEach(({ threshold, expectedColor }) => {
    const actualColor = getKelpColor(threshold, maxValue, dataType);
    if (actualColor !== expectedColor) {
      console.warn(
        `Color mismatch at threshold ${threshold}: expected ${expectedColor}, got ${actualColor}`
      );
      allMatch = false;
    }
  });

  if (allMatch) {
    console.log(`✓ Color consistency validated for ${dataType} with max ${maxValue}`);
  }

  return allMatch;
}
