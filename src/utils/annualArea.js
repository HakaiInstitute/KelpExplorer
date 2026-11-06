import { DATASETS } from './dataSources';

/** Anchor for the annual-area method on the About page; each satellite's Data page section links to it */
export const ANNUAL_AREA_HASH = 'annual-kelp-area';
export const ANNUAL_AREA_PATH = `/about#${ANNUAL_AREA_HASH}`;

/** Share of a hexagon that must be kelp (Landsat: clear habitat) for it to get statistics */
export const KELP_FLOOR = 0.00675;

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

const kelpPixelMethod = (pixelArea) => ({
  kelpPixel: 'Detected as kelp at least 3 times within the July–September window',
  year: 'Pixels seen at least 3 times reach 75% of the hexagon’s peak kelp pixel count in July–September',
  area: `Kelp pixels × ${pixelArea}`,
});

/** Each single-value dataset's annual-area numbers, keyed like `DATASETS` */
export const AREA_METHODS = {
  // Bell et al. (2023): counts clear habitat and works by quarter
  landsat: {
    hexagon: '10 km²',
    pixel: '30 m (900 m²)',
    pixels: '11,111',
    included: 'Clear habitat covers 0.675% (75 pixels)',
    kelpPixel: 'Not yes or no: each pixel adds the share of its clear views that saw kelp',
    year: 'Clear views cover 75% of the hexagon’s habitat in July–September, with at most one other quarter falling short',
    area: '900 m² × each pixel’s kelp share in its best quarter, summed',
  },
  sentinel: {
    hexagon: '5 km²',
    pixel: '10 m (100 m²)',
    pixels: '50,000',
    included: 'Kelp covered 0.675% in some year (338 pixels)',
    ...kelpPixelMethod('100 m²'),
  },
  planet: {
    hexagon: '1 km²',
    pixel: '3 m (9 m²)',
    pixels: 'about 111,111',
    included: 'Kelp covered 0.675% in some year (about 750 pixels)',
    ...kelpPixelMethod('9 m²'),
  },
};

/** Dataset keys the table shows, in `DATASETS` order; hidden datasets are left out */
export const areaMethodSources = () =>
  Object.keys(DATASETS).filter((key) => AREA_METHODS[key] && !DATASETS[key].hidden);
