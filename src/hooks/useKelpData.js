import { useState, useEffect } from "react";

/**
 * Custom hook to load and process kelp data from GeoJSON files
 * @returns {Object} { kelpData, droneData, acoData, dfoRegionsData, sentinelData, parsedDroneData, parsedACOData, loading, error }
 */
export const useKelpData = () => {
  const [kelpData, setKelpData] = useState(null);
  const [droneData, setDroneData] = useState(null);
  const [acoData, setAcoData] = useState(null);
  const [dfoRegionsData, setDfoRegionsData] = useState(null);
  const [sentinelData, setSentinelData] = useState(null);
  const [planetData, setPlanetData] = useState(null);
  const [parsedDroneData, setParsedDroneData] = useState([]);
  const [parsedACOData, setParsedACOData] = useState([]);
  const [droneMaxKelp, setDroneMaxKelp] = useState(0);
  const [acoMaxKelp, setAcoMaxKelp] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        // Load all six datasets in parallel
        const [
          kelpResponse,
          droneResponse,
          acoResponse,
          dfoResponse,
          sentinelResponse,
          planetResponse,
        ] = await Promise.all([
          fetch(
            `${
              import.meta.env.BASE_URL
            }Landsat_kelp_extent_HexagonsV6_NC_CC_Scaled.json`,
          ),
          fetch(
            `${
              import.meta.env.BASE_URL
            }Drone_kelp_hex_summary20251112-134934.geojson`,
          ),
          fetch(`${import.meta.env.BASE_URL}ACO_V5_Hexagons.json`),
          fetch(
            `${import.meta.env.BASE_URL}Landsat_kelp_extent_DFOSubAreas.json`,
          ),
          fetch(
            `${import.meta.env.BASE_URL}S2_4km2_Hex_Annual_V1_m2Scaled.geojson`,
          ),
          fetch(
            `${import.meta.env.BASE_URL}Planet_Kelp_1kmHex_CentralCoast_20260310.json`,
          ),
        ]);

        if (
          !kelpResponse.ok ||
          !droneResponse.ok ||
          !acoResponse.ok ||
          !dfoResponse.ok ||
          !sentinelResponse.ok ||
          !planetResponse.ok
        ) {
          throw new Error("Failed to fetch one or more data files");
        }

        const [kelpJson, droneJson, acoJson, dfoJson, sentinelJson, planetJson] =
          await Promise.all([
            kelpResponse.json(),
            droneResponse.json(),
            acoResponse.json(),
            dfoResponse.json(),
            sentinelResponse.json(),
            planetResponse.json(),
          ]);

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
        let calculatedDroneMax = 0;
        droneJson.features.forEach((feature) => {
          const props = feature.properties;
          const siteName = props.siteName || props.siteName_1;

          if (siteName) {
            for (let year = 2015; year <= 2025; year++) {
              const macroKey = `nKelp_Sum_${year}_Macro`;
              const nereoKey = `nKelp_Sum_${year}_Nereo`;
              const mixedKey = `nKelp_Sum_${year}_Mixed`;

              // Calculate total for this year to track max
              let yearTotal = 0;
              const macroExists = props[macroKey] !== undefined && props[macroKey] !== null;
              const nereoExists = props[nereoKey] !== undefined && props[nereoKey] !== null;
              const mixedExists = props[mixedKey] !== undefined && props[mixedKey] !== null;

              // Include entry if property exists (even if 0) - this means the area was surveyed
              if (macroExists) {
                droneDataByYearSite.push({
                  year: year,
                  siteName: siteName,
                  species: "Macro",
                  avg_area: props[macroKey],
                });
                yearTotal += props[macroKey];
              }

              if (nereoExists) {
                droneDataByYearSite.push({
                  year: year,
                  siteName: siteName,
                  species: "Nereo",
                  avg_area: props[nereoKey],
                });
                yearTotal += props[nereoKey];
              }

              if (mixedExists) {
                droneDataByYearSite.push({
                  year: year,
                  siteName: siteName,
                  species: "Mixed",
                  avg_area: props[mixedKey],
                });
                yearTotal += props[mixedKey];
              }

              if (yearTotal > calculatedDroneMax) {
                calculatedDroneMax = yearTotal;
              }
            }
          }
        });

        // Process ACO data - extract yearly kelp data for sidebar
        // Also calculate max kelp value across all features and years
        // Include 0 values when property exists to distinguish "surveyed, no kelp" from "not surveyed"
        const acoDataByGrid = [];
        let calculatedAcoMax = 0;
        acoJson.features.forEach((feature) => {
          const props = feature.properties;
          const gridId = props.GRID_ID || "Unknown Grid";

          for (let year = 2020; year <= 2024; year++) {
            const macroKey = `nKelp_Sum_${year}_Macro`;
            const nereoKey = `nKelp_Sum_${year}_Nereo`;

            // Calculate total for this year to track max
            let yearTotal = 0;
            const macroExists = props[macroKey] !== undefined && props[macroKey] !== null;
            const nereoExists = props[nereoKey] !== undefined && props[nereoKey] !== null;

            // Include entry if property exists (even if 0) - this means the area was surveyed
            if (macroExists) {
              acoDataByGrid.push({
                year: year,
                Regn_name: gridId,
                species: "Macro",
                avg_area: props[macroKey],
                low_data_flag: "",
              });
              yearTotal += props[macroKey];
            }

            if (nereoExists) {
              acoDataByGrid.push({
                year: year,
                Regn_name: gridId,
                species: "Nereo",
                avg_area: props[nereoKey],
                low_data_flag: "",
              });
              yearTotal += props[nereoKey];
            }

            if (yearTotal > calculatedAcoMax) {
              calculatedAcoMax = yearTotal;
            }
          }
        });

        // Process DFO regions data - ensure features have IDs
        if (dfoJson.features) {
          dfoJson.features.forEach((feature, index) => {
            if (!feature.id) {
              feature.id = index + 2000; // Offset to avoid conflicts
            }
          });
        }

        // Process Sentinel data - ensure features have IDs
        if (sentinelJson.features) {
          sentinelJson.features.forEach((feature, index) => {
            if (!feature.id) {
              feature.id = index + 6000; // Offset to avoid conflicts
            }
          });
        }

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
        setDfoRegionsData(dfoJson);
        setSentinelData(sentinelJson);
        setPlanetData(planetJson);
        setParsedDroneData(droneDataByYearSite);
        setParsedACOData(acoDataByGrid);
        setDroneMaxKelp(calculatedDroneMax);
        setAcoMaxKelp(calculatedAcoMax);
        setLoading(false);
      } catch (err) {
        console.error("Error loading kelp data:", err);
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
    dfoRegionsData,
    sentinelData,
    planetData,
    parsedDroneData,
    parsedACOData,
    droneMaxKelp,
    acoMaxKelp,
    loading,
    error,
  };
};
