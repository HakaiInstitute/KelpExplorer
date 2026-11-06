import { useEffect, useState } from 'react';

import { readDataset, shippedFile } from '../utils/datasetFile';
import { extractYearCoverage } from '../utils/datasetYears';
import { DATASETS, DEFAULT_DATA_YEARS, LOADED_DATASETS } from '../utils/dataSources';
import { splitBySearchStatus } from '../utils/searchStatus';

/**
 * Fetch every dataset that ships a file. Each one is published as soon as it
 * arrives, so a small dataset doesn't wait on a large one; a dataset missing
 * from `datasets` is still loading.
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
 *   dataset's derived coverage, or its fallback until its file loads
 */
export const useKelpData = () => {
  const [datasets, setDatasets] = useState({});
  const [searched, setSearched] = useState({});
  const [dataYears, setDataYears] = useState(DEFAULT_DATA_YEARS);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadDataset = async (key) => {
      const { file, kind } = DATASETS[key];
      const response = await fetch(`${import.meta.env.BASE_URL}${shippedFile(file)}`);
      if (!response.ok) throw new Error(`Failed to fetch ${shippedFile(file)}`);
      const json = await readDataset(response);

      json.features?.forEach((feature, index) => {
        if (kind === 'species') {
          feature.properties = feature.properties || {};
          feature.properties._featureId = index;
        } else if (!feature.id) {
          feature.id = index;
        }
      });

      if (cancelled) return;
      const split = splitBySearchStatus(json);
      // Years and species come from the property names, never from a literal
      setDatasets((prev) => ({ ...prev, [key]: split.reported }));
      setSearched((prev) => ({ ...prev, [key]: split.searched }));
      setDataYears((prev) => ({ ...prev, [key]: extractYearCoverage(json) }));
    };

    LOADED_DATASETS.forEach((key) =>
      loadDataset(key).catch((err) => {
        console.error(`Error loading ${key} kelp data:`, err);
        if (!cancelled) setError(err.message);
      })
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const loading = !error && LOADED_DATASETS.some((key) => !datasets[key]);
  return { datasets, searched, dataYears, loading, error };
};
