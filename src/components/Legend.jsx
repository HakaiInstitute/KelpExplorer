import { Paper, Typography, Box, Divider, Checkbox } from "@mui/material";
import { useState, useEffect } from "react";
import { kelpColorScale } from "../utils/colorScale";

const Legend = ({ mapLoaded, kelpStats, map, selectedYear = 2024 }) => {
  const [landsatRgbVisible, setLandsatRgbVisible] = useState(true);
  const [landsatNgbVisible, setLandsatNgbVisible] = useState(false);
  const [satelliteVisible, setSatelliteVisible] = useState(true);
  const [droneVisible, setDroneVisible] = useState(false);
  const [acoVisible, setACOVisible] = useState(false);
  // Toggle Landsat False Colour basemap layer visibility
  useEffect(() => {
    if (!map || !map.current || !mapLoaded) return;

    const mapInstance = map.current;
    const layerId = "landsat-ngb-basemap";
    // Check if map is loaded and has the necessary methods
    if (!mapInstance.loaded || !mapInstance.loaded()) return;

    // Toggle basemap visibility
    try {
      if (mapInstance.getLayer(layerId)) {
        mapInstance.setLayoutProperty(
          layerId,
          "visibility",
          landsatNgbVisible ? "visible" : "none",
        );
      }
    } catch (error) {
      console.warn("Error toggling satellite layer:", error);
    }
  }, [landsatNgbVisible, map, mapLoaded]);

  // Toggle Landsat RGB basemap layer visibility
  useEffect(() => {
    if (!map || !map.current || !mapLoaded) return;

    const mapInstance = map.current;
    const layerId = "landsat-rgb-basemap";
    // Check if map is loaded and has the necessary methods
    if (!mapInstance.loaded || !mapInstance.loaded()) return;

    // Toggle basemap visibility
    try {
      if (mapInstance.getLayer(layerId)) {
        mapInstance.setLayoutProperty(
          layerId,
          "visibility",
          landsatRgbVisible ? "visible" : "none",
        );
      }
    } catch (error) {
      console.warn("Error toggling satellite layer:", error);
    }
  }, [landsatRgbVisible, map, mapLoaded]);

  // Define a cutoff value where colors become mostly purple (20% of typical max)
  // Assuming typical max is around 1.25 million m², 20% would be 250,000 m²
  const cutoffValue = 250000; // 250,000 m² as the cutoff

  // Toggle satellite (Landsat) layer visibility
  useEffect(() => {
    if (!map || !map.current || !mapLoaded) return;

    const mapInstance = map.current;

    // Check if map is loaded and has the necessary methods
    if (!mapInstance.loaded || !mapInstance.loaded()) return;

    try {
      if (mapInstance.getLayer("kelp-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          satelliteVisible ? "visible" : "none"
        );
      }
      if (mapInstance.getLayer("kelp-hexagons-outline")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          satelliteVisible ? "visible" : "none"
        );
      }
    } catch (error) {
      console.warn("Error toggling satellite layer:", error);
    }
  }, [satelliteVisible, map, mapLoaded]);

  // Toggle drone layer visibility
  useEffect(() => {
    if (!map || !map.current || !mapLoaded) return;

    const mapInstance = map.current;

    // Check if map is loaded and has the necessary methods
    if (!mapInstance.loaded || !mapInstance.loaded()) return;

    try {
      if (mapInstance.getLayer("drone-polygons-fill")) {
        mapInstance.setLayoutProperty(
          "drone-polygons-fill",
          "visibility",
          droneVisible ? "visible" : "none"
        );
      }
      if (mapInstance.getLayer("drone-polygons-outline")) {
        mapInstance.setLayoutProperty(
          "drone-polygons-outline",
          "visibility",
          droneVisible ? "visible" : "none"
        );
      }
      // Also toggle labels if they exist
      if (mapInstance.getLayer("drone-polygons-labels")) {
        mapInstance.setLayoutProperty(
          "drone-polygons-labels",
          "visibility",
          droneVisible ? "visible" : "none"
        );
      }
    } catch (error) {
      console.warn("Error toggling drone layer:", error);
    }
  }, [droneVisible, map, mapLoaded]);

  // Toggle ACO layer visibility
  useEffect(() => {
    if (!map || !map.current || !mapLoaded) return;

    const mapInstance = map.current;

    // Check if map is loaded and has the necessary methods
    if (!mapInstance.loaded || !mapInstance.loaded()) return;

    try {
      if (mapInstance.getLayer("aco-polygons-fill")) {
        mapInstance.setLayoutProperty(
          "aco-polygons-fill",
          "visibility",
          acoVisible ? "visible" : "none"
        );
      }
      if (mapInstance.getLayer("aco-polygons-outline")) {
        mapInstance.setLayoutProperty(
          "aco-polygons-outline",
          "visibility",
          acoVisible ? "visible" : "none"
        );
      }
      // Also toggle labels if they exist
      if (mapInstance.getLayer("aco-polygons-labels")) {
        mapInstance.setLayoutProperty(
          "aco-polygons-labels",
          "visibility",
          acoVisible ? "visible" : "none"
        );
      }
    } catch (error) {
      console.warn("Error toggling ACO layer:", error);
    }
  }, [acoVisible, map, mapLoaded]);

  if (!mapLoaded) return null;

  return (
    <Paper
      elevation={4}
      sx={{
        position: "absolute",
        top: 30,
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
      {/* <Typography
        variant="h6"
        sx={{ mb: 2, fontSize: "1rem", fontWeight: 600 }}
      >
        Map Legend
      </Typography> */}

      {/* Satellite Basemaps Section */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Checkbox
            checked={landsatRgbVisible}
            onChange={(e) => setLandsatRgbVisible(e.target.checked)}
            size="small"
            sx={{
              p: 0,
              mr: 1,
              "& .MuiSvgIcon-root": { fontSize: 18 },
            }}
          />
          <Typography
            variant="subtitle2"
            sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
            onClick={() => setLandsatRgbVisible(!landsatRgbVisible)}
          >
            RGB Landsat Basemap
          </Typography>
        </Box>
      </Box>
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Checkbox
            checked={landsatNgbVisible}
            onChange={(e) => setLandsatNgbVisible(e.target.checked)}
            size="small"
            sx={{
              p: 0,
              mr: 1,
              "& .MuiSvgIcon-root": { fontSize: 18 },
            }}
          />
          <Typography
            variant="subtitle2"
            sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
            onClick={() => setLandsatNgbVisible(!landsatNgbVisible)}
          >
            False Colour Landsat Basemap
          </Typography>
        </Box>
      </Box>

      {/* Satellite Data Section */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Checkbox
            checked={satelliteVisible}
            onChange={(e) => setSatelliteVisible(e.target.checked)}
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
            onClick={() => setSatelliteVisible(!satelliteVisible)}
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
                >{cutoffValue.toLocaleString()}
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
          <Checkbox
            checked={droneVisible}
            onChange={(e) => setDroneVisible(e.target.checked)}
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
              points="4,8 8,4 19,5 20,12 18,18 10,20 3,15"
              fill="none"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
              onClick={() => setDroneVisible(!droneVisible)}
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
          <Checkbox
            checked={acoVisible}
            onChange={(e) => setACOVisible(e.target.checked)}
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
              points="5,6 9,7 13,4 19,8 20,10 17,19 15,21 5,18 1,12"
              fill="none"
              stroke="#8b4789"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
              onClick={() => setACOVisible(!acoVisible)}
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
    </Paper>
  );
};

export default Legend;
