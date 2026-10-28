/**
 * Kelp forest footprint (max extent) boundaries, one entry per outline layer.
 *
 * Served as Mapbox vector tilesets rather than bundled GeoJSON, so only the tiles
 * for the current viewport and zoom are fetched. Previously these shipped as
 * ~8.6 MB of GeoJSON downloaded on every map load, for layers that start hidden.
 * Adding a source costs nothing until a layer using it becomes visible.
 *
 * A data source with no entry here has no footprint: the Map adds no layer for it
 * and the Legend hides its footprint checkbox. Removing a footprint means deleting
 * its entry — nothing else references these tilesets.
 */
export const EXTENT_TILESETS = {
  'landsat-extent-outline': {
    dataSources: ['landsat'],
    sourceId: 'landsat-extent',
    // Bump ?v= after replacing the tileset to bust cached TileJSON
    url: 'mapbox://hakai.mjwiclvtr0wn?v=2',
    sourceLayer: 'cqa0oxe1ny1e6qly1v8d', // Landsat_kelp_maxextent_clipped_20260113
    beforeId: 'landsat-hexagons-fill',
    minzoom: 5, // Tileset is built for z5-12; no tiles exist below this
  },
  's2-extent-outline': {
    dataSources: ['sentinel'],
    sourceId: 'sentinel-extent',
    url: 'mapbox://hakai.qmd5pbc8d869',
    sourceLayer: 'fnfkwfbcsv5ilujl7dys',
    beforeId: 'sentinel-hexagons-fill',
    minzoom: 5, // Tileset is built for z5-12; no tiles exist below this
  },
  'aco-extent-outline': {
    dataSources: ['aco'],
    sourceId: 'aco-extent',
    url: 'mapbox://hakai.4uc0i63yai0z',
    sourceLayer: '6e4f30a04af9a87e77d3', // ACO_MaxExtent_Simplified
    beforeId: 'aco-hexagons-fill',
    minzoom: 5, // Tileset is built for z5-16; no tiles exist below this
  },
  'drone-extent-outline': {
    dataSources: ['drone'],
    sourceId: 'drone-extent',
    url: 'mapbox://hakai.418zgd4ak0qd',
    sourceLayer: '0c6085eacc9b1dbd1ba7', // Drone_Kelp_MaxExtent_Simplified
    beforeId: 'drone-hexagons-fill',
    minzoom: 7,
  },
};

/** Data sources that have a footprint layer, derived so the two can't drift apart */
export const FOOTPRINT_DATA_SOURCES = Object.values(EXTENT_TILESETS).flatMap(
  ({ dataSources }) => dataSources
);

/** Whether the given data source has a kelp forest footprint to show */
export const hasFootprint = (dataSource) => FOOTPRINT_DATA_SOURCES.includes(dataSource);
