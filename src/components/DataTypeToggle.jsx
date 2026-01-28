/* eslint-disable react/prop-types */
import { Box, Button, Typography, Tooltip } from "@mui/material";
import { useState, useImperativeHandle, forwardRef } from "react";

const DataTypeToggle = forwardRef(({ onLayerVisibilityChange }, ref) => {
  const [selectedLayer, setSelectedLayer] = useState("satellite");

  // Expose methods to parent component
  useImperativeHandle(ref, () => ({
    getSelectedLayer: () => selectedLayer,
    setSelectedLayer: (layer) => handleLayerChange(layer),
  }));

  const handleLayerChange = (newLayer) => {
    setSelectedLayer(newLayer);

    // Call the callback to notify parent with complete visibility state
    setTimeout(() => {
      const newVisibility = {
        satellite: newLayer === "satellite",
        drone: newLayer === "drone",
        aco: newLayer === "aco",
        sentinel: newLayer === "sentinel",
      };

      // Send the complete state in one call
      onLayerVisibilityChange?.(newVisibility);
    }, 100);
  };

  const dataSourceOptions = [
    {
      key: "satellite",
      label: "Landsat",
      tooltip: "Satellite imagery",
    },
    {
      key: "sentinel",
      label: "Sentinel",
      tooltip: "Sentinel satellite imagery",
    },
    {
      key: "aco",
      label: "Aircraft",
      tooltip: "Aircraft imagery",
    },
    {
      key: "drone",
      label: "Drone",
      tooltip: "Drone imagery",
    },
  ];

  return (
    <Box
      sx={{
        padding: 0,
        width: "100%",
        margin: 0,
      }}
    >
      {/* Title - Grey box style from elviz */}
      <Box
        sx={{
          backgroundColor: "rgba(0, 0, 0, 0.05)",
          padding: "4px 12px",
          marginBottom: "12px",
          marginLeft: "-4px",
          marginRight: "-4px",
          marginTop: "-8px",
          height: "32px",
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
          Data Source
        </Typography>
      </Box>

      {/* Segmented Control - Pill Style */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          backgroundColor: "rgba(0, 0, 0, 0.06)",
          borderRadius: "22px",
          padding: "4px",
          marginBottom: "0px",
        }}
      >
        {dataSourceOptions.map((option) => (
          <Tooltip key={option.key} title={option.tooltip} arrow>
            <Button
              onClick={() => handleLayerChange(option.key)}
              sx={{
                flex: 1,
                py: 0.75,
                px: 1.5,
                fontWeight: selectedLayer === option.key ? 600 : 400,
                fontSize: "0.8125rem",
                letterSpacing: "0.01em",
                textTransform: "none",
                backgroundColor:
                  selectedLayer === option.key ? "white" : "transparent",
                color:
                  selectedLayer === option.key
                    ? "primary.main"
                    : "text.secondary",
                border: "none",
                borderRadius: "18px",
                minHeight: 32,
                minWidth: 0,
                justifyContent: "center",
                boxShadow:
                  selectedLayer === option.key
                    ? "0 1px 3px rgba(0, 0, 0, 0.12)"
                    : "none",
                transition: "all 0.2s ease-in-out",
                "&:hover": {
                  backgroundColor:
                    selectedLayer === option.key
                      ? "white"
                      : "rgba(255, 255, 255, 0.5)",
                },
              }}
            >
              {option.label}
            </Button>
          </Tooltip>
        ))}
      </Box>
    </Box>
  );
});

DataTypeToggle.displayName = "DataTypeToggle";

export default DataTypeToggle;
