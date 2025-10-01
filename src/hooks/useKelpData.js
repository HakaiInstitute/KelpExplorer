import { useState, useEffect } from "react";

const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²

/**
 * Custom hook to load and process kelp data from GeoJSON files
 * @returns {Object} { kelpData, droneData, acoData, parsedDroneData, parsedACOData, loading, error }
 */
export const useKelpData = () => {
  const [kelpData, setKelpData] = useState(null);
  const [droneData, setDroneData] = useState(null);
  const [acoData, setAcoData] = useState(null);
  const [parsedDroneData, setParsedDroneData] = useState([]);
  const [parsedACOData, setParsedACOData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        // Load all three datasets in parallel
        const [kelpResponse, droneResponse, acoResponse] = await Promise.all([
          fetch(
            `${import.meta.env.BASE_URL}Landsat_kelp_extent_HexagonsV5.geojson`
          ),
          fetch(
            `${
              import.meta.env.BASE_URL
            }Drone_200k_m2_Hexagons_kelpaggregated_V3.geojson`
          ),
          fetch(
            `${
              import.meta.env.BASE_URL
            }ACO_1km2_Hexagons_kelpaggregated_V3.geojson`
          ),
        ]);

        if (!kelpResponse.ok || !droneResponse.ok || !acoResponse.ok) {
          throw new Error("Failed to fetch one or more data files");
        }

        const [kelpJson, droneJson, acoJson] = await Promise.all([
          kelpResponse.json(),
          droneResponse.json(),
          acoResponse.json(),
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
        const droneDataByYearSite = [];
        droneJson.features.forEach((feature) => {
          const props = feature.properties;
          const siteName = props.siteName || props.siteName_1;

          if (siteName) {
            for (let year = 2015; year <= 2024; year++) {
              const macroKey = `nKelp_Sum_${year}_Macro`;
              const nereoKey = `nKelp_Sum_${year}_Nereo`;
              const mixedKey = `nKelp_Sum_${year}_Mixed`;

              if (props[macroKey] !== undefined && props[macroKey] > 0) {
                droneDataByYearSite.push({
                  year: year,
                  siteName: siteName,
                  species: "Macro",
                  avg_area: props[macroKey],
                });
              }

              if (props[nereoKey] !== undefined && props[nereoKey] > 0) {
                droneDataByYearSite.push({
                  year: year,
                  siteName: siteName,
                  species: "Nereo",
                  avg_area: props[nereoKey],
                });
              }

              if (props[mixedKey] !== undefined && props[mixedKey] > 0) {
                droneDataByYearSite.push({
                  year: year,
                  siteName: siteName,
                  species: "Mixed",
                  avg_area: props[mixedKey],
                });
              }
            }
          }
        });

        // Process ACO data - extract yearly kelp data for sidebar
        const acoDataByGrid = [];
        acoJson.features.forEach((feature) => {
          const props = feature.properties;
          const gridId = props.GRID_ID || "Unknown Grid";

          for (let year = 2020; year <= 2024; year++) {
            const macroKey = `nKelp_Sum_${year}_Macro`;
            const nereoKey = `nKelp_Sum_${year}_Nereo`;

            if (props[macroKey] !== undefined && props[macroKey] > 0) {
              acoDataByGrid.push({
                year: year,
                Regn_name: gridId,
                species: "Macro",
                avg_area: props[macroKey],
                low_data_flag: "",
              });
            }

            if (props[nereoKey] !== undefined && props[nereoKey] > 0) {
              acoDataByGrid.push({
                year: year,
                Regn_name: gridId,
                species: "Nereo",
                avg_area: props[nereoKey],
                low_data_flag: "",
              });
            }
          }
        });

        setKelpData(kelpJson);
        setDroneData(droneJson);
        setAcoData(acoJson);
        setParsedDroneData(droneDataByYearSite);
        setParsedACOData(acoDataByGrid);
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
    parsedDroneData,
    parsedACOData,
    loading,
    error,
  };
};
