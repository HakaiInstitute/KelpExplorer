/* eslint-disable react/prop-types */
import { Box, Button, Typography, Tooltip } from "@mui/material";
import { useState, useImperativeHandle, forwardRef } from "react";

const DataAggregationToggle = forwardRef(
  ({ selectedDataSource, onAggregationChange }, ref) => {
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
      { key: "regions", label: "Subareas", tooltip: "DFO management areas" },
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
            padding: "8px 16px",
            marginBottom: "12px",
            marginLeft: 0,
            marginRight: 0,
            height: "42px",
            display: "flex",
            alignItems: "center",
            borderRadius: 0,
          }}
        >
          <Typography
            variant="subtitle1"
            sx={{
              fontSize: "0.875rem",
              // fontWeight: 600,
              color: "rgba(0, 0, 0, 0.87)",
              letterSpacing: "0.02em",
            }}
          >
            Spatial Grouping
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
          {aggregationOptions.map((option) => {
            const isDisabled =
              option.key === "regions" && selectedDataSource !== "satellite";

            return (
              <Tooltip key={option.key} title={option.tooltip} arrow>
                <span style={{ flex: 1 }}>
                  <Button
                    onClick={() => handleAggregationChange(option.key)}
                    disabled={isDisabled}
                    variant={
                      selectedAggregation === option.key
                        ? "contained"
                        : "outlined"
                    }
                    sx={{
                      width: "100%",
                      py: 0.75,
                      px: 1,
                      fontWeight:
                        selectedAggregation === option.key ? 600 : 400,
                      fontSize: "0.8125rem",
                      letterSpacing: "0.01em",
                      textTransform: "none",
                      backgroundColor:
                        selectedAggregation === option.key
                          ? "primary.main"
                          : "transparent",
                      color:
                        selectedAggregation === option.key
                          ? "white"
                          : "text.primary",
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
                </span>
              </Tooltip>
            );
          })}
        </Box>
      </Box>
    );
  }
);

DataAggregationToggle.displayName = "DataAggregationToggle";

export default DataAggregationToggle;
