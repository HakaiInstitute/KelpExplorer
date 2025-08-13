import { useRef } from "react";
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Paper,
  Divider,
  useTheme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import HexagonChart from "./charts/HexagonChart";
import DroneChart from "./charts/DroneChart";
import HexagonStats from "./stats/HexagonStats";
import DroneStats from "./stats/DroneStats";

const Sidebar = ({
  showSidebar,
  sidebarType,
  selectedHexagon,
  selectedDronePolygon,
  droneKelpData,
  setShowSidebar,
}) => {
  const chartRef = useRef(null);
  const theme = useTheme();

  if (!showSidebar) return null;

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
          pointerEvents: "none", // Allow mouse events to pass through to map
        },
      }}
    >
      <Paper
        elevation={8}
        sx={{
          height: "fit-content",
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
              : "Drone Survey Data"}
          </Typography>

          <Typography variant="body2" sx={{ mt: 0.5, opacity: 0.95 }}>
            {sidebarType === "hexagon"
              ? `Grid ID: ${selectedHexagon?.GRID_ID || "Unknown"}`
              : `Site: ${selectedDronePolygon?.siteName || "Unknown"}`}
          </Typography>
        </Box>

        {/* Chart and Stats Content */}
        <Box
          sx={{
            overflow: "auto",
            padding: 3,
          }}
        >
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
                />
              )}
          </Box>

          {/* <Divider sx={{ my: 2 }} /> */}

          {/* Statistics */}
          {/* <Box>
            {sidebarType === "hexagon" && selectedHexagon && (
              <HexagonStats selectedHexagon={selectedHexagon} />
            )}

            {sidebarType === "drone" &&
              selectedDronePolygon &&
              droneKelpData && (
                <DroneStats
                  selectedDronePolygon={selectedDronePolygon}
                  droneKelpData={droneKelpData}
                />
              )}
          </Box> */}
        </Box>
      </Paper>
    </Drawer>
  );
};

export default Sidebar;
