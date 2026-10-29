import area from '@turf/area';
import bbox from '@turf/bbox';
import booleanIntersects from '@turf/boolean-intersects';

import { DATASETS, DEFAULT_DATA_YEARS } from './dataSources';
import { trendOf } from './featureSeries';

/**
 * Find all features from a GeoJSON dataset that intersect the AOI polygon.
 * Uses bbox pre-filtering for performance.
 */
function findIntersectingFeatures(aoiFeature, dataset) {
  if (!dataset?.features?.length) return [];

  const aoiBbox = bbox(aoiFeature);
  const [aoiMinX, aoiMinY, aoiMaxX, aoiMaxY] = aoiBbox;

  return dataset.features.filter((feature) => {
    if (!feature.geometry) return false;

    // Quick bbox check first
    const featureBbox = bbox(feature);
    const [fMinX, fMinY, fMaxX, fMaxY] = featureBbox;
    if (fMaxX < aoiMinX || fMinX > aoiMaxX || fMaxY < aoiMinY || fMinY > aoiMaxY) {
      return false;
    }

    // Full intersection test
    return booleanIntersects(aoiFeature, feature);
  });
}

/**
 * Aggregate Landsat or Sentinel hexagon data across intersecting features.
 * Both use the same property pattern: nKelp_Sum_{year}
 * Landsat values are pre-scaled to m². Sentinel values are already in m².
 *
 * Iterates coverage.years rather than a range — derived year lists may have gaps.
 */
function aggregateSimpleData(features, coverage) {
  const yearData = [];

  for (const year of coverage?.years ?? []) {
    const key = `nKelp_Sum_${year}`;
    const values = [];

    for (const feature of features) {
      const val = feature.properties[key];
      if (val !== undefined && val !== null) {
        values.push(val);
      }
    }

    if (values.length > 0) {
      const sum = values.reduce((a, b) => a + b, 0);
      yearData.push({
        year,
        mean: sum / values.length,
        min: Math.min(...values),
        max: Math.max(...values),
        sum,
        count: values.length,
      });
    } else {
      yearData.push({ year, mean: null, min: null, max: null, sum: null, count: 0 });
    }
  }

  return yearData;
}

/**
 * Aggregate species-level data (drone/ACO) across intersecting features.
 * Properties follow: nKelp_Sum_{year}_{species}
 *
 * Years and species both come off the coverage.
 */
function aggregateSpeciesData(features, coverage) {
  const yearData = [];
  const speciesList = coverage?.species ?? [];

  for (const year of coverage?.years ?? []) {
    for (const species of speciesList) {
      const key = `nKelp_Sum_${year}_${species}`;
      const values = [];

      for (const feature of features) {
        const val = feature.properties[key];
        if (val !== undefined && val !== null) {
          values.push(val);
        }
      }

      if (values.length > 0) {
        const sum = values.reduce((a, b) => a + b, 0);
        yearData.push({
          year,
          species,
          mean: sum / values.length,
          min: Math.min(...values),
          max: Math.max(...values),
          sum,
          count: values.length,
        });
      } else {
        yearData.push({ year, species, mean: null, min: null, max: null, sum: null, count: 0 });
      }
    }
  }

  return yearData;
}

/**
 * Per year, how many features have a value (any species counts) and their
 * combined area in m².
 */
function reportingByYear(features, coverage) {
  const areas = features.map((f) => area(f));
  const suffixes = coverage?.species?.length ? coverage.species.map((s) => `_${s}`) : [''];

  return (coverage?.years ?? []).map((year) => {
    let hexes = 0;
    let reportedArea = 0;
    features.forEach((feature, i) => {
      const reports = suffixes.some((s) => feature.properties[`nKelp_Sum_${year}${s}`] != null);
      if (reports) {
        hexes += 1;
        reportedArea += areas[i];
      }
    });
    return { year, hexes, area: reportedArea };
  });
}

/**
 * Kelp total per year for one analysed source, species summed. `sum` is null
 * for a year with no data so charts can break the line there. `hexes` and
 * `area` cover only the hexagons that have data that year.
 */
export function yearlyTotals(sourceData) {
  const byYear = new Map();
  for (const { year, sum } of sourceData?.years ?? []) {
    const prev = byYear.get(year) ?? null;
    byYear.set(year, sum === null ? prev : (prev ?? 0) + sum);
  }
  const reporting = new Map((sourceData?.reporting ?? []).map((r) => [r.year, r]));

  return Array.from(byYear, ([year, sum]) => ({
    year,
    sum,
    hexes: reporting.get(year)?.hexes ?? 0,
    area: reporting.get(year)?.area ?? 0,
  })).sort((a, b) => a.year - b.year);
}

/**
 * Analyze all data sources within an AOI polygon.
 *
 * @param {Object} aoiGeojson - GeoJSON FeatureCollection with polygon(s)
 * @param {Object} datasets - raw GeoJSON keyed by dataset id; missing ones count as empty
 * @param {Object} dataYears - coverage per dataset id, from useKelpData
 * @returns {Object} Analysis results keyed by dataset id, or null per id without an AOI
 */
export function analyzeAOI(aoiGeojson, datasets, dataYears = DEFAULT_DATA_YEARS) {
  // Use the first feature as the AOI polygon
  const aoiFeature = aoiGeojson.features[0];

  return Object.fromEntries(
    Object.entries(DATASETS).map(([key, { kind }]) => {
      if (!aoiFeature) return [key, null];

      const features = findIntersectingFeatures(aoiFeature, datasets?.[key]);
      const aggregate = kind === 'species' ? aggregateSpeciesData : aggregateSimpleData;

      return [
        key,
        {
          years: aggregate(features, dataYears?.[key]),
          reporting: reportingByYear(features, dataYears?.[key]),
          hexCount: features.length,
          // Just geometries for mini-map rendering (avoids storing full properties)
          geometries: features.map((f) => f.geometry),
        },
      ];
    })
  );
}

/**
 * Trend of an AOI's yearly sums (`trendOf`, as for a single feature). Species
 * datasets get `{ speciesTrends }`, one per species. Null without data.
 *
 * @param {Object} sourceData - One dataset's analyzeAOI result
 * @param {string} datasetKey - Dataset id
 * @param {Object} [coverage] - The dataset's coverage; its years are the x axis
 */
export function aoiTrend(sourceData, datasetKey, coverage) {
  const rows = sourceData?.years ?? [];
  if (!rows.length) return null;

  if (DATASETS[datasetKey]?.kind === 'species') {
    const species = [...new Set(rows.map((d) => d.species))].sort();
    const pointsOf = (name) =>
      rows
        .filter((d) => d.species === name && d.sum !== null)
        .map((d) => ({ year: d.year, value: d.sum }));
    return {
      speciesTrends: Object.fromEntries(species.map((name) => [name, trendOf(pointsOf(name))])),
    };
  }

  // Every covered year; one with no sum was not surveyed
  const years = coverage?.years?.length ? coverage.years : rows.map((d) => d.year);
  const sums = new Map(rows.map((d) => [d.year, d.sum]));
  return trendOf(years.map((year) => ({ year, value: sums.get(year) ?? null })));
}
