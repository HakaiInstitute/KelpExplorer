import { useState, useRef } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import PolylineIcon from "@mui/icons-material/Polyline";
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
  aoiGeojson,
  setAoiGeojson,
  onStartDraw,
}) => {
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [aoiError, setAoiError] = useState(null);
  const [aoiFileName, setAoiFileName] = useState(null);
  const fileInputRef = useRef(null);

  const handleAoiUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setAoiError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const geojson = JSON.parse(e.target.result);

        // Validate: must be a FeatureCollection or Feature with Polygon/MultiPolygon
        let featureCollection;
        if (geojson.type === "FeatureCollection" && geojson.features?.length > 0) {
          if (geojson.features.length > 1) {
            setAoiError("File must contain a single feature only");
            return;
          }
          featureCollection = geojson;
        } else if (geojson.type === "Feature" && geojson.geometry) {
          featureCollection = { type: "FeatureCollection", features: [geojson] };
        } else {
          setAoiError("File must contain a GeoJSON Polygon or FeatureCollection");
          return;
        }

        const geomType = featureCollection.features[0]?.geometry?.type;
        if (geomType !== "Polygon" && geomType !== "MultiPolygon") {
          setAoiError("Geometry must be a Polygon or MultiPolygon");
          return;
        }

        setAoiFileName(file.name);
        setAoiGeojson(featureCollection);
      } catch {
        setAoiError("Invalid JSON file");
      }
    };
    reader.readAsText(file);
    // Reset input so the same file can be re-uploaded
    event.target.value = "";
  };

  const handleAoiClear = () => {
    setAoiGeojson(null);
    setAoiFileName(null);
    setAoiError(null);
  };

  const handleDownloadAoi = () => {
    const dataStr = JSON.stringify(aoiGeojson, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "aoi-polygon.geojson";
    link.click();
    URL.revokeObjectURL(url);
  };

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
          borderRadius: 3,
          backgroundColor: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(8px)",
          display: "flex",
          flexDirection: "column",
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

          {/* Upload Area of Interest */}
          <Box sx={{ px: 0.5 }}>
            <Typography
              variant="body2"
              sx={{
                fontSize: "0.75rem",
                fontWeight: 500,
                color: "text.secondary",
                mb: 0.5,
              }}
            >
              Area of Interest
            </Typography>
            <input
              type="file"
              accept=".geojson,.json"
              ref={fileInputRef}
              onChange={handleAoiUpload}
              style={{ display: "none" }}
            />
            {aoiFileName || aoiGeojson ? (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: "rgba(59, 130, 246, 0.08)",
                  borderRadius: 1,
                  px: 1,
                  py: 0.5,
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: "0.7rem",
                    color: "#3b82f6",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    maxWidth: 180,
                  }}
                >
                  {aoiFileName || "Drawn polygon"}
                </Typography>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  {!aoiFileName && (
                    <Tooltip title="Download GeoJSON" placement="top">
                      <IconButton
                        size="small"
                        onClick={handleDownloadAoi}
                        sx={{ p: 0.25 }}
                      >
                        <DownloadIcon sx={{ fontSize: "0.9rem", color: "#6b7280" }} />
                      </IconButton>
                    </Tooltip>
                  )}
                  <IconButton
                    size="small"
                    onClick={handleAoiClear}
                    sx={{ p: 0.25 }}
                  >
                    <CloseIcon sx={{ fontSize: "0.9rem", color: "#6b7280" }} />
                  </IconButton>
                </Box>
              </Box>
            ) : (
              <Button
                variant="outlined"
                size="small"
                startIcon={<FileUploadOutlinedIcon sx={{ fontSize: "1rem" }} />}
                onClick={() => fileInputRef.current?.click()}
                sx={{
                  fontSize: "0.7rem",
                  textTransform: "none",
                  borderColor: "#d1d5db",
                  color: "#374151",
                  py: 0.5,
                  width: "100%",
                  "&:hover": {
                    borderColor: "#3b82f6",
                    backgroundColor: "rgba(59, 130, 246, 0.04)",
                  },
                }}
              >
                Upload GeoJSON
              </Button>
            )}
            {!aoiGeojson && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<PolylineIcon sx={{ fontSize: "1rem" }} />}
                onClick={onStartDraw}
                sx={{
                  fontSize: "0.7rem",
                  textTransform: "none",
                  borderColor: "#d1d5db",
                  color: "#374151",
                  py: 0.5,
                  mt: 0.5,
                  width: "100%",
                  "&:hover": {
                    borderColor: "#3b82f6",
                    backgroundColor: "rgba(59, 130, 246, 0.04)",
                  },
                }}
              >
                Draw on Map
              </Button>
            )}
            {aoiError && (
              <Typography
                variant="caption"
                sx={{ fontSize: "0.65rem", color: "#ef4444", mt: 0.5, display: "block" }}
              >
                {aoiError}
              </Typography>
            )}
          </Box>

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
