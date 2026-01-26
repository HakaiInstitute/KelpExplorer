/* eslint-disable react/prop-types */
import { Box, Button, Typography, Paper, Tooltip } from "@mui/material";
import { useState, useImperativeHandle, forwardRef } from "react";
import { TbPlaneInflight, TbDrone, TbSatellite } from "react-icons/tb";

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
      icon: <TbSatellite />,
    },
    {
      key: "sentinel",
      label: "Sentinel",
      tooltip: "Sentinel satellite imagery",
      icon: <TbSatellite />,
    },
    {
      key: "aco",
      label: "Aircraft",
      tooltip: "Aircraft imagery",
      icon: <TbPlaneInflight />,
    },
    {
      key: "drone",
      label: "Drone",
      tooltip: "Drone imagery",
      icon: <TbDrone />,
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
          marginBottom: "8px",
          marginLeft: "-4px",
          marginRight: "-4px",
          marginTop: "-4px",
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

      {/* Button Group - Horizontal Layout */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          gap: 0.5,
        }}
      >
        {dataSourceOptions.map((option) => (
          <Tooltip
            key={option.key}
            title={
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                {option.tooltip} {option.icon}
              </Box>
            }
            arrow
          >
            <Button
              onClick={() => handleLayerChange(option.key)}
              variant={selectedLayer === option.key ? "contained" : "outlined"}
              sx={{
                flex: 1,
                py: 0.75,
                px: 1,
                fontWeight: selectedLayer === option.key ? 600 : 400,
                fontSize: "0.8125rem",
                letterSpacing: "0.01em",
                textTransform: "none",
                backgroundColor:
                  selectedLayer === option.key ? "primary.main" : "transparent",
                color: selectedLayer === option.key ? "white" : "text.primary",
                border:
                  selectedLayer === option.key
                    ? "1px solid transparent"
                    : "1px solid rgba(0, 0, 0, 0.15)",
                borderRadius: 1,
                minHeight: 32,
                minWidth: 0,
                justifyContent: "center",
                boxShadow:
                  selectedLayer === option.key
                    ? "0 2px 8px rgba(25, 118, 210, 0.25)"
                    : "none",
                transition: "all 0.2s ease-in-out",
                "&:hover": {
                  backgroundColor:
                    selectedLayer === option.key
                      ? "primary.dark"
                      : "rgba(25, 118, 210, 0.04)",
                  borderColor:
                    selectedLayer === option.key
                      ? "transparent"
                      : "primary.main",
                  transform: "translateY(-1px)",
                  boxShadow:
                    selectedLayer === option.key
                      ? "0 3px 12px rgba(25, 118, 210, 0.3)"
                      : "0 2px 6px rgba(0, 0, 0, 0.08)",
                },
                "&:active": {
                  transform: "translateY(0px)",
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
