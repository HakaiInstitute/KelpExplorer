import { useEffect, useState } from 'react';

import { computeSigmaClippedMax } from '../utils/colorScale';
import { extractYearCoverage } from '../utils/datasetYears';
import { DATASETS, DEFAULT_DATA_YEARS } from '../utils/dataSources';

/**
 * Custom hook to load and process kelp data from GeoJSON files
 * @returns {Object} { kelpData, droneData, acoData, sentinelData, parsedDroneData, parsedACOData, dataYears, loading, error }
 */
export const useKelpData = () => {
  const [kelpData, setKelpData] = useState(null);
  const [droneData, setDroneData] = useState(null);
  const [acoData, setAcoData] = useState(null);
  const sentinelData = null;
  const [planetData, setPlanetData] = useState(null);
  const [parsedDroneData, setParsedDroneData] = useState([]);
  const [parsedACOData, setParsedACOData] = useState([]);
  const [droneMaxKelp, setDroneMaxKelp] = useState(0);
  const [acoMaxKelp, setAcoMaxKelp] = useState(0);
  const [dataYears, setDataYears] = useState(DEFAULT_DATA_YEARS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        // Load datasets in parallel (sentinel removed for prod)
        const [kelpResponse, droneResponse, acoResponse, planetResponse] = await Promise.all([
          fetch(`${import.meta.env.BASE_URL}${DATASETS.landsat.file}`),
          fetch(`${import.meta.env.BASE_URL}${DATASETS.drone.file}`),
          fetch(`${import.meta.env.BASE_URL}${DATASETS.aco.file}`),
          fetch(`${import.meta.env.BASE_URL}${DATASETS.planet.file}`),
        ]);

        if (!kelpResponse.ok || !droneResponse.ok || !acoResponse.ok || !planetResponse.ok) {
          throw new Error('Failed to fetch one or more data files');
        }

        const [kelpJson, droneJson, acoJson, planetJson] = await Promise.all([
          kelpResponse.json(),
          droneResponse.json(),
          acoResponse.json(),
          planetResponse.json(),
        ]);

        // Years and species come from the property names, never from a literal
        const landsatCoverage = extractYearCoverage(kelpJson);
        const droneCoverage = extractYearCoverage(droneJson);
        const acoCoverage = extractYearCoverage(acoJson);
        const planetCoverage = extractYearCoverage(planetJson);

        // Process kelp data - ensure features have IDs
        if (kelpJson.features) {
          kelpJson.features.forEach((feature, index) => {
            if (!feature.id) {
              feature.id = index;
            }
          });
        }

        // Process drone data - extract yearly kelp data for sidebar
        // Also calculate max kelp value across all features and years
        // Include 0 values when property exists to distinguish "surveyed, no kelp" from "not surveyed"
        const droneDataByYearSite = [];
        const droneTotals = [];
        droneJson.features.forEach((feature) => {
          const props = feature.properties;
          const siteName = props.siteName;

          if (siteName) {
            droneCoverage.years.forEach((year) => {
              let yearTotal = 0;

              droneCoverage.species.forEach((species) => {
                const value = props[`nKelp_Sum_${year}_${species}`];
                if (value === undefined || value === null) return;

                droneDataByYearSite.push({
                  year: year,
                  siteName: siteName,
                  species: species,
                  avg_area: value,
                });
                yearTotal += value;
              });

              if (yearTotal > 0) droneTotals.push(yearTotal);
            });
          }
        });
        const calculatedDroneMax = computeSigmaClippedMax(droneTotals);

        // Process ACO data - extract yearly kelp data for sidebar
        // Also calculate max kelp value across all features and years
        // Include 0 values when property exists to distinguish "surveyed, no kelp" from "not surveyed"
        const acoDataByGrid = [];
        const acoTotals = [];
        acoJson.features.forEach((feature) => {
          const props = feature.properties;
          const gridId = props.GRID_ID || 'Unknown Grid';

          acoCoverage.years.forEach((year) => {
            let yearTotal = 0;

            acoCoverage.species.forEach((species) => {
              const value = props[`nKelp_Sum_${year}_${species}`];
              if (value === undefined || value === null) return;

              acoDataByGrid.push({
                year: year,
                Regn_name: gridId,
                species: species,
                avg_area: value,
                low_data_flag: '',
              });
              yearTotal += value;
            });

            if (yearTotal > 0) acoTotals.push(yearTotal);
          });
        });
        const calculatedAcoMax = computeSigmaClippedMax(acoTotals);

        // Process Planet data - ensure features have IDs
        if (planetJson.features) {
          planetJson.features.forEach((feature, index) => {
            if (!feature.id) {
              feature.id = index + 7000; // Offset to avoid conflicts
            }
          });
        }

        setKelpData(kelpJson);
        setDroneData(droneJson);
        setAcoData(acoJson);
        setPlanetData(planetJson);
        setParsedDroneData(droneDataByYearSite);
        setParsedACOData(acoDataByGrid);
        setDroneMaxKelp(calculatedDroneMax);
        setAcoMaxKelp(calculatedAcoMax);
        setDataYears({
          landsat: landsatCoverage,
          // Sentinel is never fetched, so it keeps its declared fallback
          sentinel: DEFAULT_DATA_YEARS.sentinel,
          planet: planetCoverage,
          drone: droneCoverage,
          aco: acoCoverage,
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

  return {
    kelpData,
    droneData,
    acoData,
    sentinelData,
    planetData,
    parsedDroneData,
    parsedACOData,
    droneMaxKelp,
    acoMaxKelp,
    dataYears,
    loading,
    error,
  };
};
