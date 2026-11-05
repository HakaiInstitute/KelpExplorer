import { interpolateLab, piecewise } from 'd3';

/**
 * Orange (below / decreasing) → pale neutral → blue (above / increasing), shared
 * by the status and trend map modes. Sample with t in 0..1; 0.5 is the neutral midpoint.
 */
export const DIVERGING_RAMP = piecewise(interpolateLab, [
  '#c2410c',
  '#ff6a2b',
  '#ffc4a6',
  '#f2efe9',
  '#b8d4ff',
  '#4d9fff',
  '#1d5fc9',
]);

/**
 * Mapbox `interpolate` stops sampling the ramp evenly over a −1..1 input
 *
 * @param {number} count Number of intervals
 */
export const divergingStops = (count) =>
  Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    return [2 * t - 1, DIVERGING_RAMP(t)];
  }).flat();
