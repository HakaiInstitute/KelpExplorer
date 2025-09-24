import { useRef, useState, useEffect } from "react";
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Paper,
  Divider,
  Button,
  useTheme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import HexagonChart from "./charts/HexagonChart";
import DroneChart from "./charts/DroneChart";
import ACOChart from "./charts/ACOChart";
import HexagonStats from "./stats/HexagonStats";
import DroneStats from "./stats/DroneStats";
import ACOStats from "./stats/ACOStats";
import LandsatComparisonChart from "./charts/LandsatComparisonChart";
import ACOLandsatComparisonChart from "./charts/ACOLandsatComparisonChart";

const Sidebar = ({
  showSidebar,
  sidebarType,
  selectedHexagon,
  selectedDronePolygon,
  selectedACOPolygon,
  droneKelpData,
  acoKelpData,
  setShowSidebar,
  mapRef,
  selectedYear,
}) => {
  const chartRef = useRef(null);
  const theme = useTheme();
  const [showLandsatComparison, setShowLandsatComparison] = useState(false);
  const [overlappingHexagon, setOverlappingHexagon] = useState(null);
  const [showACOLandsatComparison, setShowACOLandsatComparison] =
    useState(false);
  const [overlappingHexagonsForACO, setOverlappingHexagonsForACO] = useState(
    []
  );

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
      console.log("Map ref or drone hexagon not available");
      return;
    }

    const map = mapRef.current;
    console.log("Finding overlap for drone hex:", selectedDronePolygon);

    try {
      // Get center coordinates from the selected drone polygon
      // The Map.jsx should have passed the full feature properties
      let centerLng, centerLat;

      // Store original visibility states
      const origSatelliteVis = map.getLayoutProperty(
        "kelp-hexagons-fill",
        "visibility"
      );
      const origDroneVis = map.getLayoutProperty(
        "drone-hexagons-fill",
        "visibility"
      );

      console.log(
        "Original visibility - satellite:",
        origSatelliteVis,
        "drone:",
        origDroneVis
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
          { layers: ["drone-hexagons-fill"] }
        );

        console.log("Found drone features:", droneFeatures.length);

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
          console.log("Found matching drone feature");
          const coordinates = droneFeature.geometry.coordinates[0];
          let sumLng = 0,
            sumLat = 0;
          coordinates.forEach((coord) => {
            sumLng += coord[0];
            sumLat += coord[1];
          });
          centerLng = sumLng / coordinates.length;
          centerLat = sumLat / coordinates.length;

          console.log("Drone center:", centerLng, centerLat);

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

          console.log("Found satellite features:", satFeatures.length);

          if (satFeatures.length > 0) {
            console.log(
              "Overlap found! Satellite hex:",
              satFeatures[0].properties.GRID_ID
            );
            setOverlappingHexagon(satFeatures[0].properties);
          } else {
            console.log("No satellite overlap found");
            setOverlappingHexagon(null);
          }
        } else {
          console.log("Could not find matching drone feature");
          setOverlappingHexagon(null);
        }

        // Restore visibility
        map.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          origSatelliteVis || "none"
        );
        map.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          origSatelliteVis || "none"
        );
        map.setLayoutProperty(
          "drone-hexagons-fill",
          "visibility",
          origDroneVis || "visible"
        );
      }, 200);
    } catch (error) {
      console.error("Error:", error);
      setOverlappingHexagon(null);
    }
  };

  const findOverlappingHexagonsForACO = () => {
    if (!mapRef?.current || !selectedACOPolygon) {
      console.log("Map ref or ACO hexagon not available");
      return;
    }

    const map = mapRef.current;

    try {
      // Temporarily show all layers
      const satelliteLayerVisibility = map.getLayoutProperty(
        "kelp-hexagons-fill",
        "visibility"
      );
      const acoLayerVisibility = map.getLayoutProperty(
        "aco-hexagons-fill",
        "visibility"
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
        { layers: ["aco-hexagons-fill"] }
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
        console.log(
          `Found ${overlappingHexagons.length} overlapping satellite hexagons for ACO`
        );
        setOverlappingHexagonsForACO(overlappingHexagons);
      } else {
        console.log("Could not find matching ACO hexagon");
        setOverlappingHexagonsForACO([]);
      }

      // Restore original visibility
      map.setLayoutProperty(
        "kelp-hexagons-fill",
        "visibility",
        satelliteLayerVisibility || "visible"
      );
      map.setLayoutProperty(
        "aco-hexagons-fill",
        "visibility",
        acoLayerVisibility || "visible"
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
      console.log("No siteName found in selected drone hexagon");
      return [];
    }

    const siteData = droneKelpData.filter((d) => d.siteName === siteName);

    return [...new Set(siteData.map((d) => d.year))].sort();
  };

  // Get years that have ACO data for comparison
  const getACOYears = () => {
    if (!acoKelpData || !selectedACOPolygon) return [];

    const regionData = acoKelpData.filter(
      (d) => d.Regn_name === selectedACOPolygon.regionName
    );

    return [...new Set(regionData.map((d) => d.year))].sort();
  };

  return (
    <Drawer
      anchor="left"
      open={showSidebar}
      onClose={() => setShowSidebar(false)}
      variant="persistent"
      sx={{
        "& .MuiDrawer-paper": {
          width: 420,
          boxSizing: "border-box",
          background: "transparent",
          border: "none",
          boxShadow: "none",
          padding: 2,
          marginTop: "70px", // Push sidebar below header
          height: "calc(100vh - 70px)", // Adjust height to account for header
          pointerEvents: "none", // Allow mouse events to pass through to map
        },
      }}
    >
      <Paper
        elevation={8}
        sx={{
          height: "fit-content",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          borderRadius: 3,
          overflow: "hidden",
          background: "linear-gradient(to bottom, #ffffff, #fafafa)",
          pointerEvents: "auto", // Re-enable mouse events on the actual content
        }}
      >
        {/* Header */}
        <Box
          sx={{
            padding: 3,
            background: "linear-gradient(135deg, #667eea 0%, #22c55e 100%)",
            color: "white",
            position: "relative",
          }}
        >
          <IconButton
            onClick={() => setShowSidebar(false)}
            sx={{
              position: "absolute",
              top: 12,
              right: 12,
              color: "white",
              backgroundColor: "rgba(255,255,255,0.2)",
              "&:hover": {
                backgroundColor: "rgba(255,255,255,0.3)",
              },
            }}
            size="small"
          >
            <CloseIcon />
          </IconButton>

          <Typography variant="h5" component="h2" sx={{ fontWeight: 600 }}>
            {sidebarType === "hexagon"
              ? "Kelp Time Series"
              : sidebarType === "aco"
              ? "Airplane Survey Data"
              : "Drone Survey Data"}
          </Typography>

          <Typography variant="body2" sx={{ mt: 0.5, opacity: 0.95 }}>
            {sidebarType === "hexagon"
              ? `Grid ID: ${selectedHexagon?.GRID_ID || "Unknown"}`
              : sidebarType === "aco"
              ? `Region: ${selectedACOPolygon?.regionName || "Unknown"}`
              : `Site: ${
                  selectedDronePolygon?.properties?.siteName ||
                  selectedDronePolygon?.siteName ||
                  "Unknown"
                }`}
          </Typography>
        </Box>

        {/* Chart and Stats Content */}
        <Box
          sx={{
            overflow: "auto",
            padding: 3,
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

          {!showLandsatComparison && !showACOLandsatComparison && (
            <>
              <Typography
                variant="subtitle1"
                sx={{
                  mb: 2,
                  color: "text.primary",
                  fontWeight: 500,
                }}
              >
                {sidebarType === "hexagon"
                  ? "Annual Kelp Coverage (m²)"
                  : sidebarType === "aco"
                  ? "Kelp Area by Species (m²)"
                  : "Kelp Area by Species (m²)"}
              </Typography>

              {sidebarType === "hexagon" && (
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    mb: 2,
                    mt: -1.5,
                    color: "text.secondary",
                    fontSize: "0.75rem",
                    fontStyle: "italic",
                  }}
                >
                  From Landsat imagery
                </Typography>
              )}

              {sidebarType === "drone" && (
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    mb: 2,
                    mt: -1.5,
                    color: "text.secondary",
                    fontSize: "0.75rem",
                    fontStyle: "italic",
                  }}
                >
                  From high-resolution drone surveys
                </Typography>
              )}

              {sidebarType === "aco" && (
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    mb: 2,
                    mt: -1.5,
                    color: "text.secondary",
                    fontSize: "0.75rem",
                    fontStyle: "italic",
                  }}
                >
                  From airplane surveys
                </Typography>
              )}
            </>
          )}

          <Box ref={chartRef} sx={{ mb: 3 }}>
            {sidebarType === "hexagon" && selectedHexagon && (
              <HexagonChart
                selectedHexagon={selectedHexagon}
                selectedYear={selectedYear}
              />
            )}
            {sidebarType === "drone" &&
              selectedDronePolygon &&
              droneKelpData && (
                <DroneChart
                  selectedDronePolygon={selectedDronePolygon}
                  droneKelpData={droneKelpData}
                  showComparison={showLandsatComparison}
                  hideTitle={true}
                  selectedYear={selectedYear}
                />
              )}
            {sidebarType === "aco" && selectedACOPolygon && acoKelpData && (
              <ACOChart
                selectedACOPolygon={selectedACOPolygon}
                acoKelpData={acoKelpData}
                showComparison={showACOLandsatComparison}
                hideTitle={true}
                selectedYear={selectedYear}
              />
            )}
          </Box>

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
    </Drawer>
  );
};

export default Sidebar;
