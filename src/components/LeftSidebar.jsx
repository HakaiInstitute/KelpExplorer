import { useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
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
  const [aboutExpanded, setAboutExpanded] = useState(false);

  return (
    <>
      <Paper
        elevation={3}
        sx={{
          position: "absolute",
          top: 50,
          left: 10,
          zIndex: 1000,
          width: 260,
          maxHeight: "calc(100vh - 420px)", // Leave room for bottom panel (~300px) + time slider (~70px) + margins
          borderRadius: 3,
          backgroundColor: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(8px)",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
          // Custom scrollbar styling
          "&::-webkit-scrollbar": {
            width: "6px",
          },
          "&::-webkit-scrollbar-track": {
            background: "transparent",
          },
          "&::-webkit-scrollbar-thumb": {
            background: "rgba(0, 0, 0, 0.2)",
            borderRadius: "3px",
          },
          "&::-webkit-scrollbar-thumb:hover": {
            background: "rgba(0, 0, 0, 0.3)",
          },
        }}
      >
        <Stack spacing={1.5} sx={{ px: 0.5, py: 1 }}>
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

          {/* Data Source Description - Collapsible */}
          <Accordion
            expanded={aboutExpanded}
            onChange={(_event, isExpanded) => setAboutExpanded(isExpanded)}
            disableGutters
            elevation={0}
            sx={{
              backgroundColor: "transparent",
              "&:before": { display: "none" },
              "& .MuiAccordionSummary-root": {
                minHeight: 32,
                px: 0.5,
                py: 0,
                cursor: "pointer",
              },
              "& .MuiAccordionSummary-content": {
                margin: 0,
              },
              "& .MuiAccordionDetails-root": {
                px: 0.5,
                pt: 0,
                pb: 0.5,
              },
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreIcon sx={{ fontSize: "1rem" }} />}
            >
              <Typography
                variant="body2"
                sx={{
                  fontSize: "0.75rem",
                  fontWeight: 500,
                  color: "text.secondary",
                }}
              >
                About{" "}
                {selectedDataSource === "satellite"
                  ? "Landsat"
                  : selectedDataSource === "sentinel"
                    ? "Sentinel"
                    : selectedDataSource === "drone"
                      ? "Drone"
                      : selectedDataSource === "aco"
                        ? "Aircraft"
                        : "this"}{" "}
                data
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Typography
                variant="body2"
                sx={{
                  fontSize: "0.75rem",
                  color: "text.secondary",
                  lineHeight: 1.4,
                }}
              >
                {selectedDataSource === "satellite" && (
                  <>
                    Landsat kelp canopy data derived from 30 m resolution
                    satellite imagery are summarized in 10 km² hexagons. These
                    data inform long-term, regional trends in kelp forest canopy
                    dynamics. Small, sparse and fringing kelp beds may not be
                    detected with these data.
                  </>
                )}
                {selectedDataSource === "sentinel" && (
                  <>
                    Sentinel-2 kelp canopy extent data derived from 10 m
                    resolution satellite imagery are summarized within 4 km²
                    hexagons. These data inform recent trends (2015-onwards) in
                    kelp forest canopy extent. Small, sparse and fringing kelp
                    beds may not be detected with these data.
                  </>
                )}
                {selectedDataSource === "aco" && (
                  <>
                    Aircraft kelp canopy extent data derived from 0.1 m
                    resolution fixed-wing imagery are summarized within 1 km²
                    hexagons. The data show species-level (Macrocystis sp. and
                    Nereocystis sp.) kelp forest distribution between 2020-2024.
                    <br />
                    <em>Not all regions were surveyed each year.</em>
                  </>
                )}
                {selectedDataSource === "drone" && (
                  <>
                    Drone kelp canopy extent data derived from &lt;0.05 m
                    resolution imagery summarized at the site level. The data
                    show annual species-level kelp forest distribution from
                    2015-present.
                    <br />
                    <em>
                      Annual surveys at monitoring sites started in different
                      years.
                    </em>
                  </>
                )}
              </Typography>
            </AccordionDetails>
          </Accordion>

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
