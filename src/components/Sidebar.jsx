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
      // Add a small delay to ensure the map has rendered the drone hexagon
      setTimeout(() => {
        findOverlappingHexagon();
      }, 100);
    } else {
      setOverlappingHexagon(null);
      setShowLandsatComparison(false);
    }
  }, [selectedDronePolygon, sidebarType, mapRef]);

  // Find hexagons that overlap with the selected ACO polygon
  useEffect(() => {
    if (selectedACOPolygon && mapRef?.current && sidebarType === "aco") {
      // Add a small delay to ensure the map has rendered the ACO polygon
      setTimeout(() => {
        findOverlappingHexagonsForACO();
      }, 100);
    } else {
      setOverlappingHexagonsForACO([]);
      setShowACOLandsatComparison(false);
    }
  }, [selectedACOPolygon, sidebarType, mapRef]);

  const findOverlappingHexagon = () => {
    if (!mapRef?.current || !selectedDronePolygon) {
      console.log("Map ref or drone hexagon not available");
      return;
    }

    const map = mapRef.current;

    try {
      // Query all rendered drone features to find the selected one
      // We'll use the entire viewport and filter by hex ID or site name
      const canvas = map.getCanvas();
      const width = canvas.width;
      const height = canvas.height;

      // Query the entire viewport for drone hexagons
      const droneFeatures = map.queryRenderedFeatures(
        [
          [0, 0],
          [width, height],
        ],
        {
          layers: ["drone-hexagons-fill"],
        }
      );

      console.log(`Found ${droneFeatures.length} drone hexagons in viewport`);

      // Find the drone feature matching the selected hexagon
      const droneFeature = droneFeatures.find((f) => {
        // Match by hexagon ID if available
        if (selectedDronePolygon.hexId) {
          return (
            f.properties.GRID_ID === selectedDronePolygon.hexId ||
            f.properties.id === selectedDronePolygon.hexId
          );
        }
        // Otherwise match by siteName if available
        const siteName =
          selectedDronePolygon.properties?.siteName ||
          selectedDronePolygon.siteName;
        if (siteName) {
          return (
            f.properties.siteName === siteName || f.properties.name === siteName
          );
        }
        return false;
      });

      if (!droneFeature) {
        console.log(
          "Could not find matching drone hexagon:",
          selectedDronePolygon
        );
        setOverlappingHexagon(null);
        return;
      }

      // Get the center point of the drone hexagon
      const coordinates = droneFeature.geometry.coordinates[0];
      let sumLng = 0,
        sumLat = 0;
      coordinates.forEach((coord) => {
        sumLng += coord[0];
        sumLat += coord[1];
      });
      const centerLng = sumLng / coordinates.length;
      const centerLat = sumLat / coordinates.length;

      // Query satellite hexagons at the center point of the drone hexagon
      const point = map.project([centerLng, centerLat]);
      const features = map.queryRenderedFeatures(point, {
        layers: ["kelp-hexagons-fill"],
      });

      if (features.length > 0) {
        // Found an overlapping hexagon
        console.log(
          "Found overlapping satellite hexagon:",
          features[0].properties.GRID_ID
        );
        setOverlappingHexagon(features[0].properties);
      } else {
        // If no hexagon at center, try to find the nearest one
        // Query a larger area around the center
        const buffer = 50; // pixels
        const bbox = [
          [point.x - buffer, point.y - buffer],
          [point.x + buffer, point.y + buffer],
        ];

        const nearbyFeatures = map.queryRenderedFeatures(bbox, {
          layers: ["kelp-hexagons-fill"],
        });

        if (nearbyFeatures.length > 0) {
          // Use the first nearby hexagon found
          console.log(
            "Found nearby satellite hexagon:",
            nearbyFeatures[0].properties.GRID_ID
          );
          setOverlappingHexagon(nearbyFeatures[0].properties);
        } else {
          console.log("No overlapping or nearby satellite hexagon found");
          setOverlappingHexagon(null);
        }
      }
    } catch (error) {
      console.error("Error finding overlapping hexagon:", error);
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
      // For ACO hexagons, we need to find the selected ACO hexagon first
      const canvas = map.getCanvas();
      const width = canvas.width;
      const height = canvas.height;

      // Query the entire viewport for ACO hexagons
      const acoFeatures = map.queryRenderedFeatures(
        [
          [0, 0],
          [width, height],
        ],
        {
          layers: ["aco-hexagons-fill"],
        }
      );

      console.log(`Found ${acoFeatures.length} ACO hexagons in viewport`);

      // Find the ACO feature matching the selected hexagon
      const acoFeature = acoFeatures.find((f) => {
        // Match by hexagon ID
        if (selectedACOPolygon.hexId) {
          return (
            f.properties.GRID_ID === selectedACOPolygon.hexId ||
            f.properties.id === selectedACOPolygon.hexId
          );
        }
        // Fallback to region name if available
        return f.properties.Regn_name === selectedACOPolygon.regionName;
      });

      if (!acoFeature) {
        console.log("Could not find matching ACO hexagon:", selectedACOPolygon);
        setOverlappingHexagonsForACO([]);
        return;
      }

      // Get the center point of the ACO hexagon
      const coordinates = acoFeature.geometry.coordinates[0];
      let sumLng = 0,
        sumLat = 0;
      coordinates.forEach((coord) => {
        sumLng += coord[0];
        sumLat += coord[1];
      });
      const centerLng = sumLng / coordinates.length;
      const centerLat = sumLat / coordinates.length;

      // Query satellite hexagons at the center point
      const point = map.project([centerLng, centerLat]);

      // Use a buffer to find overlapping hexagons
      const buffer = 100; // pixels
      const bbox = [
        [point.x - buffer, point.y - buffer],
        [point.x + buffer, point.y + buffer],
      ];

      const hexagonFeatures = map.queryRenderedFeatures(bbox, {
        layers: ["kelp-hexagons-fill"],
      });
      console.log(hexagonFeatures);

      // Remove duplicates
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

          {/* Compare with Landsat button - for ACO data */}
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
                  From Landsat imagery (30×30m resolution)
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
              <HexagonChart selectedHexagon={selectedHexagon} />
            )}
            {sidebarType === "drone" &&
              selectedDronePolygon &&
              droneKelpData && (
                <DroneChart
                  selectedDronePolygon={selectedDronePolygon}
                  droneKelpData={droneKelpData}
                  showComparison={showLandsatComparison}
                  hideTitle={true}
                />
              )}
            {sidebarType === "aco" && selectedACOPolygon && acoKelpData && (
              <ACOChart
                selectedACOPolygon={selectedACOPolygon}
                acoKelpData={acoKelpData}
                showComparison={showACOLandsatComparison}
                hideTitle={true}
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
