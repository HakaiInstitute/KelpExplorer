import booleanIntersects from "@turf/boolean-intersects";
import bbox from "@turf/bbox";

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
 */
function aggregateSimpleData(features, yearStart, yearEnd) {
  const yearData = [];

  for (let year = yearStart; year <= yearEnd; year++) {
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
 */
function aggregateSpeciesData(features, yearStart, yearEnd, speciesList) {
  const yearData = [];

  for (let year = yearStart; year <= yearEnd; year++) {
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
 * Analyze all data sources within an AOI polygon.
 *
 * @param {Object} aoiGeojson - GeoJSON FeatureCollection with polygon(s)
 * @param {Object} datasets - { kelpData, sentinelData, planetData, droneData, acoData } raw GeoJSON
 * @returns {Object} Analysis results per data source
 */
export function analyzeAOI(aoiGeojson, { kelpData, sentinelData, planetData, droneData, acoData }) {
  // Use the first feature as the AOI polygon
  const aoiFeature = aoiGeojson.features[0];
  if (!aoiFeature) {
    return { landsat: null, sentinel: null, planet: null, drone: null, aco: null };
  }

  // Find intersecting features for each dataset
  const landsatFeatures = findIntersectingFeatures(aoiFeature, kelpData);
  const sentinelFeatures = findIntersectingFeatures(aoiFeature, sentinelData);
  const planetFeatures = findIntersectingFeatures(aoiFeature, planetData);
  const droneFeatures = findIntersectingFeatures(aoiFeature, droneData);
  const acoFeatures = findIntersectingFeatures(aoiFeature, acoData);

  // Extract just geometries for mini-map rendering (avoids storing full properties)
  const extractGeometries = (features) =>
    features.map((f) => f.geometry);

  return {
    landsat: {
      years: aggregateSimpleData(landsatFeatures, 1985, 2023),
      hexCount: landsatFeatures.length,
      geometries: extractGeometries(landsatFeatures),
    },
    sentinel: {
      years: aggregateSimpleData(sentinelFeatures, 2020, 2024),
      hexCount: sentinelFeatures.length,
      geometries: extractGeometries(sentinelFeatures),
    },
    planet: {
      years: aggregateSimpleData(planetFeatures, 2021, 2025),
      hexCount: planetFeatures.length,
      geometries: extractGeometries(planetFeatures),
    },
    drone: {
      years: aggregateSpeciesData(droneFeatures, 2015, 2025, ["Macro", "Nereo", "Mixed"]),
      hexCount: droneFeatures.length,
      geometries: extractGeometries(droneFeatures),
    },
    aco: {
      years: aggregateSpeciesData(acoFeatures, 2020, 2024, ["Macro", "Nereo"]),
      hexCount: acoFeatures.length,
      geometries: extractGeometries(acoFeatures),
    },
  };
}
