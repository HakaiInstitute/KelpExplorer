import { computeSigmaClippedMax } from './colorScale';

/**
 * Viewport-scoped colour scale maxima.
 *
 * Each data source is indexed once into a list of per-feature bounding boxes
 * paired with that feature's kelp values across every year. Rescaling to the
 * current view is then a bbox test plus a sigma clip over the surviving values,
 * cheap enough to run on every map move.
 *
 * Values stay in each source's native units (m² everywhere except DFO regions,
 * which remain in Landsat pixels) so the result can be handed straight to
 * createColorSteps().
 */

/**
 * Grows a bbox to cover a GeoJSON coordinate array of any nesting depth
 * @param {number[]} bbox - [west, south, east, north], mutated in place
 * @param {Array} coords - Coordinate, or nested array of coordinates
 */
function growBbox(bbox, coords) {
  if (typeof coords[0] === 'number') {
    const [lng, lat] = coords;
    if (lng < bbox[0]) bbox[0] = lng;
    if (lat < bbox[1]) bbox[1] = lat;
    if (lng > bbox[2]) bbox[2] = lng;
    if (lat > bbox[3]) bbox[3] = lat;
    return;
  }
  coords.forEach((child) => growBbox(bbox, child));
}

/**
 * Builds the bbox + values index for one data source.
 *
 * Only positive totals are kept — the sigma clip ignores zeros, so storing them
 * would just make the index bigger.
 *
 * @param {Array} features - GeoJSON features for the source
 * @param {Object} config - { firstYear, lastYear, suffixes } describing the year keys
 *   to sum; suffixes is [''] for a single-value source, one entry per species column
 *   otherwise
 * @returns {Array} - Index of { bbox, values } entries
 */
export function buildViewportIndex(features, { firstYear, lastYear, suffixes }) {
  return features.reduce((index, feature) => {
    if (!feature.geometry?.coordinates) return index;

    const values = [];
    for (let year = firstYear; year <= lastYear; year++) {
      let total = 0;
      suffixes.forEach((suffix) => {
        const value = feature.properties[`nKelp_Sum_${year}${suffix}`];
        if (value != null) total += value;
      });
      if (total > 0) values.push(total);
    }
    if (values.length === 0) return index;

    const bbox = [Infinity, Infinity, -Infinity, -Infinity];
    growBbox(bbox, feature.geometry.coordinates);
    index.push({ bbox, values });
    return index;
  }, []);
}

/**
 * Sigma-clipped max over the features whose bbox intersects the given bounds
 * @param {Array} index - Index from buildViewportIndex()
 * @param {number[]|null} bounds - [west, south, east, north], or null for the whole dataset
 * @param {number} sigma - Standard deviations above the mean to cap at; lower spreads
 *   the colour range over more of the data at the cost of clipping more hexagons
 * @returns {number} - Clipped max (0 if nothing in view has kelp)
 */
export function maxInBounds(index, bounds = null, sigma = 2) {
  if (!index) return 0;

  const values = [];
  index.forEach((entry) => {
    if (bounds) {
      const [west, south, east, north] = bounds;
      const [minLng, minLat, maxLng, maxLat] = entry.bbox;
      if (maxLng < west || minLng > east || maxLat < south || minLat > north) return;
    }
    values.push(...entry.values);
  });

  return computeSigmaClippedMax(values, sigma);
}
