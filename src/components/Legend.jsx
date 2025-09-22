import { Paper, Typography, Box, Divider } from "@mui/material";
import { kelpColorScale } from "../utils/colorScale";

const Legend = ({
  kelpStats,
  topOffset = 30,
  selectedDataSource = "satellite",
}) => {
  // Define cutoff values for each data source
  const getCutoffValue = () => {
    switch (selectedDataSource) {
      case 'drone':
        return Math.min(kelpStats.max * 0.5, 100000); // 50% of max or 100,000 m² for drone
      case 'aco':
        return Math.min(kelpStats.max * 0.5, 200000); // 50% of max or 200,000 m² for ACO
      case 'satellite':
      default:
        return 250000; // 250,000 m² for satellite
    }
  };

  const cutoffValue = getCutoffValue();

  // Get appropriate middle value for legend
  const getMiddleValue = () => {
    const max = kelpStats.max || 1;
    switch (selectedDataSource) {
      case 'drone':
      case 'aco':
        return Math.round(max * 0.1); // 10% of max for drone/ACO
      case 'satellite':
      default:
        return Math.round(Math.min(max * 0.03, cutoffValue * 0.15));
    }
  };

  return (
    <Paper
      elevation={3}
      sx={{
        position: "absolute",
        top: topOffset,
        right: 20,
        zIndex: 1000,
        padding: 2,
        borderRadius: 1.5,
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        backdropFilter: "blur(8px)",
        width: 240,
        height: "fit-content",
        border: "1px solid rgba(0, 0, 0, 0.08)",
      }}
    >
      {/* Kelp Coverage Color Scale */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
          {/* Hexagon shape */}
          <svg
            width="24"
            height="24"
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
            sx={{
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "text.primary",
              letterSpacing: "0.02em",
            }}
          >
            Kelp Area
          </Typography>
        </Box>

        {/* Gradient bar with reversed Viridis scale - compacted */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Box
              sx={{
                width: "100%",
                height: 18,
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
                &gt;{cutoffValue.toLocaleString()}
              </Typography>
            </Box>
            {/* Add unit label */}
            <Typography
              variant="caption"
              sx={{
                display: "block",
                textAlign: "center",
                mt: 2,
                fontSize: "0.6875rem",
                color: "text.secondary",
                fontStyle: "italic",
                letterSpacing: "0.01em",
              }}
            >
              (m²)
            </Typography>
          </Box>
        </Box>
      </Box>

      <Divider sx={{ my: 1.5, borderColor: "rgba(0, 0, 0, 0.08)" }} />

      {/* Kelp Extent Background Section - Maintains space but hides content when not satellite */}
      <Box
        sx={{
          mb: 0,
          minHeight: 40, // Maintain consistent height
          display: "flex",
          alignItems: "center",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            opacity: selectedDataSource === "satellite" ? 1 : 0,
            transition: "opacity 0.3s ease-in-out",
            pointerEvents: selectedDataSource === "satellite" ? "auto" : "none",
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
              (Extent from 1985 - 2024)
            </Typography>
          </Box>
        </Box>
      </Box>
    </Paper>
  );
};

export default Legend;
