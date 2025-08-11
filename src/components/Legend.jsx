import { interpolateBuGn } from "d3-scale-chromatic";
import { Paper, Typography, Box, Divider } from "@mui/material";

const Legend = ({ mapLoaded, kelpStats }) => {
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
      }}
    >
      <Typography
        variant="h6"
        sx={{ mb: 1.5, fontSize: "1rem", fontWeight: 600 }}
      >
        Kelp Count (2024)
      </Typography>

      {/* Color scale info */}
      {/* <Box sx={{ mb: 2, fontSize: "0.75rem", color: "text.secondary" }}>
        <Typography variant="caption" display="block">
          0 = White (no kelp)
        </Typography>
        <Typography variant="caption" display="block">
          1-50 = Light blue-greens
        </Typography>
        <Typography variant="caption" display="block">
          50-150 = Medium blue-greens
        </Typography>
        <Typography variant="caption" display="block">
          150-250 = Dark greens
        </Typography>
        <Typography variant="caption" display="block">
          &gt; 250 = Darkest greens
        </Typography>
      </Box> */}

      {/* Gradient bar with hexagon */}
      <Box sx={{ mb: 1.5, display: "flex", alignItems: "center", gap: 1 }}>
        {/* Hexagon shape - small with flat top */}
        <svg
          width="38"
          height="38"
          viewBox="0 0 20 20"
          style={{ flexShrink: 0 }}
        >
          <polygon
            points="5,10 8,5 12,5 15,10 12,15 8,15"
            fill={interpolateBuGn(0.6)}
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
              background: `linear-gradient(to right, #ffffff, ${interpolateBuGn(
                0.1
              )} 10%, ${interpolateBuGn(0.2)} 20%, ${interpolateBuGn(
                0.3
              )} 30%, ${interpolateBuGn(0.4)} 40%, ${interpolateBuGn(
                0.5
              )} 50%, ${interpolateBuGn(0.6)} 60%, ${interpolateBuGn(
                0.7
              )} 70%, ${interpolateBuGn(0.8)} 80%, ${interpolateBuGn(
                0.9
              )} 90%, ${interpolateBuGn(1.0)})`,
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
            <Typography variant="caption">{kelpStats.min}</Typography>
            <Typography variant="caption">{kelpStats.max}</Typography>
          </Box>
        </Box>
      </Box>

      <Typography
        variant="caption"
        sx={{
          display: "block",
          mt: 1,
          color: "text.secondary",
          fontStyle: "italic",
        }}
      >
        {/* Hover over areas for details */}
      </Typography>

      <Divider sx={{ my: 2 }} />

      {/* Drone polygon indicator */}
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
        <Typography variant="body2" sx={{ color: "text.primary" }}>
          Drone Survey Areas
        </Typography>
      </Box>
    </Paper>
  );
};

export default Legend;
