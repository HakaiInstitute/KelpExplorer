/* eslint-disable react/prop-types */
import { Box, Button, Typography, Paper, Tooltip } from "@mui/material";
import { useState, useImperativeHandle, forwardRef } from "react";

const DataAggregationToggle = forwardRef(({ onAggregationChange }, ref) => {
  const [selectedAggregation, setSelectedAggregation] = useState("hexagons");

  // Expose methods to parent component
  useImperativeHandle(ref, () => ({
    getSelectedAggregation: () => selectedAggregation,
    setSelectedAggregation: (aggregation) =>
      handleAggregationChange(aggregation),
  }));

  const handleAggregationChange = (newAggregation) => {
    setSelectedAggregation(newAggregation);

    // Call the callback to notify parent
    setTimeout(() => {
      onAggregationChange?.(newAggregation);
    }, 100);
  };

  const aggregationOptions = [
    { key: "hexagons", label: "Hexagons", tooltip: "Fixed grid hexagons" },
    { key: "regions", label: "Regions", tooltip: "DFO management areas" },
  ];

  return (
    <Paper
      elevation={3}
      sx={{
        position: "absolute",
        top: 190,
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
      {/* Title */}
      <Typography
        variant="subtitle2"
        sx={{
          fontSize: "0.875rem",
          fontWeight: 600,
          color: "text.primary",
          textAlign: "left",
          mb: 1.5,
          letterSpacing: "0.02em",
        }}
      >
        Aggregation
      </Typography>

      {/* Button Group - Horizontal Layout */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          gap: 0.5,
        }}
      >
        {aggregationOptions.map((option) => (
          <Tooltip key={option.key} title={option.tooltip} arrow>
            <Button
              onClick={() => handleAggregationChange(option.key)}
              variant={
                selectedAggregation === option.key ? "contained" : "outlined"
              }
              sx={{
                flex: 1,
                py: 0.75,
                px: 1,
                fontWeight: selectedAggregation === option.key ? 600 : 400,
                fontSize: "0.8125rem",
                letterSpacing: "0.01em",
                textTransform: "none",
                backgroundColor:
                  selectedAggregation === option.key
                    ? "primary.main"
                    : "transparent",
                color:
                  selectedAggregation === option.key ? "white" : "text.primary",
                border:
                  selectedAggregation === option.key
                    ? "1px solid transparent"
                    : "1px solid rgba(0, 0, 0, 0.15)",
                borderRadius: 1,
                minHeight: 32,
                minWidth: 0,
                justifyContent: "center",
                boxShadow:
                  selectedAggregation === option.key
                    ? "0 2px 8px rgba(25, 118, 210, 0.25)"
                    : "none",
                transition: "all 0.2s ease-in-out",
                "&:hover": {
                  backgroundColor:
                    selectedAggregation === option.key
                      ? "primary.dark"
                      : "rgba(25, 118, 210, 0.04)",
                  borderColor:
                    selectedAggregation === option.key
                      ? "transparent"
                      : "primary.main",
                  transform: "translateY(-1px)",
                  boxShadow:
                    selectedAggregation === option.key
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
    </Paper>
  );
});

DataAggregationToggle.displayName = "DataAggregationToggle";

export default DataAggregationToggle;
