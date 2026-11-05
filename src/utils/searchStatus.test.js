import { describe, expect, it } from 'vitest';

import { splitBySearchStatus } from './searchStatus';

const feature = (id, status) => ({
  id,
  type: 'Feature',
  geometry: null,
  properties: status === undefined ? {} : { status },
});

describe('splitBySearchStatus', () => {
  it('keeps reported hexagons for stats and searched ones apart, dropping the unobserved', () => {
    const geojson = {
      type: 'FeatureCollection',
      features: [
        feature(1, 'reported'),
        feature(2, 'below_threshold'),
        feature(3, 'no_kelp'),
        feature(4, 'not_observed'),
      ],
    };

    const { reported, searched } = splitBySearchStatus(geojson);

    expect(reported.features.map((f) => f.id)).toEqual([1]);
    expect(searched.features.map((f) => f.id)).toEqual([2, 3]);
    expect(reported.type).toBe('FeatureCollection');
  });

  it('treats a file without the status column as all reported', () => {
    const geojson = { type: 'FeatureCollection', features: [feature(1), feature(2)] };

    const { reported, searched } = splitBySearchStatus(geojson);

    expect(reported.features).toHaveLength(2);
    expect(searched.features).toHaveLength(0);
  });
});
