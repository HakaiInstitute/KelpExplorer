import { Typography, Box, Divider } from "@mui/material";
import { kelpColorScale } from "../utils/colorScale";

const Legend = ({
  kelpStats,
  topOffset = 30,
  selectedDataSource = "satellite",
  selectedAggregation = "hexagons",
  selectedYear = 2024,
  currentZoom = 10,
}) => {
  // Get appropriate max value for legend
  const getMaxValue = () => {
    const max = kelpStats.max || 1;
    switch (selectedDataSource) {
      case "drone":
      case "aco":
        // For drone/ACO, show the actual max value (rounded to nice number)
        if (max > 100000) {
          return Math.ceil(max / 10000) * 10000; // Round up to nearest 10,000
        } else if (max > 10000) {
          return Math.ceil(max / 5000) * 5000; // Round up to nearest 5,000
        } else if (max > 1000) {
          return Math.ceil(max / 1000) * 1000; // Round up to nearest 1,000
        } else {
          return Math.ceil(max / 100) * 100; // Round up to nearest 100
        }
      case "satellite":
      default:
        // For satellite hexagons, use cutoff value (250,000 m²)
        // For satellite regions, use actual max value
        if (selectedAggregation === "regions") {
          // Use actual max for regions, rounded nicely
          if (max > 100000) {
            return Math.ceil(max / 10000) * 10000;
          } else if (max > 10000) {
            return Math.ceil(max / 5000) * 5000;
          } else if (max > 1000) {
            return Math.ceil(max / 1000) * 1000;
          } else {
            return Math.ceil(max / 100) * 100;
          }
        }
        return 250000;
    }
  };

  const maxValue = getMaxValue();
  const showGreaterThan =
    selectedDataSource === "satellite" && selectedAggregation === "hexagons"; // Only show ">" for satellite hexagons

  // Get appropriate middle value for legend
  const getMiddleValue = () => {
    if (
      selectedDataSource === "drone" ||
      selectedDataSource === "aco" ||
      selectedAggregation === "regions"
    ) {
      // For drone/ACO/regions, show value at 50% of the range
      return Math.round(maxValue * 0.5);
    } else {
      // For satellite hexagons, use original calculation
      return Math.round(Math.min(kelpStats.max * 0.03, maxValue * 0.15));
    }
  };

  return (
    <Box
      sx={{
        padding: 0,
        width: "100%",
        margin: 0,
      }}
    >
      {/* Kelp Coverage Color Scale */}
      <Box sx={{ mb: 2 }}>
        <Box
          sx={{
            backgroundColor: "rgba(0, 0, 0, 0.05)",
            padding: "8px 16px",
            marginBottom: "12px",
            marginLeft: 0,
            marginRight: 0,
            height: "42px",
            display: "flex",
            alignItems: "center",
            borderRadius: 0,
          }}
        >
          <Typography
            variant="subtitle2"
            sx={{
              fontSize: "0.875rem",
              fontWeight: 400,
              color: "rgba(0, 0, 0, 0.87)",
              letterSpacing: "0.02em",
            }}
          >
            Kelp Area {selectedYear}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
          {/* <Typography
            variant="subtitle2"
            sx={{
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "text.primary",
              letterSpacing: "0.02em",
            }}
          >
            Kelp Area {selectedYear}
          </Typography> */}
          {/* Hexagon shape */}
          {/* <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginLeft: 8 }}
          >
            <polygon
              points="6,12 9,6 15,6 18,12 15,18 9,18"
              fill={kelpColorScale(0.5)} // Medium value
              stroke="#000"
              strokeWidth="0.5"
              opacity="0.7"
            />
          </svg> */}
        </Box>

        {/* Gradient bar with reversed Viridis scale - compacted */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Box
              sx={{
                width: "100%",
                height: 18,
                // Create gradient with reversed Viridis (yellow to purple)
                // For satellite hexagons: compact scale stopping at 20% of max (where it's mostly purple)
                // For satellite regions/drone/ACO: full scale to actual max with appropriate transformation
                background:
                  selectedDataSource === "satellite" &&
                  selectedAggregation === "hexagons"
                    ? `linear-gradient(to right,
                      #ffffff 0%,
                      ${kelpColorScale(0.0001)} 2%,
                      ${kelpColorScale(0.0005)} 5%,
                      ${kelpColorScale(0.001)} 10%,
                      ${kelpColorScale(0.005)} 20%,
                      ${kelpColorScale(0.01)} 30%,
                      ${kelpColorScale(0.02)} 40%,
                      ${kelpColorScale(0.05)} 60%,
                      ${kelpColorScale(0.1)} 80%,
                      ${kelpColorScale(0.2)} 100%)`
                    : `linear-gradient(to right,
                      #ffffff 0%,
                      ${kelpColorScale(
                        0.05,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 10%,
                      ${kelpColorScale(
                        0.15,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 20%,
                      ${kelpColorScale(
                        0.25,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 30%,
                      ${kelpColorScale(
                        0.35,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 40%,
                      ${kelpColorScale(
                        0.45,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 50%,
                      ${kelpColorScale(
                        0.55,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 60%,
                      ${kelpColorScale(
                        0.65,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 70%,
                      ${kelpColorScale(
                        0.75,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 80%,
                      ${kelpColorScale(
                        0.85,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 90%,
                      ${kelpColorScale(
                        1,
                        selectedAggregation === "regions"
                          ? "regions"
                          : selectedDataSource
                      )} 100%)`,
                border: "1px solid rgba(0, 0, 0, 0.15)",
                borderRadius: 1,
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
                sx={{
                  position: "absolute",
                  left: 0,
                  fontSize: "0.75rem",
                  fontWeight: 400,
                  letterSpacing: "0.01em",
                }}
              >
                0
              </Typography>

              <Typography
                variant="caption"
                sx={{
                  position: "absolute",
                  left: "50%",
                  transform: "translateX(-50%)",
                  fontSize: "0.75rem",
                  fontWeight: 400,
                  letterSpacing: "0.01em",
                }}
              >
                {getMiddleValue().toLocaleString()}
              </Typography>

              <Typography
                variant="caption"
                sx={{
                  position: "absolute",
                  right: 0,
                  fontSize: "0.75rem",
                  fontWeight: 400,
                  letterSpacing: "0.01em",
                }}
              >
                {showGreaterThan ? ">" : ""}
                {maxValue.toLocaleString()}
              </Typography>
            </Box>
            {/* Add unit label */}
            <Typography
              variant="caption"
              sx={{
                display: "block",
                textAlign: "center",
                mt: 1.5,
                fontSize: "0.75rem",
                color: "text.secondary",
                fontStyle: "italic",
                letterSpacing: "0.01em",
              }}
            >
              (m²)
            </Typography>
          </Box>
        </Box>

        {/* Additional Legend Items */}
        <Box sx={{ display: "flex", gap: 3, mt: 2, justifyContent: "center" }}>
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
              Kelp not observed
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
              Not measured
            </Typography>
          </Box> */}
        </Box>
      </Box>

      <Divider sx={{ my: 2, borderColor: "rgba(0, 0, 0, 0.08)" }} />

      {/* Kelp Extent Background Section - Maintains space but hides content when not satellite, drone, or aco */}
      <Box
        sx={{
          mb: 0,
          minHeight: 40, // Maintain consistent height
          display: "flex",
          alignItems: "center",
          position: "relative",
        }}
      >
        {/* Show when zoomed in enough for ACO or always for satellite/drone */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            position: "absolute",
            opacity:
              selectedDataSource === "satellite" ||
              selectedDataSource === "drone" ||
              (selectedDataSource === "aco" && currentZoom >= 12)
                ? 1
                : 0,
            transition: "opacity 0.3s ease-in-out",
            pointerEvents:
              selectedDataSource === "satellite" ||
              selectedDataSource === "drone" ||
              (selectedDataSource === "aco" && currentZoom >= 12)
                ? "auto"
                : "none",
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginRight: 8 }}
          >
            <polygon
              points="3,5 8,3 16,4 21,7 22,12 19,19 15,21 7,20 2,15 1,9"
              fill="none"
              stroke="#000"
              strokeWidth="1.5"
              opacity="0.6"
            />
          </svg>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: "text.primary",
                letterSpacing: "0.02em",
              }}
            >
              Kelp Extent Boundary
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.6875rem",
                color: "text.secondary",
                fontStyle: "italic",
                display: "block",
                letterSpacing: "0.01em",
                mt: 0.25,
              }}
            >
              {selectedDataSource === "satellite"
                ? "(Extent from 1985 - 2023)"
                : selectedDataSource === "drone"
                ? "(Extent from 2015 - 2024)"
                : selectedDataSource === "aco"
                ? "(Extent from 2020 - 2024)"
                : "(Extent from 1985 - 2023)"}
            </Typography>
          </Box>
        </Box>

        {/* Show zoom message for ACO when not zoomed in enough */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            position: "absolute",
            opacity:
              selectedDataSource === "aco" && currentZoom < 12 ? 1 : 0,
            transition: "opacity 0.3s ease-in-out",
            pointerEvents:
              selectedDataSource === "aco" && currentZoom < 12
                ? "auto"
                : "none",
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, marginRight: 8 }}
          >
            <polygon
              points="3,5 8,3 16,4 21,7 22,12 19,19 15,21 7,20 2,15 1,9"
              fill="none"
              stroke="#000"
              strokeWidth="1.5"
              opacity="0.6"
            />
          </svg>
          <Box>
            <Typography
              variant="subtitle2"
              sx={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: "text.secondary",
                letterSpacing: "0.02em",
              }}
            >
              Zoom to view Kelp Extent Boundary
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default Legend;
