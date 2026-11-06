import { gzipSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { prepareDataset, readDataset, shippedFile } from './datasetFile';

const hexagon = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
    ],
  ],
};

const feature = (properties, id) => ({
  type: 'Feature',
  ...(id != null && { id }),
  properties,
  geometry: hexagon,
});

describe('shippedFile', () => {
  it('names the gzipped JSON for a source file', () => {
    expect(shippedFile('Landsat_Kelp.geojson')).toBe('Landsat_Kelp.json.gz');
    expect(shippedFile('ACO_V5_Hexagons.json')).toBe('ACO_V5_Hexagons.json.gz');
  });
});

describe('prepareDataset', () => {
  it('keeps the year values, a non-default status and the label field', () => {
    const source = {
      type: 'FeatureCollection',
      name: 'export',
      features: [
        feature(
          {
            fid: 1,
            GRID_ID: '244_229',
            name: 'Site A',
            status: 'below_threshold',
            nKelp_Sum_2020: 12,
            nKelp_Sum_2021_Macro: 0,
            nKelp_Sum_2022: null,
          },
          7
        ),
        feature({ status: 'reported', nKelp_Sum_2020: 3 }),
      ],
    };

    expect(prepareDataset(source, { labelField: 'name' })).toEqual({
      type: 'FeatureCollection',
      features: [
        feature(
          {
            name: 'Site A',
            status: 'below_threshold',
            nKelp_Sum_2020: 12,
            nKelp_Sum_2021_Macro: 0,
          },
          7
        ),
        feature({ nKelp_Sum_2020: 3 }),
      ],
    });
  });

  it('drops unobserved hexagons', () => {
    const source = {
      type: 'FeatureCollection',
      features: [feature({ status: 'not_observed' }), feature({ status: 'no_kelp' })],
    };

    expect(prepareDataset(source).features.map((f) => f.properties)).toEqual([
      { status: 'no_kelp' },
    ]);
  });

  it('leaves the source untouched', () => {
    const properties = { fid: 1, nKelp_Sum_2020: null };
    prepareDataset({ type: 'FeatureCollection', features: [feature(properties)] });

    expect(properties).toEqual({ fid: 1, nKelp_Sum_2020: null });
  });
});

describe('readDataset', () => {
  const geojson = { type: 'FeatureCollection', features: [feature({ nKelp_Sum_2020: 1 })] };

  it('inflates a gzipped file', async () => {
    const response = new Response(gzipSync(JSON.stringify(geojson)));
    await expect(readDataset(response)).resolves.toEqual(geojson);
  });

  it('reads a file the browser already inflated', async () => {
    const response = new Response(JSON.stringify(geojson));
    await expect(readDataset(response)).resolves.toEqual(geojson);
  });
});
