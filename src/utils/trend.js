/**
 * Linear trend by REML generalised least squares with continuous-time AR(1) errors,
 * the fit of R's nlme::gls(y ~ year, correlation = corCAR1(form = ~ year), method = "REML").
 * Observations `d` years apart correlate as phi^d, so unsurveyed years are spaced
 * honestly. The slope's two-tailed t-test has n - 2 degrees of freedom, as nlme reports.
 *
 * Points with a null/undefined value are skipped (not surveyed); zero is a
 * real observation (surveyed, no kelp) and is kept.
 */

export const MIN_TREND_YEARS = 5;
export const SIGNIFICANCE_LEVEL = 0.05;
// corCAR1's phi lives in (0, 1); the search stops short of 1, where the fit is singular
export const MAX_PHI = 0.99;

const NO_TREND = {
  slope: 0,
  intercept: 0,
  phi: 0,
  pValue: 1,
  isSignificant: false,
  n: 0,
  regressionLine: [],
};

/**
 * GLS fit at a given phi. Whitening by the AR(1) Cholesky factor is a one-step
 * recursion, so a fit costs O(n). Returns the REML profile log-likelihood
 * (up to a constant), the coefficients, rss and (X'V^-1 X) entries.
 * `xs` are centred years, sorted ascending.
 */
function glsFit(xs, ys, phi) {
  const n = xs.length;
  let s11 = 0;
  let s12 = 0;
  let s22 = 0;
  let t1 = 0;
  let t2 = 0;
  let logDetV = 0;
  // whitened (1, x, y) of the previous point's raw values
  let pc = 0;
  let px = 0;
  let py = 0;
  const wc = new Float64Array(n);
  const wx = new Float64Array(n);
  const wy = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let c = 1;
    let x = xs[i];
    let y = ys[i];
    if (i > 0) {
      const r = phi === 0 ? 0 : phi ** (xs[i] - xs[i - 1]);
      const k = 1 / Math.sqrt(1 - r * r);
      logDetV += Math.log(1 - r * r);
      c = (1 - r * pc) * k;
      x = (xs[i] - r * px) * k;
      y = (ys[i] - r * py) * k;
    }
    pc = 1;
    px = xs[i];
    py = ys[i];
    wc[i] = c;
    wx[i] = x;
    wy[i] = y;
    s11 += c * c;
    s12 += c * x;
    s22 += x * x;
    t1 += c * y;
    t2 += x * y;
  }
  const det = s11 * s22 - s12 * s12;
  const b0 = (s22 * t1 - s12 * t2) / det;
  const b1 = (s11 * t2 - s12 * t1) / det;
  let rss = 0;
  for (let i = 0; i < n; i++) rss += (wy[i] - b0 * wc[i] - b1 * wx[i]) ** 2;
  const logLik = -((n - 2) / 2) * Math.log(rss) - logDetV / 2 - Math.log(det) / 2;
  return { logLik, b0, b1, rss, s11, det };
}

const GRID = 12;
const GOLDEN = (Math.sqrt(5) - 1) / 2;

/** phi in [0, MAX_PHI] maximising the REML likelihood: coarse grid, then golden section */
function fitPhi(xs, ys) {
  const f = (phi) => glsFit(xs, ys, phi).logLik;
  const values = [];
  let best = 0;
  for (let i = 0; i <= GRID; i++) {
    values.push(f((i / GRID) * MAX_PHI));
    if (values[i] > values[best]) best = i;
  }
  let lo = (Math.max(best - 1, 0) / GRID) * MAX_PHI;
  let hi = (Math.min(best + 1, GRID) / GRID) * MAX_PHI;
  let a = hi - GOLDEN * (hi - lo);
  let b = lo + GOLDEN * (hi - lo);
  let fa = f(a);
  let fb = f(b);
  while (hi - lo > 1e-6) {
    if (fa < fb) {
      lo = a;
      a = b;
      fa = fb;
      b = lo + GOLDEN * (hi - lo);
      fb = f(b);
    } else {
      hi = b;
      b = a;
      fb = fa;
      a = hi - GOLDEN * (hi - lo);
      fa = f(a);
    }
  }
  const phi = (lo + hi) / 2;
  // The optimum can sit on either end; take it if the interior search did not beat it
  const candidates = [phi, 0, MAX_PHI];
  return candidates.reduce((p, q) => (f(q) > f(p) ? q : p));
}

/**
 * @param {Array<{year: number, value: ?number}>} points
 * @returns {{slope: number, intercept: number, phi: number, pValue: number,
 *   isSignificant: boolean, n: number, regressionLine: Array<{x: number, y: number}>}}
 */
export function linearTrend(points) {
  const valid = points
    .filter((d) => d.value !== null && d.value !== undefined)
    .sort((a, b) => a.year - b.year);
  const n = valid.length;
  if (n < MIN_TREND_YEARS) return { ...NO_TREND, n };

  const meanX = valid.reduce((a, d) => a + d.year, 0) / n;
  const meanY = valid.reduce((a, d) => a + d.value, 0) / n;
  const xs = valid.map((d) => d.year - meanX);
  const ys = valid.map((d) => d.value);
  const sxx = xs.reduce((a, x) => a + x * x, 0);
  if (sxx === 0) return { ...NO_TREND, n };
  const repeatedYear = valid.some((d, i) => i > 0 && d.year === valid[i - 1].year);

  const ssTotal = ys.reduce((a, y) => a + (y - meanY) ** 2, 0);
  const ols = glsFit(xs, ys, 0);
  let phi = 0;
  let fit = ols;
  let pValue;
  if (ssTotal === 0) {
    pValue = 1;
  } else if (ols.rss <= 1e-24 * ssTotal) {
    pValue = 0;
  } else {
    // Repeated years have no spacing to correlate over: plain least squares
    phi = repeatedYear ? 0 : fitPhi(xs, ys);
    fit = glsFit(xs, ys, phi);
    const df = n - 2;
    const se = Math.sqrt((fit.rss / df) * (fit.s11 / fit.det));
    pValue = tTestPValue(fit.b1 / se, df);
  }

  const slope = ssTotal === 0 ? 0 : fit.b1;
  const intercept = fit.b0 - slope * meanX;
  return {
    slope,
    intercept,
    phi,
    pValue,
    isSignificant: pValue < SIGNIFICANCE_LEVEL,
    n,
    regressionLine: valid.map((d) => ({ x: d.year, y: slope * d.year + intercept })),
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
