/**
 * Hexagon fill opacity. Solid when zoomed out, so the basemap can't tint the
 * colours, then easing off as you zoom in so the coastline shows through.
 */
export const FILL_OPACITY_BY_ZOOM = [
  [8, 1],
  [12, 0.6],
];

/**
 * Opacity expression that hides features where `visible` is false. Mapbox only
 * allows zoom at the top of an expression, so the test is repeated per stop.
 *
 * @param {Array} visible Boolean Mapbox expression
 */
export const fillOpacity = (visible) => [
  'interpolate',
  ['linear'],
  ['zoom'],
  ...FILL_OPACITY_BY_ZOOM.flatMap(([zoom, opacity]) => [zoom, ['case', visible, opacity, 0]]),
];
