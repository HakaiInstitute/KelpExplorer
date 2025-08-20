import { interpolateGreens } from "d3-scale-chromatic";
import { Paper, Typography, Box, Divider, Checkbox } from "@mui/material";
import { useState, useEffect } from "react";

const Legend = ({ mapLoaded, kelpStats, map, selectedYear = 2024 }) => {
  const [satelliteVisible, setSatelliteVisible] = useState(true);
  const [droneVisible, setDroneVisible] = useState(true);
  const [acoVisible, setACOVisible] = useState(true);

  // Toggle satellite (Landsat) layer visibility
  useEffect(() => {
    if (map && map.current && map.current.current) {
      const mapInstance = map.current.current;
      if (mapInstance.getLayer && mapInstance.getLayer("kelp-hexagons-fill")) {
        mapInstance.setLayoutProperty(
          "kelp-hexagons-fill",
          "visibility",
          satelliteVisible ? "visible" : "none"
        );
        mapInstance.setLayoutProperty(
          "kelp-hexagons-outline",
          "visibility",
          satelliteVisible ? "visible" : "none"
        );
      }
    }
  }, [satelliteVisible, map]);

  // Toggle drone layer visibility
  useEffect(() => {
    if (map && map.current && map.current.current) {
      const mapInstance = map.current.current;
      if (mapInstance.getLayer && mapInstance.getLayer("drone-polygons-fill")) {
        mapInstance.setLayoutProperty(
          "drone-polygons-fill",
          "visibility",
          droneVisible ? "visible" : "none"
        );
        mapInstance.setLayoutProperty(
          "drone-polygons-outline",
          "visibility",
          droneVisible ? "visible" : "none"
        );
        // Also toggle labels if they exist
        if (mapInstance.getLayer("drone-polygons-labels")) {
          mapInstance.setLayoutProperty(
            "drone-polygons-labels",
            "visibility",
            droneVisible ? "visible" : "none"
          );
        }
      }
    }
  }, [droneVisible, map]);

  // Toggle ACO layer visibility
  useEffect(() => {
    if (map && map.current && map.current.current) {
      const mapInstance = map.current.current;
      if (mapInstance.getLayer && mapInstance.getLayer("aco-polygons-fill")) {
        mapInstance.setLayoutProperty(
          "aco-polygons-fill",
          "visibility",
          acoVisible ? "visible" : "none"
        );
        mapInstance.setLayoutProperty(
          "aco-polygons-outline",
          "visibility",
          acoVisible ? "visible" : "none"
        );
        // Also toggle labels if they exist
        if (mapInstance.getLayer("aco-polygons-labels")) {
          mapInstance.setLayoutProperty(
            "aco-polygons-labels",
            "visibility",
            acoVisible ? "visible" : "none"
          );
        }
      }
    }
  }, [acoVisible, map]);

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

      {/* Satellite Data Section */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          {/* <Checkbox
            checked={satelliteVisible}
            onChange={(e) => setSatelliteVisible(e.target.checked)}
            size="small"
            sx={{
              p: 0,
              mr: 1,
              "& .MuiSvgIcon-root": { fontSize: 18 },
            }}
          /> */}
          <Typography
            variant="subtitle2"
            sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
            onClick={() => setSatelliteVisible(!satelliteVisible)}
          >
            Satellite Kelp Density
          </Typography>
        </Box>

        {/* Gradient bar with hexagon */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {/* Hexagon shape */}
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginTop: -19 }}
          >
            <polygon
              points="6,12 9,6 15,6 18,12 15,18 9,18"
              fill={interpolateGreens(0.6)}
              stroke="#000"
              strokeWidth="0.5"
              opacity="0.7"
            />
          </svg>
          <Box sx={{ flex: 1 }}>
            <Box
              sx={{
                width: "100%",
                height: 20,
                background: `linear-gradient(to right, #ffffff, ${interpolateGreens(
                  0.1
                )} 10%, ${interpolateGreens(0.2)} 20%, ${interpolateGreens(
                  0.3
                )} 30%, ${interpolateGreens(0.4)} 40%, ${interpolateGreens(
                  0.5
                )} 50%, ${interpolateGreens(0.6)} 60%, ${interpolateGreens(
                  0.7
                )} 70%, ${interpolateGreens(0.8)} 80%, ${interpolateGreens(
                  0.9
                )} 90%, ${interpolateGreens(1.0)})`,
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
              }}
            >
              <Typography variant="caption">
                {kelpStats.min.toLocaleString()} m²
              </Typography>
              <Typography variant="caption">
                {kelpStats.max.toLocaleString()} m²
              </Typography>
            </Box>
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
          {/* <Checkbox
            checked={droneVisible}
            onChange={(e) => setDroneVisible(e.target.checked)}
            size="small"
            sx={{
              p: 0,
              mr: 1,
              "& .MuiSvgIcon-root": { fontSize: 18 },
            }}
          /> */}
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

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {/* Irregular polygon shape mimicking drone survey area */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <polygon
              points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
              fill="#ff6b35"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="0.3"
            />
            <polygon
              points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
              fill="none"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", fontSize: "0.875rem" }}
          >
            Surveyed in {selectedYear}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {/* Irregular polygon shape mimicking drone survey area */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <polygon
              points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
              fill="none"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="0.3"
            />
            <polygon
              points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
              fill="none"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", fontSize: "0.875rem" }}
          >
            Surveyed Outside {selectedYear}
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ my: 1.5 }} />

      {/* ACO (Airplane) Data Section */}
      <Box sx={{ mb: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
              onClick={() => setACOVisible(!acoVisible)}
            >
              Airplane Survey Coverage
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

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {/* Irregular polygon shape for ACO survey area */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <polygon
              points="5,6 9,3 15,4 19,8 20,14 17,19 11,21 5,18 3,12"
              fill="#8b4789"
              stroke="#8b4789"
              strokeWidth="1.5"
              opacity="0.3"
            />
            <polygon
              points="5,6 9,3 15,4 19,8 20,14 17,19 11,21 5,18 3,12"
              fill="none"
              stroke="#8b4789"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", fontSize: "0.875rem" }}
          >
            Surveyed in {selectedYear}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {/* Irregular polygon shape for ACO survey area */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <polygon
              points="5,6 9,3 15,4 19,8 20,14 17,19 11,21 5,18 3,12"
              fill="none"
              stroke="#8b4789"
              strokeWidth="1.5"
              opacity="0.3"
            />
            <polygon
              points="5,6 9,3 15,4 19,8 20,14 17,19 11,21 5,18 3,12"
              fill="none"
              stroke="#8b4789"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", fontSize: "0.875rem" }}
          >
            Surveyed Outside {selectedYear}
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
};

export default Legend;
