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
  overallMaxKelp,
  selectedDataSource, // Add this prop
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [availableDroneYears, setAvailableDroneYears] = useState(new Set());

  // Dynamic year range based on selected data source
  const getYearRange = () => {
    switch (selectedDataSource) {
      case 'drone':
        return { minYear: 2015, maxYear: 2025 };
      case 'aco':
        return { minYear: 2020, maxYear: 2024 };
      case 'sentinel':
        return { minYear: 2020, maxYear: 2024 };
      case 'satellite':
      case 'region':
      default:
        return { minYear: 1985, maxYear: 2023 };
    }
  };

  const { minYear, maxYear } = getYearRange();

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
          droneData.features.forEach((feature) => {
            const props = feature.properties;
            let totalKelpM2 = 0;
            let hasData = false;

            // Sum all species for the selected year (values in m²)
            const macroKey = `nKelp_Sum_${selectedYear}_Macro`;
            const nereoKey = `nKelp_Sum_${selectedYear}_Nereo`;
            const mixedKey = `nKelp_Sum_${selectedYear}_Mixed`;

            if (props[macroKey] !== undefined && props[macroKey] !== null) {
              totalKelpM2 += props[macroKey];
              hasData = true;
            }
            if (props[nereoKey] !== undefined && props[nereoKey] !== null) {
              totalKelpM2 += props[nereoKey];
              hasData = true;
            }
            if (props[mixedKey] !== undefined && props[mixedKey] !== null) {
              totalKelpM2 += props[mixedKey];
              hasData = true;
            }

            // Convert to pixels for color scale and store
            // If no data exists, set to null; otherwise use total (even if 0)
            const totalKelpPixels = hasData ? totalKelpM2 / 900 : null;
            props[`totalKelp_${selectedYear}`] = totalKelpPixels;

            if (
              totalKelpPixels !== null &&
              totalKelpPixels > droneMaxKelpPixels
            ) {
              droneMaxKelpPixels = totalKelpPixels;
            }
          });

          // Update the source with modified data
          source.setData(droneData);

          // Create new color scale for drone data using pixel counts
          if (droneMaxKelpPixels > 0) {
            const droneColorSteps = createColorSteps(
              droneMaxKelpPixels,
              "drone"
            );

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
          acoData.features.forEach((feature) => {
            const props = feature.properties;
            let totalKelpM2 = 0;
            let hasData = false;

            // Sum all species for the selected year (values in m²)
            const macroKey = `nKelp_Sum_${selectedYear}_Macro`;
            const nereoKey = `nKelp_Sum_${selectedYear}_Nereo`;

            if (props[macroKey] !== undefined && props[macroKey] !== null) {
              totalKelpM2 += props[macroKey];
              hasData = true;
            }
            if (props[nereoKey] !== undefined && props[nereoKey] !== null) {
              totalKelpM2 += props[nereoKey];
              hasData = true;
            }

            // Convert to pixels for color scale and store
            // If no data exists, set to null; otherwise use total (even if 0)
            const totalKelpPixels = hasData ? totalKelpM2 / 900 : null;
            props[`totalKelp_${selectedYear}`] = totalKelpPixels;

            if (
              totalKelpPixels !== null &&
              totalKelpPixels > acoMaxKelpPixels
            ) {
              acoMaxKelpPixels = totalKelpPixels;
            }
          });

          // Update the source with modified data
          acoSource.setData(acoData);

          // Create new color scale for ACO data using pixel counts
          if (acoMaxKelpPixels > 0) {
            const acoColorSteps = createColorSteps(acoMaxKelpPixels, "aco");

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

    // Update map layers
    updateMapLayers();
  }, [selectedYear, mapRef, droneKelpData, overallMaxKelp, selectedDataSource]);

  // Constrain selected year when data source changes
  useEffect(() => {
    if (selectedYear < minYear || selectedYear > maxYear) {
      // Smoothly transition to a valid year
      setSelectedYear(Math.max(minYear, Math.min(maxYear, selectedYear)));
    }
  }, [selectedDataSource, minYear, maxYear, selectedYear, setSelectedYear]);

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
    // Ensure the value stays within the allowed range
    const constrainedValue = Math.max(minYear, Math.min(maxYear, newValue));
    setSelectedYear(constrainedValue);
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

  // Dynamic marks based on selected data source
  const getMarks = () => {
    switch (selectedDataSource) {
      case 'drone':
        return [
          { value: 2015, label: "2015" },
          { value: 2017, label: "2017" },
          { value: 2019, label: "2019" },
          { value: 2021, label: "2021" },
          { value: 2023, label: "2023" },
          { value: 2025, label: "2025" },
        ];
      case 'aco':
      case 'sentinel':
        return [
          { value: 2020, label: "2020" },
          { value: 2021, label: "2021" },
          { value: 2022, label: "2022" },
          { value: 2023, label: "2023" },
          { value: 2024, label: "2024" },
        ];
      case 'satellite':
      case 'region':
      default:
        return [
          { value: 1985, label: "1985" },
          { value: 1990, label: "1990" },
          { value: 1995, label: "1995" },
          { value: 2000, label: "2000" },
          { value: 2005, label: "2005" },
          { value: 2010, label: "2010" },
          { value: 2015, label: "2015" },
          { value: 2020, label: "2020" },
          { value: 2023, label: "2023" },
        ];
    }
  };

  const marks = getMarks();

  function getAriaValueText(value) {
    return `Year ${value}`;
  }

  return (
    <Paper
      elevation={4}
      sx={{
        position: "absolute",
        bottom: 6,
        left: "50%",
        transform: "translateX(-50%)",
        padding: "1px 6px",
        borderRadius: 2,
        background: "linear-gradient(to bottom, #ffffff, #fafafa)",
        width: "90%",
        maxWidth: 700,
        zIndex: 1000,
      }}
    >
      {/* Time range indicator - centered above slider */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          mt: 0.5,
          mb: -0.5,
        }}
      >
        <Box
          sx={{
            px: 1.5,
            py: 0.25,
            borderRadius: 1,
            bgcolor: "rgba(0, 0, 0, 0.04)",
            border: "1px solid rgba(0, 0, 0, 0.08)",
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.75rem",
              fontWeight: 500,
              color: "text.secondary",
            }}
          >
            {minYear} – {maxYear}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        {/* Play controls and Year display stacked vertically */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            minWidth: 60,
            mb: 1,
          }}
        >
          <Tooltip title={isPlaying ? "Pause" : "Play animation"}>
            <IconButton
              size="small"
              onClick={handlePlayPause}
              color="primary"
              sx={{ mb: 0.1, ml: 2 }}
            >
              {isPlaying ? (
                <PauseIcon fontSize="large" />
              ) : (
                <PlayArrowIcon fontSize="large" />
              )}
            </IconButton>
          </Tooltip>
        </Box>

        {/* Slider */}
        <Box
          sx={{
            flex: 1,
            pl: (() => {
              const n = maxYear - minYear + 1;
              // Band scale with padding 0.1: step = width / (n + 0.2)
              // Offset to first bar center = step / 2 = width / (2 * (n + 0.2))
              const paddingPercent = (100 / (2 * (n + 0.2)));
              return `calc(8px + ${paddingPercent}%)`;
            })(),
            pr: (() => {
              const n = maxYear - minYear + 1;
              const paddingPercent = (100 / (2 * (n + 0.2)));
              return `calc(16px + ${paddingPercent}%)`;
            })(),
            transition: 'padding-left 0.3s ease-in-out, padding-right 0.3s ease-in-out',
          }}
        >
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
              transition: 'all 0.3s ease-in-out',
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
                transition: 'opacity 0.3s ease-in-out',
                "&.MuiSlider-markLabelActive": {
                  color: "text.secondary", // Keep same color when active
                },
              },
            }}
          />
        </Box>
      </Box>

      {/* Legend for temporal data */}
    </Paper>
  );
};

export default TimeSlider;
