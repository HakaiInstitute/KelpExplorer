import { useState } from "react";
import {
  Box,
  Paper,
  Typography,
  IconButton,
  CircularProgress,
  Divider,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import AOIDataSection from "./AOIDataSection";

/* eslint-disable react/prop-types */
const AOIRightPanel = ({
  isOpen,
  onClose,
  aoiAnalysis,
  aoiLoading,
  aoiGeojson,
  selectedYear,
}) => {
  const [aoiLandsatTrendInfo, setAoiLandsatTrendInfo] = useState(null);
  const [aoiSentinelTrendInfo, setAoiSentinelTrendInfo] = useState(null);
  const [aoiDroneTrendInfo, setAoiDroneTrendInfo] = useState(null);
  const [aoiAcoTrendInfo, setAoiAcoTrendInfo] = useState(null);

  return (
    <Box
      sx={{
        position: "fixed",
        top: 50,
        right: isOpen ? 0 : -620,
        width: 600,
        height: "calc(100vh - 50px)",
        zIndex: 1001,
        transition: "right 0.3s ease-in-out",
        pointerEvents: isOpen ? "auto" : "none",
      }}
    >
      <Paper
        elevation={8}
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          borderRadius: 0,
          borderTopLeftRadius: 8,
          borderBottomLeftRadius: 8,
          overflow: "hidden",
          background: "linear-gradient(to bottom, #ffffff, #fafafa)",
        }}
      >
        {/* Header */}
        <Box
          sx={{
            padding: "12px 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
            flexShrink: 0,
          }}
        >
          <Typography
            variant="h6"
            sx={{ fontWeight: 600, fontSize: "0.95rem", color: "#1f2937" }}
          >
            Area of Interest
          </Typography>
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Scrollable content */}
        <Box sx={{ flex: 1, overflowY: "auto", padding: 1.5 }}>
          {aoiLoading ? (
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                py: 4,
              }}
            >
              <CircularProgress size={32} />
              <Typography
                variant="body2"
                sx={{ ml: 2, color: "text.secondary" }}
              >
                Analyzing hexagons...
              </Typography>
            </Box>
          ) : aoiAnalysis ? (
            <>
              <AOIDataSection
                title="Landsat Satellite"
                yearRange="1985–2023"
                data={aoiAnalysis.landsat}
                dataType="landsat"
                selectedYear={selectedYear}
                onTrendInfoChange={setAoiLandsatTrendInfo}
                trendInfo={aoiLandsatTrendInfo}
                aoiGeojson={aoiGeojson}
              />

              <Divider sx={{ my: 1.5 }} />

              <AOIDataSection
                title="Sentinel-2 Satellite"
                yearRange="2020–2024"
                data={aoiAnalysis.sentinel}
                dataType="sentinel"
                selectedYear={selectedYear}
                onTrendInfoChange={setAoiSentinelTrendInfo}
                trendInfo={aoiSentinelTrendInfo}
                aoiGeojson={aoiGeojson}
              />

              <Divider sx={{ my: 1.5 }} />

              <AOIDataSection
                title="Drone Survey"
                yearRange="2015–2025"
                data={aoiAnalysis.drone}
                dataType="drone"
                selectedYear={selectedYear}
                onTrendInfoChange={setAoiDroneTrendInfo}
                trendInfo={aoiDroneTrendInfo}
                aoiGeojson={aoiGeojson}
              />

              <Divider sx={{ my: 1.5 }} />

              <AOIDataSection
                title="Aircraft Survey"
                yearRange="2020–2024"
                data={aoiAnalysis.aco}
                dataType="aco"
                selectedYear={selectedYear}
                onTrendInfoChange={setAoiAcoTrendInfo}
                trendInfo={aoiAcoTrendInfo}
                aoiGeojson={aoiGeojson}
              />
            </>
          ) : (
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                textAlign: "center",
                py: 3,
              }}
            >
              Upload or draw a polygon to analyze kelp data in the area.
            </Typography>
          )}
        </Box>
      </Paper>
    </Box>
  );
};

export default AOIRightPanel;
