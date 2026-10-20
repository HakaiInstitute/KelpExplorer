/**
 * OLS linear trend with a two-tailed t-test on the slope.
 *
 * Points with a null/undefined value are skipped (not surveyed); zero is a
 * real observation (surveyed, no kelp) and is kept.
 */

export const MIN_TREND_YEARS = 5;
export const SIGNIFICANCE_LEVEL = 0.05;

const NO_TREND = {
  slope: 0,
  intercept: 0,
  rSquared: 0,
  pValue: 1,
  isSignificant: false,
  n: 0,
  regressionLine: [],
};

/**
 * @param {Array<{year: number, value: ?number}>} points
 * @returns {{slope: number, intercept: number, rSquared: number, pValue: number,
 *   isSignificant: boolean, n: number, regressionLine: Array<{x: number, y: number}>}}
 */
export function linearTrend(points) {
  const valid = points.filter((d) => d.value !== null && d.value !== undefined);
  const n = valid.length;
  if (n < MIN_TREND_YEARS) return { ...NO_TREND, n };

  const xs = valid.map((d) => d.year);
  const ys = valid.map((d) => d.value);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let ssTotal = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - meanX) ** 2;
    sxy += (xs[i] - meanX) * (ys[i] - meanY);
    ssTotal += (ys[i] - meanY) ** 2;
  }
  if (sxx === 0) return { ...NO_TREND, n };

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const ssResidual = ys.reduce((acc, y, i) => acc + (y - (slope * xs[i] + intercept)) ** 2, 0);
  const rSquared = ssTotal > 0 ? 1 - ssResidual / ssTotal : 0;

  const df = n - 2;
  let pValue;
  if (ssTotal === 0) {
    pValue = 1;
  } else if (ssResidual === 0) {
    pValue = 0;
  } else {
    const se = Math.sqrt(ssResidual / df / sxx);
    pValue = tTestPValue(slope / se, df);
  }

  return {
    slope,
    intercept,
    rSquared,
    pValue,
    isSignificant: pValue < SIGNIFICANCE_LEVEL,
    n,
    regressionLine: xs.map((x) => ({ x, y: slope * x + intercept })),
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

/** Two-tailed p-value for Student's t with `df` degrees of freedom. */
export function tTestPValue(t, df) {
  return regularizedIncompleteBeta(df / (df + t * t), df / 2, 0.5);
}

// Regularized incomplete beta I_x(a, b), continued fraction (Numerical Recipes 6.4)
function regularizedIncompleteBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) return (front * betaContinuedFraction(x, a, b)) / a;
  return 1 - (front * betaContinuedFraction(1 - x, b, a)) / b;
}

function betaContinuedFraction(x, a, b) {
  const TINY = 1e-300;
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-12) break;
  }
  return h;
}

// Lanczos approximation
function logGamma(z) {
  const g = 7;
  const coef = [
    0.9999999999998099, 676.5203681218851, -1259.1392167224028, 771.3234287776531,
    -176.6156391857124, 12.507343278686905, -0.13857109526572012, 9.984369578019572e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = coef[0];
  for (let i = 1; i < g + 2; i++) x += coef[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
