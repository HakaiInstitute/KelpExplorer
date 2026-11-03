import { useEffect, useState } from 'react';

import { extractYearCoverage } from '../utils/datasetYears';
import { DATASETS, DEFAULT_DATA_YEARS, LOADED_DATASETS } from '../utils/dataSources';
import { splitBySearchStatus } from '../utils/searchStatus';

/**
 * Fetch every dataset that ships a file, in one batch.
 *
 * Features are given ids here so hover and selection work through Mapbox feature
 * state: single-value features keep any GeoJSON id they have, species features
 * (whose files ship without a usable one) get `_featureId` for `promoteId`.
 * Feature state is scoped per source, so ids only need to be unique within one.
 *
 * Only hexagons with statistics go in `datasets`; the ones searched without
 * any (searchStatus.js) go in `searched`, so nothing that reads kelp values
 * ever sees them.
 *
 * @returns {{datasets: Object<string, Object>, searched: Object<string, Object>,
 *   dataYears: Object, loading: boolean, error: ?string}}
 *   `datasets` and `searched` are keyed by dataset id; `dataYears` holds each
 *   dataset's derived coverage, or its fallback when it has no file
 */
export const useKelpData = () => {
  const [datasets, setDatasets] = useState({});
  const [searched, setSearched] = useState({});
  const [dataYears, setDataYears] = useState(DEFAULT_DATA_YEARS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        const loaded = await Promise.all(
          LOADED_DATASETS.map(async (key) => {
            const response = await fetch(`${import.meta.env.BASE_URL}${DATASETS[key].file}`);
            if (!response.ok) throw new Error(`Failed to fetch ${DATASETS[key].file}`);
            return [key, await response.json()];
          })
        );

        loaded.forEach(([key, json]) => {
          const { kind } = DATASETS[key];
          json.features?.forEach((feature, index) => {
            if (kind === 'species') {
              feature.properties = feature.properties || {};
              feature.properties._featureId = index;
            } else if (!feature.id) {
              feature.id = index;
            }
          });
        });

        const split = loaded.map(([key, json]) => [key, splitBySearchStatus(json)]);
        setSearched(Object.fromEntries(split.map(([key, { searched: s }]) => [key, s])));

        // Years and species come from the property names, never from a literal
        setDatasets(Object.fromEntries(split.map(([key, { reported }]) => [key, reported])));
        setDataYears({
          ...DEFAULT_DATA_YEARS,
          ...Object.fromEntries(loaded.map(([key, json]) => [key, extractYearCoverage(json)])),
        });
        setLoading(false);
      } catch (err) {
        console.error('Error loading kelp data:', err);
        setError(err.message);
        setLoading(false);
      }
    };

    loadData();
  }, []);

  return { datasets, searched, dataYears, loading, error };
};
