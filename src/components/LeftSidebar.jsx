import { Box, Paper, Stack, Typography } from "@mui/material";
import DataTypeToggle from "./DataTypeToggle";
import DataAggregationToggle from "./DataAggregationToggle";
import Legend from "./Legend";
import SearchBar from "./SearchBar";

/* eslint-disable react/prop-types */
const LeftSidebar = ({
  mapRef,
  selectedYear,
  kelpStats,
  selectedDataSource,
  selectedAggregation,
  currentZoom,
  dataTypeToggleRef,
  layerVisibilityHandlerRef,
  aggregationHandlerRef,
  setSelectedDataSource,
  setSelectedHexagon,
  setSelectedDronePolygon,
  setSelectedACOPolygon,
  setSelectedRegion,
  setShowSidebar,
  onExtentVisibilityChange,
}) => {
  return (
    <>
      <Paper
        elevation={3}
        sx={{
          position: "absolute",
          top: 70,
          left: 10,
          zIndex: 1000,
          width: 260,
          maxHeight: "calc(100vh - 140px)",
          borderRadius: 3,
          backgroundColor: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(8px)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Stack spacing={2} sx={{ p: 1 }}>
          {/* Data Type Toggle (Scale) */}
          <DataTypeToggle
            ref={dataTypeToggleRef}
            onLayerVisibilityChange={(visibilityState) => {
              if (layerVisibilityHandlerRef.current) {
                layerVisibilityHandlerRef.current(visibilityState);
              }

              if (visibilityState.satellite) setSelectedDataSource("satellite");
              else if (visibilityState.sentinel)
                setSelectedDataSource("sentinel");
              else if (visibilityState.drone) setSelectedDataSource("drone");
              else if (visibilityState.aco) setSelectedDataSource("aco");

              if (!visibilityState.satellite) {
                setSelectedHexagon(null);
                setSelectedRegion(null);
              }
              if (!visibilityState.sentinel) {
                setSelectedHexagon(null);
              }
              if (!visibilityState.drone) {
                setSelectedDronePolygon(null);
              }
              if (!visibilityState.aco) {
                setSelectedACOPolygon(null);
              }

              setShowSidebar(false);
            }}
          />

          {/* Data Aggregation Toggle */}
          {/* <DataAggregationToggle
            selectedDataSource={selectedDataSource}
            onAggregationChange={(aggregationType) => {
              if (aggregationHandlerRef.current) {
                aggregationHandlerRef.current(aggregationType);
              }

              setSelectedHexagon(null);
              setSelectedDronePolygon(null);
              setSelectedACOPolygon(null);
              setSelectedRegion(null);
              setShowSidebar(false);
            }}
          /> */}

          {/* Legend */}
          <Legend
            kelpStats={kelpStats}
            selectedDataSource={selectedDataSource}
            selectedAggregation={selectedAggregation}
            selectedYear={selectedYear}
            currentZoom={currentZoom}
            onExtentVisibilityChange={onExtentVisibilityChange}
          />

          {/* Search Bar */}
          {/* <SearchBar mapRef={mapRef} /> */}
        </Stack>
      </Paper>

      {/* Additional Legend Items - Below sidebar with no background */}
      <Box
        sx={{
          position: "absolute",
          top: "calc(70px + 500px)",
          left: 10,
          zIndex: 1000,
          width: 260,
        }}
      >
        <Box sx={{ display: "flex", gap: 3, justifyContent: "center" }}>
          {/* No kelp detected - white hexagon */}
          {/* <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              style={{ flexShrink: 0 }}
            >
              <polygon
                points="6,12 9,6 15,6 18,12 15,18 9,18"
                fill="#ffffff"
                stroke="#000"
                strokeWidth="1"
                opacity="1"
              />
            </svg>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.75rem",
                color: "text.secondary",
                letterSpacing: "0.01em",
              }}
            >
              No kelp
            </Typography>
          </Box> */}

          {/* Not measured - clear hexagon */}
          {/* <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              style={{ flexShrink: 0 }}
            >
              <polygon
                points="6,12 9,6 15,6 18,12 15,18 9,18"
                fill="none"
                stroke="#666"
                strokeWidth="1"
                opacity="0.5"
              />
            </svg>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.75rem",
                color: "text.secondary",
                letterSpacing: "0.01em",
              }}
            >
              Not surveyed in {selectedYear}
            </Typography>
          </Box> */}
        </Box>
      </Box>
    </>
  );
};

export default LeftSidebar;
