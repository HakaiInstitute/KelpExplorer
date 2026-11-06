import { DATASETS } from './dataSources';

/** Anchor for the annual-area method on the About page; each satellite's Data page section links to it */
export const ANNUAL_AREA_HASH = 'annual-kelp-area';
export const ANNUAL_AREA_PATH = `/about#${ANNUAL_AREA_HASH}`;

/** Rows of the About page's annual-area table; each `AREA_METHODS` entry fills a column */
export const AREA_METHOD_ROWS = [
  { key: 'hexagon', label: 'Hexagon size' },
  { key: 'pixel', label: 'Pixel size' },
  { key: 'pixels', label: 'Pixels per hexagon' },
  { key: 'included', label: 'Hexagon gets statistics when' },
  { key: 'kelpPixel', label: 'A pixel counts as kelp when' },
  { key: 'year', label: 'A year gets a value when' },
  { key: 'area', label: 'Annual area' },
];

/** Each single-value dataset's annual-area numbers, keyed like `DATASETS` */
export const AREA_METHODS = {
  // Bell et al. (2023): counts clear habitat and works by quarter
  landsat: {
    hexagon: '10 km²',
    pixel: '30 m (900 m²)',
    pixels: '11,111',
    included: 'Clear habitat covers 0.675% (75 pixels)',
    kelpPixel:
      "Detected as kelp by a nearest neighbour classifier. Each pixel's area is scaled by the fraction of cloud-free images in which it is detected as kelp: kelp in 2 of 4 images counts as half a pixel (450 m²)",
    year: 'Clear views cover 75% of the hexagon’s habitat in July–September, with at most one other quarter falling short',
    area: 'Kelp pixels × 900 m²',
  },
  sentinel: {
    hexagon: '5 km²',
    pixel: '10 m (100 m²)',
    pixels: '50,000',
    included: 'Kelp covered 0.675% in some year (338 pixels)',
    kelpPixel:
      'Detected as kelp at least 3 times within the July–September window by a neural network model',
    year: 'Pixels seen at least 3 times reach 75% of the hexagon’s peak kelp pixel count in July–September',
    area: 'Kelp pixels × 100 m²',
  },
  planet: {
    hexagon: '1 km²',
    pixel: '3 m (9 m²)',
    pixels: 'about 111,111',
    included: 'Kelp covered 0.675% in some year (about 750 pixels)',
    kelpPixel:
      'Detected as kelp at least 3 times within the July–September window by a neural network model',
    year: 'Pixels seen at least 3 times reach 75% of the hexagon’s peak kelp pixel count in July–September',
    area: 'Kelp pixels × 9 m²',
  },
};

/** Dataset keys the table shows, in `DATASETS` order; hidden datasets are left out */
export const areaMethodSources = () =>
  Object.keys(DATASETS).filter((key) => AREA_METHODS[key] && !DATASETS[key].hidden);
