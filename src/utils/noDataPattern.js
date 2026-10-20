/**
 * Diagonal hatch drawn over hexagons with no data for the selected year, so they
 * read as unsurveyed rather than as open water or 0 m² (white). The Legend's
 * swatch uses the same colours via `--nodata-hatch` in index.css.
 */
export const NO_DATA_PATTERN = { light: 'nodata-hatch', dark: 'nodata-hatch-dark' };

const HATCH_RGBA = {
  light: [55, 65, 81, 140],
  dark: [212, 212, 212, 140],
};

// Device pixels, added at pixelRatio 2: 1px stripes, 8px apart
const SIZE = 16;
const STRIPE = 2;
const PIXEL_RATIO = 2;

/** RGBA image for `map.addImage`; stripes wrap at the edges so the tile repeats seamlessly. */
export const hatchImage = ([r, g, b, a]) => {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if ((x + y) % SIZE < STRIPE) data.set([r, g, b, a], (y * SIZE + x) * 4);
    }
  }
  return { width: SIZE, height: SIZE, data };
};

/** Register both hatch images on the map, once. */
export const addNoDataPatterns = (map) => {
  Object.entries(NO_DATA_PATTERN).forEach(([mode, id]) => {
    if (!map.hasImage(id)) {
      map.addImage(id, hatchImage(HATCH_RGBA[mode]), { pixelRatio: PIXEL_RATIO });
    }
  });
};
