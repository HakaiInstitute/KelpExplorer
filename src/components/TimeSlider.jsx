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
  overallMaxKelp, // Add this prop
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

    // Add a small delay to ensure layers are loaded
    const updateMapLayers = () => {
      // Update hexagon fill based on selected year
      if (map.getLayer("kelp-hexagons-fill")) {
        // Update the fill color expression to use the selected year's data
        const yearKey = `nKelp_Sum_${selectedYear}`;

        // Create dynamic color steps based on the overall maximum
        const colorSteps = [];
        colorSteps.push("#ffffff"); // Start with white for 0

        if (overallMaxKelp && overallMaxKelp > 0) {
          for (let i = 1; i <= 10; i++) {
            const threshold = Math.round((overallMaxKelp * i) / 10);
            colorSteps.push(threshold);
            colorSteps.push(d3.interpolateGreens(i / 10));
          }
        } else {
          // Fallback to default scale if max not available yet
          for (let i = 1; i <= 10; i++) {
            colorSteps.push(i * 100);
            colorSteps.push(d3.interpolateGreens(i / 10));
          }
        }

        map.setPaintProperty("kelp-hexagons-fill", "fill-color", [
          "step",
          ["get", yearKey],
          ...colorSteps,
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

        console.log(
          `Updating drone polygons for year ${selectedYear}, sites with data:`,
          Array.from(sitesWithData)
        );

        // Update fill opacity - 0 for no data (outline only), 0.3 for has data
        map.setPaintProperty("drone-polygons-fill", "fill-opacity", [
          "case",
          ["in", ["get", "siteName"], ["literal", Array.from(sitesWithData)]],
          0.0, // Has data for this year
          0, // No data for this year - outline only
        ]);

        // Update outline to show dashed style for sites without data
        map.setPaintProperty("drone-polygons-outline", "line-dasharray", [
          "case",
          ["in", ["get", "siteName"], ["literal", Array.from(sitesWithData)]],
          ["literal", [1, 0]], // Solid line for sites with data
          ["literal", [1, 0]], // Dashed line for sites without data
        ]);
      }
    };

    // Try to update immediately
    updateMapLayers();

    // Also try with a delay in case layers aren't ready yet
    const timeout = setTimeout(updateMapLayers, 500);

    return () => clearTimeout(timeout);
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

  // Custom marks for the slider - show labels every 5 years
  const marks = [
    { value: 1985, label: "1985" },
    { value: 1990, label: "1990" },
    { value: 1995, label: "1995" },
    { value: 2000, label: "2000" },
    { value: 2005, label: "2005" },
    { value: 2010, label: "2010" },
    { value: 2015, label: "2015" },
    { value: 2020, label: "2020" },
    { value: 2024, label: "2024" },
  ];

  function getAriaValueText(value) {
    return `Year ${value}`;
  }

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
          <Tooltip title={isPlaying ? "Pause" : "Play animation"}>
            <IconButton size="small" onClick={handlePlayPause} color="primary">
              {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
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
            aria-label="Year selection"
            value={selectedYear}
            onChange={handleYearChange}
            getAriaValueText={getAriaValueText}
            min={minYear}
            max={maxYear}
            step={1}
            marks={marks}
            valueLabelDisplay="auto"
            sx={{
              "& .MuiSlider-track": {
                display: "none",  // Hide the filled track
              },
              "& .MuiSlider-rail": {
                background: "linear-gradient(90deg, #667eea 0%, #22c55e 100%)",
                opacity: 1,  // Full opacity for the rail
                height: 8,
              },
              "& .MuiSlider-thumb": {
                backgroundColor: "#fff",
                border: "2px solid currentColor",
                "&:hover": {
                  boxShadow: "0 0 0 8px rgba(102, 126, 234, 0.16)",
                },
              },
              "& .MuiSlider-mark": {
                display: "none",  // Hide the mark dots
              },
              "& .MuiSlider-markLabel": {
                fontSize: "0.7rem",
                color: "text.secondary",  // Consistent color for all labels
                "&.MuiSlider-markLabelActive": {
                  color: "text.secondary",  // Keep same color when active
                },
              },
            }}
          />
        </Box>

        {/* Data availability indicator */}
      </Box>

      {/* Legend for temporal data */}
    </Paper>
  );
};

export default TimeSlider;
