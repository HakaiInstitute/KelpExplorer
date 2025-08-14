import { useState, useEffect } from "react";
import {
  Box,
  Slider,
  Typography,
  IconButton,
  Paper,
  Tooltip,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import SkipPreviousIcon from "@mui/icons-material/SkipPrevious";
import SkipNextIcon from "@mui/icons-material/SkipNext";
import * as d3 from "d3";

const TimeSlider = ({
  mapRef,
  droneKelpData,
  selectedYear,
  setSelectedYear,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [availableDroneYears, setAvailableDroneYears] = useState(new Set());

  // Year range for the slider (matching your hexagon data range)
  const minYear = 1985;
  const maxYear = 2024;

  // Extract years that have drone data
  useEffect(() => {
    if (droneKelpData) {
      const years = new Set(droneKelpData.map((d) => d.year));
      setAvailableDroneYears(years);
    }
  }, [droneKelpData]);

  // Update map visualization when year changes
  useEffect(() => {
    if (!mapRef?.current) return;

    const map = mapRef.current;

    // Update hexagon fill based on selected year
    if (map.getLayer("kelp-hexagons-fill")) {
      // Update the fill color expression to use the selected year's data
      const yearKey = `nKelp_Sum_${selectedYear}`;

      // Use d3.interpolateGreens for consistent green color scale
      map.setPaintProperty("kelp-hexagons-fill", "fill-color", [
        "step",
        ["get", yearKey],
        "#ffffff", // 0 - white (no kelp)
        1,
        d3.interpolateGreens(0.1), // 1+ pixels
        10,
        d3.interpolateGreens(0.2), // 10+ pixels
        25,
        d3.interpolateGreens(0.3), // 25+ pixels
        50,
        d3.interpolateGreens(0.4), // 50+ pixels
        75,
        d3.interpolateGreens(0.5), // 75+ pixels
        100,
        d3.interpolateGreens(0.6), // 100+ pixels
        150,
        d3.interpolateGreens(0.7), // 150+ pixels
        200,
        d3.interpolateGreens(0.8), // 200+ pixels
        250,
        d3.interpolateGreens(0.9), // 250+ pixels
        300,
        d3.interpolateGreens(1.0), // 300+ pixels (darkest)
      ]);
    }

    // Update drone polygons based on whether they have data for this year
    if (map.getLayer("drone-polygons-fill")) {
      // Get all drone sites that have data for the selected year
      const sitesWithData = new Set(
        droneKelpData
          ?.filter((d) => d.year === selectedYear)
          .map((d) => d.siteName) || []
      );

      // Update fill opacity - 0 for no data (outline only), 0.3 for has data
      map.setPaintProperty("drone-polygons-fill", "fill-opacity", [
        "case",
        ["in", ["get", "siteName"], ["literal", Array.from(sitesWithData)]],
        0.3, // Has data for this year
        0, // No data for this year - outline only
      ]);

      // Update outline to show different styles
      map.setPaintProperty("drone-polygons-outline", "line-dasharray", [
        "case",
        ["in", ["get", "siteName"], ["literal", Array.from(sitesWithData)]],
        ["literal", [1, 0]], // Solid line for sites with data
        ["literal", [1, 0]], // Dashed line for sites without data
      ]);

      // Update outline opacity
      map.setPaintProperty("drone-polygons-outline", "line-opacity", [
        "case",
        ["in", ["get", "siteName"], ["literal", Array.from(sitesWithData)]],
        1, // Full opacity for sites with data
        0.5, // Reduced opacity for sites without data
      ]);
    }
  }, [selectedYear, mapRef, droneKelpData]);

  // Auto-play functionality
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setSelectedYear((prev) => {
        if (prev >= maxYear) {
          setIsPlaying(false);
          return minYear;
        }
        return prev + 1;
      });
    }, 500); // Change year every 500ms

    return () => clearInterval(interval);
  }, [isPlaying, maxYear, minYear, setSelectedYear]);

  const handleYearChange = (event, newValue) => {
    setSelectedYear(newValue);
    setIsPlaying(false);
  };

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handlePrevious = () => {
    setSelectedYear(Math.max(minYear, selectedYear - 1));
    setIsPlaying(false);
  };

  const handleNext = () => {
    setSelectedYear(Math.min(maxYear, selectedYear + 1));
    setIsPlaying(false);
  };

  // Custom marks for the slider to show where drone data exists
  const marks = Array.from(availableDroneYears).map((year) => ({
    value: year,
    label: null, // We'll show these as dots
  }));

  return (
    <Paper
      elevation={4}
      sx={{
        position: "absolute",
        bottom: 20,
        left: "50%",
        transform: "translateX(-50%)",
        padding: 2,
        borderRadius: 2,
        background: "linear-gradient(to bottom, #ffffff, #fafafa)",
        width: "90%",
        maxWidth: 600,
        zIndex: 1000,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        {/* Play controls */}
        <Box sx={{ display: "flex", gap: 0.5 }}>
          <Tooltip title="Previous year">
            <IconButton
              size="small"
              onClick={handlePrevious}
              disabled={selectedYear === minYear}
            >
              <SkipPreviousIcon />
            </IconButton>
          </Tooltip>

          <Tooltip title={isPlaying ? "Pause" : "Play animation"}>
            <IconButton size="small" onClick={handlePlayPause} color="primary">
              {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
            </IconButton>
          </Tooltip>

          <Tooltip title="Next year">
            <IconButton
              size="small"
              onClick={handleNext}
              disabled={selectedYear === maxYear}
            >
              <SkipNextIcon />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Year display */}
        <Typography
          variant="h6"
          sx={{
            minWidth: 60,
            fontWeight: 600,
            color: "primary.main",
          }}
        >
          {selectedYear}
        </Typography>

        {/* Slider */}
        <Box sx={{ flex: 1, px: 2 }}>
          <Slider
            value={selectedYear}
            onChange={handleYearChange}
            min={minYear}
            max={maxYear}
            step={1}
            marks={marks}
            valueLabelDisplay="auto"
            sx={{
              "& .MuiSlider-mark": {
                backgroundColor: "#ff6b35",
                height: 8,
                width: 8,
                borderRadius: "50%",
                transform: "translateX(-50%) translateY(-50%)",
              },
              "& .MuiSlider-track": {
                background: "linear-gradient(90deg, #667eea 0%, #22c55e 100%)",
              },
              "& .MuiSlider-thumb": {
                backgroundColor: "#fff",
                border: "2px solid currentColor",
                "&:hover": {
                  boxShadow: "0 0 0 8px rgba(102, 126, 234, 0.16)",
                },
              },
            }}
          />
        </Box>

        {/* Data availability indicator */}
        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 100 }}
        >
          <Typography variant="caption" color="text.secondary">
            Data:
          </Typography>
          <Box sx={{ display: "flex", gap: 0.5 }}>
            <Tooltip title="Landsat data available">
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  background:
                    "linear-gradient(135deg, #667eea 0%, #22c55e 100%)",
                }}
              />
            </Tooltip>
            {availableDroneYears.has(selectedYear) && (
              <Tooltip title="Drone data available">
                <Box
                  sx={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    backgroundColor: "#ff6b35",
                  }}
                />
              </Tooltip>
            )}
          </Box>
        </Box>
      </Box>

      {/* Legend for temporal data */}
      <Box
        sx={{
          mt: 1.5,
          pt: 1.5,
          borderTop: 1,
          borderColor: "divider",
          display: "flex",
          justifyContent: "center",
          gap: 3,
          fontSize: "0.75rem",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Box
            sx={{
              width: 20,
              height: 12,
              backgroundColor: "#ff6b35",
              opacity: 0.3,
              border: "2px solid #ff6b35",
            }}
          />
          <Typography variant="caption">Drone data (current year)</Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Box
            sx={{
              width: 20,
              height: 12,
              backgroundColor: "transparent",
              border: "2px solid #ff6b35",
              opacity: 0.5,
            }}
          />
          <Typography variant="caption">
            No drone data (historical site)
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
};

export default TimeSlider;
