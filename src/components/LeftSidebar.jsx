import { Box, Paper, Stack } from "@mui/material";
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
  currentZoom,
  dataTypeToggleRef,
  layerVisibilityHandlerRef,
  aggregationHandlerRef,
  setSelectedDataSource,
  setSelectedHexagon,
  setSelectedDronePolygon,
  setSelectedACOPolygon,
  setShowSidebar,
}) => {
  return (
    <Paper
      elevation={3}
      sx={{
        position: "absolute",
        top: 80,
        left: 0,
        zIndex: 1000,
        width: 260,
        maxHeight: "calc(100vh - 160px)",
        borderRadius: 0,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        backdropFilter: "blur(8px)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Stack spacing={2} sx={{ p: 2 }}>
        {/* Data Type Toggle (Scale) */}
        <DataTypeToggle
          ref={dataTypeToggleRef}
          onLayerVisibilityChange={(visibilityState) => {
            if (layerVisibilityHandlerRef.current) {
              layerVisibilityHandlerRef.current(visibilityState);
            }

            if (visibilityState.satellite) setSelectedDataSource("satellite");
            else if (visibilityState.drone) setSelectedDataSource("drone");
            else if (visibilityState.aco) setSelectedDataSource("aco");

            if (!visibilityState.satellite) {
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
        <DataAggregationToggle
          onAggregationChange={(aggregationType) => {
            if (aggregationHandlerRef.current) {
              aggregationHandlerRef.current(aggregationType);
            }

            setSelectedHexagon(null);
            setSelectedDronePolygon(null);
            setSelectedACOPolygon(null);
            setShowSidebar(false);
          }}
        />

        {/* Legend */}
        <Legend
          kelpStats={kelpStats}
          selectedDataSource={selectedDataSource}
          selectedYear={selectedYear}
          currentZoom={currentZoom}
        />

        {/* Search Bar */}
        <SearchBar mapRef={mapRef} />
      </Stack>
    </Paper>
  );
};

export default LeftSidebar;
