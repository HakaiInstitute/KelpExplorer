/**
 * Mann–Kendall trend test with Sen's slope.
 *
 * Points with a null/undefined value are skipped (not surveyed); zero is a
 * real observation (surveyed, no kelp) and is kept.
 */

export const MIN_TREND_YEARS = 5;
export const SIGNIFICANCE_LEVEL = 0.05;

const NO_TREND = {
  slope: 0,
  intercept: 0,
  tau: 0,
  pValue: 1,
  isSignificant: false,
  n: 0,
  trendLine: [],
};

/**
 * Two-sided Mann–Kendall test (normal approximation, tie-corrected variance,
 * continuity correction), matching pymannkendall's `original_test`. The slope
 * is Sen's: the median of all pairwise slopes, so gaps between years are honoured.
 *
 * @param {Array<{year: number, value: ?number}>} points
 * @returns {{slope: number, intercept: number, tau: number, pValue: number,
 *   isSignificant: boolean, n: number, trendLine: Array<{x: number, y: number}>}}
 *   `slope` in units/yr; `tau` is Kendall's tau (-1..1), whose sign is the trend's direction
 */
export function mannKendallTrend(points) {
  const valid = points
    .filter((d) => d.value !== null && d.value !== undefined)
    .sort((a, b) => a.year - b.year);
  const n = valid.length;
  if (n < MIN_TREND_YEARS) return { ...NO_TREND, n };

  const xs = valid.map((d) => d.year);
  const ys = valid.map((d) => d.value);

  let s = 0;
  const pairSlopes = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      s += Math.sign(ys[j] - ys[i]);
      if (xs[j] !== xs[i]) pairSlopes.push((ys[j] - ys[i]) / (xs[j] - xs[i]));
    }
  }

  // Tied values (often runs of zero kelp) shrink the variance of S
  const tieCounts = new Map();
  ys.forEach((y) => tieCounts.set(y, (tieCounts.get(y) ?? 0) + 1));
  let tieTerm = 0;
  tieCounts.forEach((t) => {
    tieTerm += t * (t - 1) * (2 * t + 5);
  });
  const varS = (n * (n - 1) * (2 * n + 5) - tieTerm) / 18;

  let pValue = 1;
  if (varS > 0 && s !== 0) {
    const z = (s - Math.sign(s)) / Math.sqrt(varS);
    pValue = 2 * normalUpperTail(Math.abs(z));
  }

  const slope = median(pairSlopes);
  const intercept = median(ys) - slope * median(xs);

  return {
    slope,
    intercept,
    tau: s / ((n * (n - 1)) / 2),
    pValue,
    isSignificant: pValue < SIGNIFICANCE_LEVEL,
    n,
    trendLine: xs.map((x) => ({ x, y: slope * x + intercept })),
  };
}

/**
 * Slope as % of the mean of the surveyed points per year; 0 when the mean is 0.
 *
 * @param {Array<{year: number, value: ?number}>} points
 * @param {number} slope
 */
export function percentPerYear(points, slope) {
  const valid = points.filter((d) => d.value !== null && d.value !== undefined);
  const mean = valid.reduce((acc, d) => acc + d.value, 0) / (valid.length || 1);
  return mean > 0 ? (100 * slope) / mean : 0;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Numerical Recipes erfcc, |error| < 1.2e-7
const ERFC_COEFFICIENTS = [
  -1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806, 0.27886807, -1.13520398, 1.48851587,
  -0.82215223, 0.17087277,
];

/** P(Z > z) for a standard normal */
export function normalUpperTail(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.5 * x);
  const poly = ERFC_COEFFICIENTS.reduceRight((acc, c) => c + t * acc, 0);
  const erfc = t * Math.exp(-x * x + poly);
  return z >= 0 ? erfc / 2 : 1 - erfc / 2;
}
