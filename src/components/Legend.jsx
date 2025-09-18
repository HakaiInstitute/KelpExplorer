import { Paper, Typography, Box, Divider, Radio } from "@mui/material";
import { useState, useEffect, useRef } from "react";
import { kelpColorScale } from "../utils/colorScale";

const Legend = ({
  mapLoaded,
  kelpStats,
  map,
  selectedYear = 2024,
  topOffset = 30,
  onLayerVisibilityChange,
}) => {
  const [selectedLayer, setSelectedLayer] = useState("satellite");
  const [layersReady, setLayersReady] = useState(false);
  const checkInterval = useRef(null);

  // Define a cutoff value where colors become mostly purple (20% of typical max)
  // Assuming typical max is around 1.25 million m², 20% would be 250,000 m²
  const cutoffValue = 250000; // 250,000 m² as the cutoff

  // Check periodically if all layers are loaded
  useEffect(() => {
    if (!map || !map.current || !mapLoaded) return;

    const checkLayers = () => {
      const mapInstance = map.current;
      if (!mapInstance || !mapInstance.loaded()) return false;

      // Check if all expected layers exist
      const requiredLayers = [
        "kelp-hexagons-fill",
        "kelp-hexagons-outline",
        "drone-hexagons-fill",
        "drone-hexagons-hover",
        "drone-hexagons-outline",
        "aco-hexagons-fill",
        "aco-hexagons-outline",
      ];

      const allLayersExist = requiredLayers.every((layerId) => {
        const exists = mapInstance.getLayer(layerId) !== undefined;
        if (!exists) {
          console.log(`Layer ${layerId} not found yet`);
        }
        return exists;
      });

      if (allLayersExist) {
        console.log("All layers are ready!");
        setLayersReady(true);
        return true;
      }
      return false;
    };

    // Check immediately
    if (checkLayers()) {
      return;
    }

    // Then check periodically
    checkInterval.current = setInterval(() => {
      if (checkLayers()) {
        clearInterval(checkInterval.current);
      }
    }, 500); // Check every 500ms

    // Cleanup
    return () => {
      if (checkInterval.current) {
        clearInterval(checkInterval.current);
      }
    };
  }, [map, mapLoaded]);

  // Single useEffect to handle all layer visibility changes
  useEffect(() => {
    if (!map || !map.current || !mapLoaded || !layersReady) {
      console.log("Not ready to toggle layers:", {
        map: !!map,
        mapCurrent: !!map?.current,
        mapLoaded,
        layersReady,
      });
      return;
    }

    const mapInstance = map.current;
    console.log("Toggling layers for selectedLayer:", selectedLayer);

    try {
      // Toggle satellite layers
      const satelliteVisible =
        selectedLayer === "satellite" ? "visible" : "none";
      if (mapInstance.getLayer("kelp-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          satelliteVisible
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          satelliteVisible
        );
      }
      // Clear satellite selection when switching away
      if (selectedLayer !== "satellite") {
        try {
          // Clear selected state for all satellite hexagons
          const canvas = mapInstance.getCanvas();
          const bbox = [
            [0, 0],
            [canvas.width, canvas.height],
          ];
          const features = mapInstance.queryRenderedFeatures(bbox, {
            layers: ["kelp-hexagons-fill"],
          });
          features.forEach((feature) => {
            if (feature.id !== undefined) {
              mapInstance.setFeatureState(
                { source: "kelp-hexagons", id: feature.id },
                { selected: false, hover: false }
              );
            }
          });
        } catch (e) {
          // Ignore errors
        }
      }

      // Toggle drone layers
      const droneVisible = selectedLayer === "drone" ? "visible" : "none";
      if (mapInstance.getLayer("drone-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-fill",
          "visibility",
          droneVisible
        );
        // Set opacity when showing
        if (selectedLayer === "drone") {
          mapInstance.setPaintProperty(
            "drone-hexagons-fill",
            "fill-opacity",
            0.3
          );
        }
      }
      if (mapInstance.getLayer("drone-hexagons-hover")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-hover",
          "visibility",
          droneVisible
        );
      }
      if (mapInstance.getLayer("drone-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-outline",
          "visibility",
          droneVisible
        );
      }
      if (mapInstance.getLayer("drone-hexagons-labels")) {
        mapInstance.setLayoutProperty(
          "drone-hexagons-labels",
          "visibility",
          droneVisible
        );
      }
      // Clear drone selection when switching away
      if (selectedLayer !== "drone") {
        try {
          // Clear hover filter
          mapInstance.setFilter("drone-hexagons-hover", [
            "==",
            ["get", "_featureId"],
            -1,
          ]);
          // Clear selected state
          const canvas = mapInstance.getCanvas();
          const bbox = [
            [0, 0],
            [canvas.width, canvas.height],
          ];
          const features = mapInstance.queryRenderedFeatures(bbox, {
            layers: ["drone-hexagons-fill"],
          });
          features.forEach((feature) => {
            const featureId = feature.id || feature.properties?._featureId;
            if (featureId !== undefined) {
              mapInstance.setFeatureState(
                { source: "drone-hexagons", id: featureId },
                { selected: false, hover: false }
              );
            }
          });
        } catch (e) {
          // Ignore errors
        }
      }

      // Toggle ACO layers
      const acoVisible = selectedLayer === "aco" ? "visible" : "none";
      if (mapInstance.getLayer("aco-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-fill",
          "visibility",
          acoVisible
        );
        // Set opacity when showing
        if (selectedLayer === "aco") {
          mapInstance.setPaintProperty(
            "aco-hexagons-fill",
            "fill-opacity",
            0.3
          );
        }
      }
      if (mapInstance.getLayer("aco-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-outline",
          "visibility",
          acoVisible
        );
      }
      if (mapInstance.getLayer("aco-hexagons-labels")) {
        mapInstance.setLayoutProperty(
          "aco-hexagons-labels",
          "visibility",
          acoVisible
        );
      }
      // Clear ACO selection when switching away
      if (selectedLayer !== "aco") {
        try {
          // Clear selected state
          const canvas = mapInstance.getCanvas();
          const bbox = [
            [0, 0],
            [canvas.width, canvas.height],
          ];
          const features = mapInstance.queryRenderedFeatures(bbox, {
            layers: ["aco-hexagons-fill"],
          });
          features.forEach((feature) => {
            const featureId = feature.id || feature.properties?._featureId;
            if (featureId !== undefined) {
              mapInstance.setFeatureState(
                { source: "aco-hexagons", id: featureId },
                { selected: false, hover: false }
              );
            }
          });
        } catch (e) {
          // Ignore errors
        }
      }

      // Toggle kelp extent layer - only visible with satellite layer
      const kelpExtentVisible =
        selectedLayer === "satellite" ? "visible" : "none";
      if (mapInstance.getLayer("kelp-extent-outline")) {
        mapInstance.setLayoutProperty(
          "kelp-extent-outline",
          "visibility",
          kelpExtentVisible
        );
      }

      console.log("Layer visibility updated successfully");
    } catch (error) {
      console.error("Error toggling layers:", error);
    }
  }, [selectedLayer, map, mapLoaded, layersReady]);

  const handleLayerChange = (newLayer) => {
    console.log("Changing layer to:", newLayer);
    setSelectedLayer(newLayer);

    // Call the callback to notify parent
    setTimeout(() => {
      if (newLayer === "satellite") {
        onLayerVisibilityChange?.("satellite", true);
        onLayerVisibilityChange?.("drone", false);
        onLayerVisibilityChange?.("aco", false);
      } else if (newLayer === "drone") {
        onLayerVisibilityChange?.("satellite", false);
        onLayerVisibilityChange?.("drone", true);
        onLayerVisibilityChange?.("aco", false);
      } else if (newLayer === "aco") {
        onLayerVisibilityChange?.("satellite", false);
        onLayerVisibilityChange?.("drone", false);
        onLayerVisibilityChange?.("aco", true);
      }
    }, 100);
  };

  if (!mapLoaded) return null;

  return (
    <Paper
      elevation={4}
      sx={{
        position: "absolute",
        top: topOffset,
        right: 20,
        zIndex: 1000,
        padding: 2.5,
        borderRadius: 2,
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        backdropFilter: "blur(10px)",
        maxWidth: 280,
        height: "fit-content",
        width: "fit-content",
      }}
    >
      {/* Satellite Data Section */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Radio
            checked={selectedLayer === "satellite"}
            onChange={() => handleLayerChange("satellite")}
            size="small"
            sx={{
              p: 0,
              mr: 1,
              "& .MuiSvgIcon-root": { fontSize: 18 },
            }}
          />
          {/* Hexagon shape */}
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginRight: 8 }}
          >
            <polygon
              points="6,12 9,6 15,6 18,12 15,18 9,18"
              fill={kelpColorScale(0.5)} // Medium value with reversed scale
              stroke="#000"
              strokeWidth="0.5"
              opacity="0.7"
            />
          </svg>
          <Typography
            variant="subtitle2"
            sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
            onClick={() => handleLayerChange("satellite")}
          >
            Satellite Kelp Extent
          </Typography>
        </Box>

        {/* Gradient bar with reversed Viridis scale - compacted */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Box
              sx={{
                width: "100%",
                height: 20,
                // Create gradient with reversed Viridis (yellow to purple)
                // Compact scale stopping at 20% of max (where it's mostly purple)
                background: `linear-gradient(to right, 
                  #ffffff 0%, 
                  ${kelpColorScale(0.0001)} 2%, 
                  ${kelpColorScale(0.0005)} 5%, 
                  ${kelpColorScale(0.001)} 10%, 
                  ${kelpColorScale(0.005)} 20%, 
                  ${kelpColorScale(0.01)} 30%, 
                  ${kelpColorScale(0.02)} 40%, 
                  ${kelpColorScale(0.05)} 60%, 
                  ${kelpColorScale(0.1)} 80%, 
                  ${kelpColorScale(0.2)} 100%)`,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 0.5,
              }}
            />
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                mt: 0.5,
                fontSize: "0.75rem",
                color: "text.secondary",
                position: "relative",
              }}
            >
              <Typography
                variant="caption"
                sx={{ position: "absolute", left: 0 }}
              >
                0
              </Typography>

              <Typography
                variant="caption"
                sx={{
                  position: "absolute",
                  left: "50%",
                  transform: "translateX(-50%)",
                }}
              >
                {Math.round(
                  Math.min(kelpStats.max * 0.03, cutoffValue * 0.15)
                ).toLocaleString()}
              </Typography>

              <Typography
                variant="caption"
                sx={{ position: "absolute", right: 0 }}
              >
                &gt;{cutoffValue.toLocaleString()}
              </Typography>
            </Box>
            {/* Add unit label */}
            <Typography
              variant="caption"
              sx={{
                display: "block",
                textAlign: "center",
                mt: 2.5,
                fontSize: "0.65rem",
                color: "text.secondary",
                fontStyle: "italic",
              }}
            >
              Kelp area (m²)
            </Typography>
          </Box>
        </Box>

        <Typography
          variant="caption"
          sx={{
            display: "block",
            mt: 0.2,
            color: "text.secondary",
            fontSize: "0.65rem",
            fontStyle: "italic",
          }}
        >
          {/* Resolution: 30×30m pixels */}
        </Typography>
      </Box>

      <Divider sx={{ my: 1.5 }} />

      {/* Drone Data Section */}
      <Box sx={{ mb: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Radio
            checked={selectedLayer === "drone"}
            onChange={() => handleLayerChange("drone")}
            size="small"
            sx={{
              p: 0,
              mr: 1,
              mb: 2,
              "& .MuiSvgIcon-root": { fontSize: 18 },
            }}
          />
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginRight: 8, marginBottom: 10 }}
          >
            <polygon
              points="6,12 9,6 15,6 18,12 15,18 9,18"
              fill="rgba(255, 107, 53, 0.3)"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
              onClick={() => handleLayerChange("drone")}
            >
              Drone Survey Coverage
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.65rem",
                color: "text.secondary",
                fontStyle: "italic",
                display: "block",
              }}
            >
              (2017-2024)
            </Typography>
          </Box>
        </Box>
      </Box>

      <Divider sx={{ my: 1.5 }} />

      {/* ACO (Airplane) Data Section */}
      <Box sx={{ mb: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Radio
            checked={selectedLayer === "aco"}
            onChange={() => handleLayerChange("aco")}
            size="small"
            sx={{
              p: 0,
              mr: 1,
              mb: 2,
              "& .MuiSvgIcon-root": { fontSize: 18 },
            }}
          />
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginRight: 8, marginBottom: 10 }}
          >
            <polygon
              points="6,12 9,6 15,6 18,12 15,18 9,18"
              fill="rgba(139, 71, 137, 0.3)"
              stroke="#8b4789"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
              onClick={() => handleLayerChange("aco")}
            >
              Airborne Survey Coverage
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.65rem",
                color: "text.secondary",
                fontStyle: "italic",
                display: "block",
              }}
            >
              (2020-2023)
            </Typography>
          </Box>
        </Box>
      </Box>

      <Divider sx={{ my: 1.5 }} />

      {/* Kelp Extent Background Section - Non-selectable */}
      <Box sx={{ mb: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          {/* No radio button - this is just informational */}
          <Box sx={{ width: 18, height: 18, mr: 1, mb: 2 }} />{" "}
          {/* Spacer to align with other items */}
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginRight: 8, marginBottom: 10 }}
          >
            <polygon
              points="3,5 8,3 16,4 21,7 22,12 19,19 15,21 7,20 2,15 1,9"
              fill="none"
              stroke="#000"
              strokeWidth="1.5"
              opacity={selectedLayer === "satellite" ? "0.6" : "0.3"}
            />
          </svg>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{
                fontSize: "0.875rem",
                fontWeight: 500,
                color:
                  selectedLayer === "satellite"
                    ? "text.primary"
                    : "text.disabled",
              }}
            >
              Kelp Extent Boundary
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.65rem",
                color:
                  selectedLayer === "satellite"
                    ? "text.secondary"
                    : "text.disabled",
                fontStyle: "italic",
                display: "block",
              }}
            >
              (Visible with satellite data)
            </Typography>
          </Box>
        </Box>
      </Box>
    </Paper>
  );
};

export default Legend;
