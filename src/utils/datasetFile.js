/**
 * The file a dataset ships as. Its source GeoJSON in data/ is trimmed to what
 * the app reads and gzipped into public/ by scripts/prepare-data.mjs; the app
 * fetches that and inflates it in the browser. Hosts don't reliably compress
 * GeoJSON (Amplify serves it as application/geo+json, uncompressed), so the
 * file carries its own compression.
 */

import { SEARCH_STATUS } from './searchStatus';

const YEAR_KEY = /^nKelp_Sum_\d{4}/;

/** public/ file name for a source file in data/, e.g. `Landsat.geojson` → `Landsat.json.gz` */
export const shippedFile = (file) => `${file.replace(/\.(geo)?json$/, '')}.json.gz`;

/**
 * Keep only what the app reads: year values, a non-default `status` and the
 * label field. Unobserved hexagons are dropped, and so are null values — every
 * reader treats a missing value as null.
 *
 * @param {Object} geojson Source FeatureCollection; not modified
 * @param {{labelField?: string}} [options]
 * @returns {Object} The trimmed FeatureCollection
 */
export function prepareDataset(geojson, { labelField } = {}) {
  const keep = (key) => YEAR_KEY.test(key) || key === 'status' || key === labelField;

  const features = geojson.features
    .filter((feature) => feature.properties?.status !== SEARCH_STATUS.notObserved)
    .map(({ id, properties, geometry }) => ({
      type: 'Feature',
      ...(id != null && { id }),
      properties: Object.fromEntries(
        Object.entries(properties ?? {}).filter(
          ([key, value]) =>
            keep(key) && value != null && !(key === 'status' && value === SEARCH_STATUS.reported)
        )
      ),
      geometry,
    }));

  return { type: 'FeatureCollection', features };
}

const isGzip = (bytes) => bytes[0] === 0x1f && bytes[1] === 0x8b;

/**
 * Parse a fetched dataset, inflating it if it's still gzipped. A server that
 * sent it with `Content-Encoding: gzip` has already had the browser inflate it.
 *
 * @param {Response} response
 * @returns {Promise<Object>} The FeatureCollection
 */
export async function readDataset(response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!isGzip(bytes)) return new Response(bytes).json();

  const inflated = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(inflated).json();
}
