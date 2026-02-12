import { useRef, useState, useEffect } from "react";
import {
  Box,
  Typography,
  IconButton,
  Paper,
  Divider,
  Button,
  useTheme,
  Chip,
  CircularProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";
import HexagonChart from "./charts/HexagonChart";
import DroneChart from "./charts/DroneChart";
import ACOChart from "./charts/ACOChart";
import SubareasChart from "./charts/SubareasChart";

import LandsatComparisonChart from "./charts/LandsatComparisonChart";
import ACOLandsatComparisonChart from "./charts/ACOLandsatComparisonChart";
import AOISummaryChart from "./charts/AOISummaryChart";
import AOIMiniMap from "./charts/AOIMiniMap";
import {
  getSpeciesColor,
  getSpeciesDisplayName,
  getPixelToM2,
} from "../utils/colorScale";

/**
 * Reusable section for AOI dashboard - shows one data source's chart + trend info
 */
const DATA_SOURCE_COLORS = {
  landsat: "#7c3aed",   // purple (viridis-ish)
  sentinel: "#2563eb",  // blue
  drone: "#059669",     // green
  aco: "#d97706",       // amber
};

const AOIDataSection = ({
  title,
  yearRange,
  data,
  dataType,
  selectedYear,
  onTrendInfoChange,
  trendInfo,
  aoiGeojson,
}) => {
  if (!data || data.hexCount === 0) {
    return (
      <Box sx={{ py: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          {aoiGeojson && (
            <AOIMiniMap
              aoiGeojson={aoiGeojson}
              geometries={[]}
              hexColor={DATA_SOURCE_COLORS[dataType] || "#6b7280"}
              width={120}
              height={80}
            />
          )}
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, fontSize: "0.8rem", color: "#374151" }}
            >
              {title} ({yearRange})
            </Typography>
            <Typography
              variant="body2"
              sx={{ color: "#9ca3af", fontSize: "0.75rem", fontStyle: "italic", mt: 0.5 }}
            >
              No {title.toLowerCase()} data in this area
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  const isSpecies = dataType === "drone" || dataType === "aco";

  // For simple trend display
  const simpleTrend = !isSpecies ? trendInfo : null;
  const speciesTrends = isSpecies ? trendInfo?.speciesTrends : null;

  return (
    <Box sx={{ py: 0.5 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-start",
          gap: 1.5,
          mb: 0.5,
        }}
      >
        {/* Mini-map */}
        {aoiGeojson && data.geometries && (
          <AOIMiniMap
            aoiGeojson={aoiGeojson}
            geometries={data.geometries}
            hexColor={DATA_SOURCE_COLORS[dataType] || "#6b7280"}
            width={180}
            height={120}
          />
        )}

        {/* Header + trend info */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, fontSize: "0.8rem", color: "#374151" }}
            >
              {title} ({yearRange})
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.65rem",
                color: "#6b7280",
                backgroundColor: "rgba(0,0,0,0.04)",
                px: 0.75,
                py: 0.25,
                borderRadius: 1,
              }}
            >
              {data.hexCount} hexagon{data.hexCount !== 1 ? "s" : ""}
            </Typography>
          </Box>

          {/* Simple trend info (Landsat/Sentinel) */}
          {simpleTrend && simpleTrend.isSignificant && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.25 }}>
              <Typography
                variant="caption"
                sx={{
                  fontSize: "0.65rem",
                  color: simpleTrend.slope > 0 ? "#3b82f6" : "#ef4444",
                  fontWeight: 600,
                }}
              >
                {simpleTrend.slope > 0 ? "+" : ""}
                {Math.round(simpleTrend.slope).toLocaleString()} m²/yr
              </Typography>
              <Typography
                variant="caption"
                sx={{ fontSize: "0.6rem", color: "#9ca3af" }}
              >
                R²={simpleTrend.rSquared.toFixed(2)}
              </Typography>
            </Box>
          )}

          {/* Species trend info (Drone/ACO) */}
          {speciesTrends && (
            <Box sx={{ display: "flex", gap: 2, mt: 0.25, flexWrap: "wrap" }}>
              {Object.entries(speciesTrends).map(
                ([species, trend]) =>
                  trend.isSignificant && (
                    <Box
                      key={species}
                      sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
                    >
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          backgroundColor: getSpeciesColor(species),
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          fontSize: "0.6rem",
                          color: trend.slope > 0 ? "#3b82f6" : "#ef4444",
                        }}
                      >
                        {species}: {trend.slope > 0 ? "+" : ""}
                        {Math.round(trend.slope).toLocaleString()} m²/yr
                      </Typography>
                    </Box>
                  )
              )}
            </Box>
          )}
        </Box>
      </Box>

      <AOISummaryChart
        data={data}
        selectedYear={selectedYear}
        onTrendInfoChange={onTrendInfoChange}
        dataType={dataType}
      />
    </Box>
  );
};

const BottomBar = ({
  showSidebar,
  sidebarType,
  selectedHexagon,
  selectedDronePolygon,
  selectedACOPolygon,
  selectedRegion,
  droneKelpData,
  acoKelpData,
  setShowSidebar,
  mapRef,
  selectedYear,
  overallMaxKelp,
  droneMaxKelp,
  acoMaxKelp,
  regionMaxKelp,
  sentinelMaxKelp,
  aoiAnalysis,
  aoiLoading,
  aoiGeojson,
}) => {
  const chartRef = useRef(null);
  const theme = useTheme();
  const [showLandsatComparison, setShowLandsatComparison] = useState(false);
  const [overlappingHexagon, setOverlappingHexagon] = useState(null);
  const [showACOLandsatComparison, setShowACOLandsatComparison] =
    useState(false);
  const [overlappingHexagonsForACO, setOverlappingHexagonsForACO] = useState(
    [],
  );
  const [hexagonTrendInfo, setHexagonTrendInfo] = useState(null);
  const [regionTrendInfo, setRegionTrendInfo] = useState(null);
  const [droneTrendInfo, setDroneTrendInfo] = useState(null);
  const [acoTrendInfo, setAcoTrendInfo] = useState(null);
  const [aoiLandsatTrendInfo, setAoiLandsatTrendInfo] = useState(null);
  const [aoiSentinelTrendInfo, setAoiSentinelTrendInfo] = useState(null);
  const [aoiDroneTrendInfo, setAoiDroneTrendInfo] = useState(null);
  const [aoiAcoTrendInfo, setAoiAcoTrendInfo] = useState(null);

  // Find the hexagon that overlaps with the selected drone hexagon
  useEffect(() => {
    if (selectedDronePolygon && mapRef?.current && sidebarType === "drone") {
      // Disabled for now - no comparison needed
      // findOverlappingHexagon();
    }
    setOverlappingHexagon(null);
    setShowLandsatComparison(false);
  }, [selectedDronePolygon, sidebarType, mapRef]);

  // Find hexagons that overlap with the selected ACO hexagon
  useEffect(() => {
    if (selectedACOPolygon && mapRef?.current && sidebarType === "aco") {
      // Disabled for now - no comparison needed
      // findOverlappingHexagonsForACO();
    }
    setOverlappingHexagonsForACO([]);
    setShowACOLandsatComparison(false);
  }, [selectedACOPolygon, sidebarType, mapRef]);

  const findOverlappingHexagon = () => {
    if (!mapRef?.current || !selectedDronePolygon) {
      return;
    }

    const map = mapRef.current;

    try {
      // Get center coordinates from the selected drone polygon
      // The Map.jsx should have passed the full feature properties
      let centerLng, centerLat;

      // Store original visibility states
      const origSatelliteVis = map.getLayoutProperty(
        "kelp-hexagons-fill",
        "visibility",
      );
      const origDroneVis = map.getLayoutProperty(
        "drone-hexagons-fill",
        "visibility",
      );

      // Make layers visible for querying
      map.setLayoutProperty("kelp-hexagons-fill", "visibility", "visible");
      map.setLayoutProperty("kelp-hexagons-outline", "visibility", "visible");
      map.setLayoutProperty("drone-hexagons-fill", "visibility", "visible");

      // Small delay to let layers render
      setTimeout(() => {
        // Query for the drone hexagon
        const canvas = map.getCanvas();
        const droneFeatures = map.queryRenderedFeatures(
          [
            [0, 0],
            [canvas.width, canvas.height],
          ],
          { layers: ["drone-hexagons-fill"] },
        );

        const droneFeature = droneFeatures.find((f) => {
          const siteName =
            selectedDronePolygon.properties?.siteName ||
            selectedDronePolygon.siteName;
          return (
            f.properties.siteName === siteName ||
            f.properties.GRID_ID === selectedDronePolygon.hexId
          );
        });

        if (droneFeature) {
          const coordinates = droneFeature.geometry.coordinates[0];
          let sumLng = 0,
            sumLat = 0;
          coordinates.forEach((coord) => {
            sumLng += coord[0];
            sumLat += coord[1];
          });
          centerLng = sumLng / coordinates.length;
          centerLat = sumLat / coordinates.length;

          // Query for satellite hexagon
          const point = map.project([centerLng, centerLat]);
          const buffer = 100;
          const bbox = [
            [point.x - buffer, point.y - buffer],
            [point.x + buffer, point.y + buffer],
          ];

          const satFeatures = map.queryRenderedFeatures(bbox, {
            layers: ["kelp-hexagons-fill"],
          });

          if (satFeatures.length > 0) {
            setOverlappingHexagon(satFeatures[0].properties);
          } else {
            setOverlappingHexagon(null);
          }
        } else {
          setOverlappingHexagon(null);
        }

        // Restore visibility
        map.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          origSatelliteVis || "none",
        );
        map.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          origSatelliteVis || "none",
        );
        map.setLayoutProperty(
          "drone-hexagons-fill",
          "visibility",
          origDroneVis || "visible",
        );
      }, 200);
    } catch (error) {
      console.error("Error:", error);
      setOverlappingHexagon(null);
    }
  };

  const findOverlappingHexagonsForACO = () => {
    if (!mapRef?.current || !selectedACOPolygon) {
      return;
    }

    const map = mapRef.current;

    try {
      // Temporarily show all layers
      const satelliteLayerVisibility = map.getLayoutProperty(
        "kelp-hexagons-fill",
        "visibility",
      );
      const acoLayerVisibility = map.getLayoutProperty(
        "aco-hexagons-fill",
        "visibility",
      );

      map.setLayoutProperty("kelp-hexagons-fill", "visibility", "visible");
      map.setLayoutProperty("aco-hexagons-fill", "visibility", "visible");

      // Query for the ACO hexagon
      const canvas = map.getCanvas();
      const acoFeatures = map.queryRenderedFeatures(
        [
          [0, 0],
          [canvas.width, canvas.height],
        ],
        { layers: ["aco-hexagons-fill"] },
      );

      const acoFeature = acoFeatures.find((f) => {
        if (selectedACOPolygon.hexId) {
          return (
            f.properties.GRID_ID === selectedACOPolygon.hexId ||
            f.properties.id === selectedACOPolygon.hexId
          );
        }
        return f.properties.Regn_name === selectedACOPolygon.regionName;
      });

      if (acoFeature) {
        const coordinates = acoFeature.geometry.coordinates[0];
        let sumLng = 0,
          sumLat = 0;
        coordinates.forEach((coord) => {
          sumLng += coord[0];
          sumLat += coord[1];
        });
        const centerLng = sumLng / coordinates.length;
        const centerLat = sumLat / coordinates.length;

        const point = map.project([centerLng, centerLat]);
        const buffer = 100;
        const bbox = [
          [point.x - buffer, point.y - buffer],
          [point.x + buffer, point.y + buffer],
        ];

        const hexagonFeatures = map.queryRenderedFeatures(bbox, {
          layers: ["kelp-hexagons-fill"],
        });

        const uniqueHexagons = new Map();
        hexagonFeatures.forEach((feature) => {
          const gridId = feature.properties.GRID_ID;
          if (gridId && !uniqueHexagons.has(gridId)) {
            uniqueHexagons.set(gridId, feature.properties);
          }
        });

        const overlappingHexagons = Array.from(uniqueHexagons.values());

        setOverlappingHexagonsForACO(overlappingHexagons);
      } else {
        setOverlappingHexagonsForACO([]);
      }

      // Restore original visibility
      map.setLayoutProperty(
        "kelp-hexagons-fill",
        "visibility",
        satelliteLayerVisibility || "visible",
      );
      map.setLayoutProperty(
        "aco-hexagons-fill",
        "visibility",
        acoLayerVisibility || "visible",
      );
    } catch (error) {
      console.error("Error finding overlapping hexagons for ACO:", error);
      setOverlappingHexagonsForACO([]);
    }
  };

  const handleCompareWithLandsat = () => {
    setShowLandsatComparison(true);
  };

  const handleCompareACOWithLandsat = () => {
    setShowACOLandsatComparison(true);
  };

  if (!showSidebar) return null;

  // Get years that have drone data for comparison
  const getDroneYears = () => {
    if (!droneKelpData || !selectedDronePolygon) return [];

    // Get the siteName from either properties or directly
    const siteName =
      selectedDronePolygon.properties?.siteName ||
      selectedDronePolygon.siteName;

    if (!siteName) {
      return [];
    }

    const siteData = droneKelpData.filter((d) => d.siteName === siteName);

    return [...new Set(siteData.map((d) => d.year))].sort();
  };

  // Get years that have ACO data for comparison
  const getACOYears = () => {
    if (!acoKelpData || !selectedACOPolygon) return [];

    const regionData = acoKelpData.filter(
      (d) => d.Regn_name === selectedACOPolygon.regionName,
    );

    return [...new Set(regionData.map((d) => d.year))].sort();
  };

  // Helper function to get current trend info based on sidebar type
  const getCurrentTrendInfo = () => {
    if (sidebarType === "hexagon" || sidebarType === "sentinel")
      return hexagonTrendInfo;
    if (sidebarType === "region") return regionTrendInfo;
    if (sidebarType === "drone") return droneTrendInfo;
    if (sidebarType === "aco") return acoTrendInfo;
    return null;
  };

  // Helper function to get all species for the selected site/region (across all years)
  const getAllSpecies = () => {
    if (sidebarType === "drone" && selectedDronePolygon && droneKelpData) {
      const siteName =
        selectedDronePolygon.properties?.siteName ||
        selectedDronePolygon.siteName;
      if (!siteName) return [];
      const siteData = droneKelpData.filter((d) => d.siteName === siteName);
      const speciesSet = new Set(siteData.map((d) => d.species));
      return Array.from(speciesSet);
    }

    if (sidebarType === "aco" && selectedACOPolygon && acoKelpData) {
      const regionData = acoKelpData.filter(
        (d) => d.Regn_name === selectedACOPolygon.regionName,
      );
      const speciesSet = new Set(regionData.map((d) => d.species));
      return Array.from(speciesSet);
    }

    return [];
  };

  // Helper function to get current year's value for selected hexagon
  const getCurrentYearValue = () => {
    if (!selectedYear) return null;

    if (
      (sidebarType === "hexagon" || sidebarType === "sentinel") &&
      selectedHexagon
    ) {
      const key = `nKelp_Sum_${selectedYear}`;
      const pixelValue = selectedHexagon[key];
      if (pixelValue === undefined) return null;
      const PIXEL_TO_M2 = getPixelToM2(
        sidebarType === "sentinel" ? "sentinel" : "satellite",
      );
      return { total: pixelValue * PIXEL_TO_M2 };
    }

    if (sidebarType === "region" && selectedRegion) {
      const key = `nKelp_Sum_${selectedYear}`;
      const pixelValue = selectedRegion[key];
      if (pixelValue === undefined) return null;
      const PIXEL_TO_M2 = getPixelToM2("satellite");
      return { total: pixelValue * PIXEL_TO_M2 };
    }

    if (sidebarType === "drone" && selectedDronePolygon && droneKelpData) {
      const siteName =
        selectedDronePolygon.properties?.siteName ||
        selectedDronePolygon.siteName;
      if (!siteName) return null;
      const yearData = droneKelpData.filter(
        (d) => d.siteName === siteName && d.year === selectedYear,
      );
      if (yearData.length === 0) return null;
      const speciesValues = {};
      yearData.forEach((d) => {
        speciesValues[d.species] = d.avg_area;
      });
      return { species: speciesValues };
    }

    if (sidebarType === "aco" && selectedACOPolygon && acoKelpData) {
      const yearData = acoKelpData.filter(
        (d) =>
          d.Regn_name === selectedACOPolygon.regionName &&
          d.year === selectedYear,
      );
      if (yearData.length === 0) return null;
      const speciesValues = {};
      yearData.forEach((d) => {
        speciesValues[d.species] = d.avg_area;
      });
      return { species: speciesValues };
    }

    return null;
  };

  return (
    <Box
      sx={{
        position: "fixed",
        bottom: showSidebar ? 68 : -500, // Position above TimeSlider (which is at bottom: 6)
        left: "50%",
        transform: "translateX(-50%)",
        width: "90%",
        maxWidth: 700,
        zIndex: 999, // Below TimeSlider (which is 1000)
        transition: "bottom 0.3s ease-in-out",
        pointerEvents: showSidebar ? "auto" : "none",
      }}
    >
      <Paper
        elevation={8}
        sx={{
          height: "fit-content",
          maxHeight: sidebarType === "aoi" ? "80vh" : "45vh",
          display: "flex",
          flexDirection: "column",
          borderRadius: 2,
          overflow: "hidden",
          background: "linear-gradient(to bottom, #ffffff, #fafafa)",
        }}
      >
        {/* Compact Header */}
        <Box
          sx={{
            padding: "8px 16px",
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(0, 0, 0, 0.12)",
          }}
        >
          <Typography
            variant="h6"
            component="h2"
            sx={{ fontWeight: 600, fontSize: "1rem" }}
          >
            {sidebarType === "hexagon"
              ? "Landsat satellite data"
              : sidebarType === "sentinel"
                ? "Sentinel-2 satellite data"
                : sidebarType === "aco"
                  ? "Airplane Survey Data"
                  : sidebarType === "region"
                    ? "Landsat satellite data"
                    : sidebarType === "aoi"
                      ? "Area of Interest"
                      : "Drone Survey Data"}
          </Typography>
          <IconButton
            onClick={() => setShowSidebar(false)}
            sx={{
              color: "black",
              "&:hover": {
                backgroundColor: "rgba(0, 0, 0, 0.04)",
              },
            }}
            size="small"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Chart and Stats Content */}
        <Box
          sx={{
            padding: 1.5,
            overflowY: sidebarType === "aoi" ? "auto" : "visible",
            maxHeight: sidebarType === "aoi" ? "calc(80vh - 50px)" : "none",
          }}
        >
          {/* Compare with Landsat button - only show for drone data */}
          {/* COMPARISON DISABLED FOR NOW
          {sidebarType === "drone" &&
            overlappingHexagon &&
            !showLandsatComparison && (
              <Button
                variant="contained"
                onClick={handleCompareWithLandsat}
                sx={{
                  mb: 2,
                }}
                fullWidth
              >
                Compare with Landsat Data
              </Button>
            )}
          */}

          {/* Compare with Landsat button - for ACO data */}
          {/* COMPARISON DISABLED FOR NOW
          {sidebarType === "aco" &&
            overlappingHexagonsForACO.length > 0 &&
            !showACOLandsatComparison && (
              <Button
                variant="contained"
                onClick={handleCompareACOWithLandsat}
                sx={{
                  mb: 2,
                  textAlign: "center",
                  display: "flex",
                  flexDirection: "column",
                  gap: 0.25,
                }}
                fullWidth
              >
                <span>Compare with Landsat Data</span>
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontStyle: "italic",
                    opacity: 0.9,
                  }}
                >
                  ({overlappingHexagonsForACO.length} hexagons)
                </span>
              </Button>
            )}
          */}

          {!showLandsatComparison &&
            !showACOLandsatComparison &&
            (sidebarType === "hexagon" ||
              sidebarType === "sentinel" ||
              sidebarType === "region") && (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  mb: 1,
                  gap: 2,
                }}
              >
                {/* Current year value display */}
                <Box sx={{ display: "flex", flexDirection: "column" }}>
                  <Typography
                    variant="caption"
                    sx={{
                      color: "#374151",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                    }}
                  >
                    {selectedYear}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      color: getCurrentYearValue() ? "#374151" : "#9ca3af",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      fontStyle: getCurrentYearValue() ? "normal" : "italic",
                    }}
                  >
                    {getCurrentYearValue()
                      ? `${Math.round(getCurrentYearValue().total).toLocaleString()} m²`
                      : "Insufficient data"}
                  </Typography>
                </Box>

                {getCurrentTrendInfo() && (
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 2,
                    }}
                  >
                    {getCurrentTrendInfo().isSignificant ? (
                      <>
                        {/* Dashed line legend with slope value */}
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 0.5,
                          }}
                        >
                          <Box
                            sx={{
                              width: 24,
                              height: 0,
                              borderTop: "2px dashed #ef4444",
                            }}
                          />
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#6b7280",
                              fontSize: "0.7rem",
                            }}
                          >
                            slope
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#374151",
                              fontWeight: 600,
                              fontSize: "0.75rem",
                              ml: 0.5,
                            }}
                          >
                            {getCurrentTrendInfo().slope > 0 ? "+" : ""}
                            {getCurrentTrendInfo().slope.toFixed(1)} m²/yr
                          </Typography>
                        </Box>

                        <Divider orientation="vertical" flexItem />

                        {/* Statistics */}
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1,
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#374151",
                              fontSize: "0.75rem",
                            }}
                          >
                            R² = {getCurrentTrendInfo().rSquared.toFixed(3)}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#374151",
                              fontSize: "0.75rem",
                            }}
                          >
                            p{" "}
                            {getCurrentTrendInfo().pValue < 0.001
                              ? "< 0.001"
                              : getCurrentTrendInfo().pValue < 0.01
                                ? "< 0.01"
                                : "< 0.05"}
                          </Typography>
                        </Box>

                        <Divider orientation="vertical" flexItem />

                        {/* Trend chip */}
                        <Chip
                          icon={
                            getCurrentTrendInfo().trend === "Increasing" ? (
                              <TrendingUpIcon fontSize="small" />
                            ) : getCurrentTrendInfo().trend === "Decreasing" ? (
                              <TrendingDownIcon fontSize="small" />
                            ) : (
                              <TrendingFlatIcon fontSize="small" />
                            )
                          }
                          label={getCurrentTrendInfo().trend}
                          size="small"
                          sx={{
                            bgcolor:
                              getCurrentTrendInfo().trend === "Increasing"
                                ? "#6b7280"
                                : "#6b7280",
                            color: "white",
                            "& .MuiChip-icon": { color: "white" },
                          }}
                        />
                      </>
                    ) : (
                      <Typography
                        variant="caption"
                        sx={{
                          color: "#6b7280",
                          fontSize: "0.75rem",
                          fontStyle: "italic",
                        }}
                      >
                        No significant trend
                      </Typography>
                    )}
                  </Box>
                )}
              </Box>
            )}

          <Box ref={chartRef} sx={{ mb: 0 }}>
            {sidebarType === "hexagon" && selectedHexagon && (
              <Box sx={{ position: "relative" }}>
                <HexagonChart
                  selectedHexagon={selectedHexagon}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setHexagonTrendInfo}
                  layerMaxKelp={overallMaxKelp}
                />
                {/* Insufficient data legend - below chart */}
                {hexagonTrendInfo?.hasMissingData && (
                  <Box
                    sx={{
                      position: "absolute",
                      bottom: -10,
                      left: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 0.5,
                    }}
                  >
                    <Box
                      sx={{
                        width: 12,
                        height: 12,
                        border: "1px solid black",
                        bgcolor: "white",
                        opacity: 0.1,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{
                        color: "#6b7280",
                        fontSize: "0.7rem",
                      }}
                    >
                      Insufficient data
                    </Typography>
                  </Box>
                )}
              </Box>
            )}
            {sidebarType === "sentinel" && selectedHexagon && (
              <Box sx={{ position: "relative" }}>
                <HexagonChart
                  selectedHexagon={selectedHexagon}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setHexagonTrendInfo}
                  dataType="sentinel"
                  layerMaxKelp={sentinelMaxKelp}
                />
                {/* Insufficient data legend - below chart */}
                {hexagonTrendInfo?.hasMissingData && (
                  <Box
                    sx={{
                      position: "absolute",
                      bottom: -10,
                      left: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 0.5,
                    }}
                  >
                    <Box
                      sx={{
                        width: 12,
                        height: 12,
                        border: "1px solid black",
                        bgcolor: "white",
                        opacity: 0.1,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{
                        color: "#6b7280",
                        fontSize: "0.7rem",
                      }}
                    >
                      Insufficient data
                    </Typography>
                  </Box>
                )}
              </Box>
            )}
            {sidebarType === "region" && selectedRegion && (
              <Box sx={{ position: "relative" }}>
                <SubareasChart
                  selectedRegion={selectedRegion}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setRegionTrendInfo}
                  layerMaxKelp={regionMaxKelp}
                />
                {/* Insufficient data legend - below chart */}
                {regionTrendInfo?.hasMissingData && (
                  <Box
                    sx={{
                      position: "absolute",
                      bottom: -10,
                      left: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 0.5,
                    }}
                  >
                    <Box
                      sx={{
                        width: 12,
                        height: 12,
                        border: "1px solid black",
                        bgcolor: "white",
                        opacity: 0.1,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{
                        color: "#6b7280",
                        fontSize: "0.7rem",
                      }}
                    >
                      Insufficient data
                    </Typography>
                  </Box>
                )}
              </Box>
            )}
            {sidebarType === "drone" &&
              selectedDronePolygon &&
              droneKelpData && (
                <>
                  {/* Current year value and trend info - stacked layout */}
                  {!showLandsatComparison && (
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 0.5,
                        mb: 1,
                      }}
                    >
                      {/* Top row: Year and trend stats */}
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{
                            color: "#374151",
                            fontSize: "0.7rem",
                            fontWeight: 600,
                          }}
                        >
                          {selectedYear}
                        </Typography>

                        {/* Trend info - right aligned */}
                        {droneTrendInfo && (
                          <Box
                            sx={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "flex-end",
                            }}
                          >
                            {droneTrendInfo.hasAnySignificantTrend ? (
                              droneTrendInfo.significantTrends.map(
                                (speciesTrend) => (
                                  <Box
                                    key={speciesTrend.species}
                                    sx={{
                                      display: "flex",
                                      justifyContent: "flex-end",
                                      alignItems: "center",
                                      mb: 0.5,
                                      gap: 2,
                                    }}
                                  >
                                    {/* Species label */}
                                    <Typography
                                      variant="caption"
                                      sx={{
                                        color: getSpeciesColor(
                                          speciesTrend.species,
                                        ),
                                        fontSize: "0.75rem",
                                        fontWeight: 600,
                                        fontStyle:
                                          speciesTrend.species !== "Mixed"
                                            ? "italic"
                                            : "normal",
                                      }}
                                    >
                                      {getSpeciesDisplayName(
                                        speciesTrend.species,
                                        true,
                                      )}
                                      :
                                    </Typography>

                                    {/* Dashed line legend with slope value */}
                                    <Box
                                      sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 0.5,
                                      }}
                                    >
                                      <Box
                                        sx={{
                                          width: 24,
                                          height: 0,
                                          borderTop: `2px dashed ${getSpeciesColor(speciesTrend.species)}`,
                                        }}
                                      />
                                      <Typography
                                        variant="caption"
                                        sx={{
                                          color: "#6b7280",
                                          fontSize: "0.7rem",
                                        }}
                                      >
                                        slope
                                      </Typography>
                                      <Typography
                                        variant="caption"
                                        sx={{
                                          color: "#374151",
                                          fontWeight: 600,
                                          fontSize: "0.75rem",
                                          ml: 0.5,
                                        }}
                                      >
                                        {speciesTrend.slope > 0 ? "+" : ""}
                                        {speciesTrend.slope.toFixed(1)} m²/yr
                                      </Typography>
                                    </Box>

                                    <Divider orientation="vertical" flexItem />

                                    {/* Statistics */}
                                    <Box
                                      sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 1,
                                      }}
                                    >
                                      <Typography
                                        variant="caption"
                                        sx={{
                                          color: "#374151",
                                          fontSize: "0.75rem",
                                        }}
                                      >
                                        R² = {speciesTrend.rSquared.toFixed(3)}
                                      </Typography>
                                      <Typography
                                        variant="caption"
                                        sx={{
                                          color: "#374151",
                                          fontSize: "0.75rem",
                                        }}
                                      >
                                        p{" "}
                                        {speciesTrend.pValue < 0.001
                                          ? "< 0.001"
                                          : speciesTrend.pValue < 0.01
                                            ? "< 0.01"
                                            : "< 0.05"}
                                      </Typography>
                                    </Box>

                                    <Divider orientation="vertical" flexItem />

                                    {/* Trend chip */}
                                    <Chip
                                      icon={
                                        speciesTrend.trend === "Increasing" ? (
                                          <TrendingUpIcon fontSize="small" />
                                        ) : speciesTrend.trend ===
                                          "Decreasing" ? (
                                          <TrendingDownIcon fontSize="small" />
                                        ) : (
                                          <TrendingFlatIcon fontSize="small" />
                                        )
                                      }
                                      label={speciesTrend.trend}
                                      size="small"
                                      sx={{
                                        bgcolor:
                                          speciesTrend.trend === "Increasing"
                                            ? "#6b7280"
                                            : "#6b7280",
                                        color: "white",
                                        "& .MuiChip-icon": { color: "white" },
                                      }}
                                    />
                                  </Box>
                                ),
                              )
                            ) : (
                              <Box
                                sx={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                }}
                              >
                                <Typography
                                  variant="caption"
                                  sx={{
                                    color: "#6b7280",
                                    fontSize: "0.75rem",
                                    fontStyle: "italic",
                                  }}
                                >
                                  No significant trend
                                </Typography>
                              </Box>
                            )}
                          </Box>
                        )}
                      </Box>

                      {/* Bottom row: Species legend with values */}
                      <Box>
                        {(() => {
                          const currentYearValue = getCurrentYearValue();
                          const allSpecies = getAllSpecies();

                          // If we have multiple species, show legend format
                          if (allSpecies.length > 1) {
                            return (
                              <Box
                                sx={{
                                  display: "flex",
                                  alignItems: "flex-start",
                                  gap: 2,
                                }}
                              >
                                {allSpecies.map((species) => {
                                  const value = currentYearValue?.species?.[species];
                                  return (
                                    <Box
                                      key={species}
                                      sx={{
                                        display: "flex",
                                        flexDirection: "column",
                                        alignItems: "center",
                                        gap: 0.25,
                                      }}
                                    >
                                      <Box
                                        sx={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: 0.5,
                                        }}
                                      >
                                        <Box
                                          sx={{
                                            width: 12,
                                            height: 9,
                                            bgcolor: getSpeciesColor(species),
                                            borderRadius: 0.5,
                                          }}
                                        />
                                        <Typography
                                          variant="caption"
                                          sx={{
                                            fontSize: "0.7rem",
                                            color: "#374151",
                                            fontStyle:
                                              species !== "Mixed"
                                                ? "italic"
                                                : "normal",
                                          }}
                                        >
                                          {getSpeciesDisplayName(species)}
                                        </Typography>
                                      </Box>
                                      <Typography
                                        variant="caption"
                                        sx={{
                                          fontSize: "0.7rem",
                                          color: value !== undefined ? "#6b7280" : "#9ca3af",
                                          fontWeight: 600,
                                          fontStyle: value !== undefined ? "normal" : "italic",
                                        }}
                                      >
                                        {value !== undefined
                                          ? `${Math.round(value).toLocaleString()} m²`
                                          : "No data"}
                                      </Typography>
                                    </Box>
                                  );
                                })}
                              </Box>
                            );
                          } else if (currentYearValue?.species) {
                            // Single species with data - show simple value
                            return Object.entries(currentYearValue.species).map(
                              ([species, value]) => (
                                <Typography
                                  key={species}
                                  variant="caption"
                                  sx={{
                                    color: getSpeciesColor(species),
                                    fontSize: "0.75rem",
                                    fontWeight: 600,
                                    fontStyle:
                                      species !== "Mixed"
                                        ? "italic"
                                        : "normal",
                                    lineHeight: 1.3,
                                  }}
                                >
                                  {getSpeciesDisplayName(species, true)}:{" "}
                                  {Math.round(value).toLocaleString()} m²
                                </Typography>
                              ),
                            );
                          } else {
                            // No data for current year
                            return (
                              <Typography
                                variant="caption"
                                sx={{
                                  color: "#9ca3af",
                                  fontSize: "0.75rem",
                                  fontWeight: 600,
                                  fontStyle: "italic",
                                  lineHeight: 1.3,
                                }}
                              >
                                Insufficient data
                              </Typography>
                            );
                          }
                        })()}
                      </Box>
                    </Box>
                  )}

                  <Box sx={{ position: "relative" }}>
                    <DroneChart
                      selectedDronePolygon={selectedDronePolygon}
                      droneKelpData={droneKelpData}
                      showComparison={showLandsatComparison}
                      hideTitle={true}
                      selectedYear={selectedYear}
                      layerMaxKelp={droneMaxKelp}
                      onTrendInfoChange={setDroneTrendInfo}
                      hasSignificantTrend={droneTrendInfo?.hasAnySignificantTrend}
                    />
                    {/* Insufficient data legend - below chart */}
                    {!showLandsatComparison &&
                      droneTrendInfo?.hasMissingData && (
                        <Box
                          sx={{
                            position: "absolute",
                            bottom: -10,
                            left: 6,
                            display: "flex",
                            alignItems: "center",
                            gap: 0.5,
                          }}
                        >
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              border: "1px solid black",
                              bgcolor: "white",
                              opacity: 0.1,
                            }}
                          />
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#6b7280",
                              fontSize: "0.7rem",
                            }}
                          >
                            Insufficient data
                          </Typography>
                        </Box>
                      )}
                  </Box>
                </>
              )}
            {sidebarType === "aco" && selectedACOPolygon && acoKelpData && (
              <>
                {/* Current year value and trend info - stacked layout */}
                {!showACOLandsatComparison && (
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 0.5,
                      mb: 1,
                    }}
                  >
                    {/* Top row: Year and trend stats */}
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          color: "#374151",
                          fontSize: "0.7rem",
                          fontWeight: 600,
                        }}
                      >
                        {selectedYear}
                      </Typography>

                      {/* Trend info - right aligned */}
                      {acoTrendInfo && (
                        <Box
                          sx={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "flex-end",
                          }}
                        >
                          {acoTrendInfo.hasAnySignificantTrend ? (
                            acoTrendInfo.significantTrends.map((speciesTrend) => (
                              <Box
                                key={speciesTrend.species}
                                sx={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                  alignItems: "center",
                                  mb: 0.5,
                                  gap: 2,
                                }}
                              >
                                {/* Species label */}
                                <Typography
                                  variant="caption"
                                  sx={{
                                    color: getSpeciesColor(speciesTrend.species),
                                    fontSize: "0.75rem",
                                    fontWeight: 600,
                                    fontStyle:
                                      speciesTrend.species !== "Mixed"
                                        ? "italic"
                                        : "normal",
                                  }}
                                >
                                  {getSpeciesDisplayName(
                                    speciesTrend.species,
                                    true,
                                  )}
                                  :
                                </Typography>

                                {/* Dashed line legend with slope value */}
                                <Box
                                  sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 0.5,
                                  }}
                                >
                                  <Box
                                    sx={{
                                      width: 24,
                                      height: 0,
                                      borderTop: `2px dashed ${getSpeciesColor(speciesTrend.species)}`,
                                    }}
                                  />
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      color: "#6b7280",
                                      fontSize: "0.7rem",
                                    }}
                                  >
                                    slope
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      color: "#374151",
                                      fontWeight: 600,
                                      fontSize: "0.75rem",
                                      ml: 0.5,
                                    }}
                                  >
                                    {speciesTrend.slope > 0 ? "+" : ""}
                                    {speciesTrend.slope.toFixed(1)} m²/yr
                                  </Typography>
                                </Box>

                                <Divider orientation="vertical" flexItem />

                                {/* Statistics */}
                                <Box
                                  sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1,
                                  }}
                                >
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      color: "#374151",
                                      fontSize: "0.75rem",
                                    }}
                                  >
                                    R² = {speciesTrend.rSquared.toFixed(3)}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      color: "#374151",
                                      fontSize: "0.75rem",
                                    }}
                                  >
                                    p{" "}
                                    {speciesTrend.pValue < 0.001
                                      ? "< 0.001"
                                      : speciesTrend.pValue < 0.01
                                        ? "< 0.01"
                                        : "< 0.05"}
                                  </Typography>
                                </Box>

                                <Divider orientation="vertical" flexItem />

                                {/* Trend chip */}
                                <Chip
                                  icon={
                                    speciesTrend.trend === "Increasing" ? (
                                      <TrendingUpIcon fontSize="small" />
                                    ) : speciesTrend.trend === "Decreasing" ? (
                                      <TrendingDownIcon fontSize="small" />
                                    ) : (
                                      <TrendingFlatIcon fontSize="small" />
                                    )
                                  }
                                  label={speciesTrend.trend}
                                  size="small"
                                  sx={{
                                    bgcolor:
                                      speciesTrend.trend === "Increasing"
                                        ? "#6b7280"
                                        : "#6b7280",
                                    color: "white",
                                    "& .MuiChip-icon": { color: "white" },
                                  }}
                                />
                              </Box>
                            ))
                          ) : (
                            <Box
                              sx={{
                                display: "flex",
                                justifyContent: "flex-end",
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  color: "#6b7280",
                                  fontSize: "0.75rem",
                                  fontStyle: "italic",
                                }}
                              >
                                No significant trend
                              </Typography>
                            </Box>
                          )}
                        </Box>
                      )}
                    </Box>

                    {/* Bottom row: Species legend with values */}
                    <Box>
                      {(() => {
                        const currentYearValue = getCurrentYearValue();
                        const allSpecies = getAllSpecies();

                        // If we have multiple species, show legend format
                        if (allSpecies.length > 1) {
                          return (
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "flex-start",
                                gap: 2,
                              }}
                            >
                              {allSpecies.map((species) => {
                                const value = currentYearValue?.species?.[species];
                                return (
                                  <Box
                                    key={species}
                                    sx={{
                                      display: "flex",
                                      flexDirection: "column",
                                      alignItems: "center",
                                      gap: 0.25,
                                    }}
                                  >
                                    <Box
                                      sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 0.5,
                                      }}
                                    >
                                      <Box
                                        sx={{
                                          width: 12,
                                          height: 9,
                                          bgcolor: getSpeciesColor(species),
                                          borderRadius: 0.5,
                                        }}
                                      />
                                      <Typography
                                        variant="caption"
                                        sx={{
                                          fontSize: "0.7rem",
                                          color: "#374151",
                                          fontStyle:
                                            species !== "Mixed"
                                              ? "italic"
                                              : "normal",
                                        }}
                                      >
                                        {getSpeciesDisplayName(species)}
                                      </Typography>
                                    </Box>
                                    <Typography
                                      variant="caption"
                                      sx={{
                                        fontSize: "0.7rem",
                                        color: value !== undefined ? "#6b7280" : "#9ca3af",
                                        fontWeight: 600,
                                        fontStyle: value !== undefined ? "normal" : "italic",
                                      }}
                                    >
                                      {value !== undefined
                                        ? `${Math.round(value).toLocaleString()} m²`
                                        : "No data"}
                                    </Typography>
                                  </Box>
                                );
                              })}
                            </Box>
                          );
                        } else if (currentYearValue?.species) {
                          // Single species with data - show simple value
                          return Object.entries(currentYearValue.species).map(
                            ([species, value]) => (
                              <Typography
                                key={species}
                                variant="caption"
                                sx={{
                                  color: getSpeciesColor(species),
                                  fontSize: "0.75rem",
                                  fontWeight: 600,
                                  fontStyle:
                                    species !== "Mixed"
                                      ? "italic"
                                      : "normal",
                                  lineHeight: 1.3,
                                }}
                              >
                                {getSpeciesDisplayName(species, true)}:{" "}
                                {Math.round(value).toLocaleString()} m²
                              </Typography>
                            ),
                          );
                        } else {
                          // No data for current year
                          return (
                            <Typography
                              variant="caption"
                              sx={{
                                color: "#9ca3af",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                fontStyle: "italic",
                                lineHeight: 1.3,
                              }}
                            >
                              Insufficient data
                            </Typography>
                          );
                        }
                      })()}
                    </Box>
                  </Box>
                )}

                <Box sx={{ position: "relative" }}>
                  <ACOChart
                    selectedACOPolygon={selectedACOPolygon}
                    acoKelpData={acoKelpData}
                    showComparison={showACOLandsatComparison}
                    hideTitle={true}
                    selectedYear={selectedYear}
                    layerMaxKelp={acoMaxKelp}
                    onTrendInfoChange={setAcoTrendInfo}
                    hasSignificantTrend={acoTrendInfo?.hasAnySignificantTrend}
                  />
                  {/* Insufficient data legend - below chart */}
                  {!showACOLandsatComparison &&
                    acoTrendInfo?.hasMissingData && (
                      <Box
                        sx={{
                          position: "absolute",
                          bottom: -8,
                          left: 6,
                          display: "flex",
                          alignItems: "center",
                          gap: 0.5,
                        }}
                      >
                        <Box
                          sx={{
                            width: 12,
                            height: 12,
                            border: "1px solid black",
                            bgcolor: "white",
                            opacity: 0.1,
                          }}
                        />
                        <Typography
                          variant="caption"
                          sx={{
                            color: "#6b7280",
                            fontSize: "0.7rem",
                          }}
                        >
                          Insufficient data
                        </Typography>
                      </Box>
                    )}
                </Box>
              </>
            )}
          </Box>

          {/* AOI Dashboard */}
            {sidebarType === "aoi" && (
              <Box>
                {aoiLoading ? (
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      py: 4,
                    }}
                  >
                    <CircularProgress size={32} />
                    <Typography
                      variant="body2"
                      sx={{ ml: 2, color: "text.secondary" }}
                    >
                      Analyzing hexagons...
                    </Typography>
                  </Box>
                ) : aoiAnalysis ? (
                  <>
                    {/* Landsat Section */}
                    <AOIDataSection
                      title="Landsat Satellite"
                      yearRange="1985–2023"
                      data={aoiAnalysis.landsat}
                      dataType="landsat"
                      selectedYear={selectedYear}
                      onTrendInfoChange={setAoiLandsatTrendInfo}
                      trendInfo={aoiLandsatTrendInfo}
                      aoiGeojson={aoiGeojson}
                    />

                    <Divider sx={{ my: 1.5 }} />

                    {/* Sentinel Section */}
                    <AOIDataSection
                      title="Sentinel-2 Satellite"
                      yearRange="2020–2024"
                      data={aoiAnalysis.sentinel}
                      dataType="sentinel"
                      selectedYear={selectedYear}
                      onTrendInfoChange={setAoiSentinelTrendInfo}
                      trendInfo={aoiSentinelTrendInfo}
                      aoiGeojson={aoiGeojson}
                    />

                    <Divider sx={{ my: 1.5 }} />

                    {/* Drone Section */}
                    <AOIDataSection
                      title="Drone Survey"
                      yearRange="2015–2025"
                      data={aoiAnalysis.drone}
                      dataType="drone"
                      selectedYear={selectedYear}
                      onTrendInfoChange={setAoiDroneTrendInfo}
                      trendInfo={aoiDroneTrendInfo}
                      aoiGeojson={aoiGeojson}
                    />

                    <Divider sx={{ my: 1.5 }} />

                    {/* ACO Section */}
                    <AOIDataSection
                      title="Aircraft Survey"
                      yearRange="2020–2024"
                      data={aoiAnalysis.aco}
                      dataType="aco"
                      selectedYear={selectedYear}
                      onTrendInfoChange={setAoiAcoTrendInfo}
                      trendInfo={aoiAcoTrendInfo}
                      aoiGeojson={aoiGeojson}
                    />
                  </>
                ) : (
                  <Typography
                    variant="body2"
                    sx={{ color: "text.secondary", textAlign: "center", py: 3 }}
                  >
                    Upload a GeoJSON polygon to analyze kelp data in the area.
                  </Typography>
                )}
              </Box>
            )}

          {/* Landsat Comparison Section for Drone */}
          {showLandsatComparison && overlappingHexagon && (
            <Box sx={{ mt: -2 }}>
              <Box
                sx={{
                  mb: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Typography
                  variant="subtitle2"
                  sx={{
                    color: "text.primary",
                    fontWeight: 500,
                  }}
                >
                  vs. Landsat Satellite Data
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => setShowLandsatComparison(false)}
                  sx={{ color: "text.secondary" }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>

              <LandsatComparisonChart
                hexagonData={overlappingHexagon}
                droneYears={getDroneYears()}
                showInfoPanel={true}
              />
            </Box>
          )}

          {/* Landsat Comparison Section for ACO */}
          {showACOLandsatComparison && overlappingHexagonsForACO.length > 0 && (
            <Box sx={{ mt: -2 }}>
              <Box
                sx={{
                  mb: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Typography
                  variant="subtitle2"
                  sx={{
                    color: "text.primary",
                    fontWeight: 500,
                  }}
                >
                  vs. Landsat Satellite Data
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => setShowACOLandsatComparison(false)}
                  sx={{ color: "text.secondary" }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>

              <ACOLandsatComparisonChart
                overlappingHexagons={overlappingHexagonsForACO}
                acoYears={getACOYears()}
                showInfoPanel={true}
              />
            </Box>
          )}
        </Box>
      </Paper>
    </Box>
  );
};

export default BottomBar;
