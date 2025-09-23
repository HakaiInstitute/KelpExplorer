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
import { createColorSteps } from "../utils/colorScale";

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

        // Create color steps using the utility function
        const colorSteps = createColorSteps(overallMaxKelp);

        map.setPaintProperty("kelp-hexagons-fill", "fill-color", [
          "step",
          ["get", yearKey],
          ...colorSteps,
        ]);
      }

      // Update drone hexagons based on selected year
      if (map.getLayer("drone-hexagons-fill")) {
        // Get the source data to update total kelp values
        const source = map.getSource("drone-hexagons");
        if (source && source._data) {
          const droneData = source._data;
          
          // Calculate total kelp for each feature for the selected year
          let droneMaxKelpPixels = 0;
          droneData.features.forEach(feature => {
            const props = feature.properties;
            let totalKelpM2 = 0;
            
            // Sum all species for the selected year (values in m²)
            const macroKey = `nKelp_Sum_${selectedYear}_Macro`;
            const nereoKey = `nKelp_Sum_${selectedYear}_Nereo`;
            const mixedKey = `nKelp_Sum_${selectedYear}_Mixed`;
            
            if (props[macroKey] !== undefined && props[macroKey] !== null) {
              totalKelpM2 += props[macroKey];
            }
            if (props[nereoKey] !== undefined && props[nereoKey] !== null) {
              totalKelpM2 += props[nereoKey];
            }
            if (props[mixedKey] !== undefined && props[mixedKey] !== null) {
              totalKelpM2 += props[mixedKey];
            }
            
            // Convert to pixels for color scale and store
            const totalKelpPixels = totalKelpM2 / 900;
            props[`totalKelp_${selectedYear}`] = totalKelpPixels;
            
            if (totalKelpPixels > droneMaxKelpPixels) {
              droneMaxKelpPixels = totalKelpPixels;
            }
          });
          
          // Update the source with modified data
          source.setData(droneData);
          
          // Create new color scale for drone data using pixel counts
          if (droneMaxKelpPixels > 0) {
            const droneColorSteps = createColorSteps(droneMaxKelpPixels, 'drone');
            
            // Update the drone layer color based on the selected year's total
            map.setPaintProperty("drone-hexagons-fill", "fill-color", [
              "step",
              ["get", `totalKelp_${selectedYear}`],
              ...droneColorSteps,
            ]);
          }
        }
      }

      // Update ACO hexagons based on selected year
      if (map.getLayer("aco-hexagons-fill")) {
        // Get the source data to update total kelp values
        const acoSource = map.getSource("aco-hexagons");
        if (acoSource && acoSource._data) {
          const acoData = acoSource._data;
          
          // Calculate total kelp for each feature for the selected year
          let acoMaxKelpPixels = 0;
          acoData.features.forEach(feature => {
            const props = feature.properties;
            let totalKelpM2 = 0;
            
            // Sum all species for the selected year (values in m²)
            const macroKey = `nKelp_Sum_${selectedYear}_Macro`;
            const nereoKey = `nKelp_Sum_${selectedYear}_Nereo`;
            
            if (props[macroKey] !== undefined && props[macroKey] !== null) {
              totalKelpM2 += props[macroKey];
            }
            if (props[nereoKey] !== undefined && props[nereoKey] !== null) {
              totalKelpM2 += props[nereoKey];
            }
            
            // Convert to pixels for color scale and store
            const totalKelpPixels = totalKelpM2 / 900;
            props[`totalKelp_${selectedYear}`] = totalKelpPixels;
            
            if (totalKelpPixels > acoMaxKelpPixels) {
              acoMaxKelpPixels = totalKelpPixels;
            }
          });
          
          // Update the source with modified data
          acoSource.setData(acoData);
          
          // Create new color scale for ACO data using pixel counts
          if (acoMaxKelpPixels > 0) {
            const acoColorSteps = createColorSteps(acoMaxKelpPixels, 'aco');
            
            // Update the ACO layer color based on the selected year's total
            map.setPaintProperty("aco-hexagons-fill", "fill-color", [
              "step",
              ["get", `totalKelp_${selectedYear}`],
              ...acoColorSteps,
            ]);
          }
        }
      }
    };

    // Try to update immediately
    updateMapLayers();

    // Also try with a delay in case layers aren't ready yet
    const timeout = setTimeout(updateMapLayers, 500);

    return () => clearTimeout(timeout);
  }, [selectedYear, mapRef, droneKelpData, overallMaxKelp]); // Include overallMaxKelp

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
                display: "none", // Hide the filled track
              },

              "& .MuiSlider-thumb": {
                backgroundColor: "#fff",
                border: "2px solid currentColor",
                "&:hover": {
                  boxShadow: "0 0 0 8px rgba(102, 126, 234, 0.16)",
                },
              },
              "& .MuiSlider-mark": {
                display: "none", // Hide the mark dots
              },
              "& .MuiSlider-markLabel": {
                fontSize: "0.7rem",
                color: "text.secondary", // Consistent color for all labels
                "&.MuiSlider-markLabelActive": {
                  color: "text.secondary", // Keep same color when active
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
