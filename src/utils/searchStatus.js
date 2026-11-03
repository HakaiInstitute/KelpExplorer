/**
 * Each hexagon's `status` from the hexagon pipeline (KelpExplorerHexagons): only
 * `reported` hexagons carry statistics. The others were searched and showed no
 * kelp or too little for stats, or were never observed. Files from before the
 * column existed hold only reported hexagons, so a missing status counts as one.
 */
export const SEARCH_STATUS = {
  reported: 'reported',
  belowThreshold: 'below_threshold',
  noKelp: 'no_kelp',
  notObserved: 'not_observed',
};

/** Popup text for a searched hexagon, keyed by status */
export const SEARCHED_LABELS = {
  [SEARCH_STATUS.belowThreshold]: 'Kelp seen, too little for stats',
  [SEARCH_STATUS.noKelp]: 'No kelp found',
};

const isReported = (feature) =>
  (feature.properties?.status ?? SEARCH_STATUS.reported) === SEARCH_STATUS.reported;

const isSearched = (feature) => feature.properties?.status in SEARCHED_LABELS;

/**
 * Split a FeatureCollection into the hexagons with statistics and the ones that
 * were searched without any. `not_observed` hexagons are in neither.
 *
 * @returns {{reported: Object, searched: Object}} Two FeatureCollections
 */
export const splitBySearchStatus = (geojson) => {
  const features = geojson.features ?? [];
  return {
    reported: { ...geojson, features: features.filter(isReported) },
    searched: { ...geojson, features: features.filter(isSearched) },
  };
};

/** Source id of a source's searched hexagons; its layers are `<id>-fill` and `<id>-outline` */
export const searchedSourceId = (sourceId) => `${sourceId}-searched`;
