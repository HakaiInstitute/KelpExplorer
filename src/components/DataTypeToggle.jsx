/* eslint-disable react/prop-types */
import { Box, Button } from "@mui/material";
import { useState, useImperativeHandle, forwardRef } from "react";

const DataTypeToggle = forwardRef(({ onLayerVisibilityChange }, ref) => {
  const [selectedLayer, setSelectedLayer] = useState("satellite");

  // Expose methods to parent component
  useImperativeHandle(ref, () => ({
    getSelectedLayer: () => selectedLayer,
    setSelectedLayer: (layer) => handleLayerChange(layer),
  }));

  const handleLayerChange = (newLayer) => {
    console.log("Changing layer to:", newLayer);
    setSelectedLayer(newLayer);

    // Call the callback to notify parent with complete visibility state
    setTimeout(() => {
      const newVisibility = {
        satellite: newLayer === "satellite",
        drone: newLayer === "drone",
        aco: newLayer === "aco",
      };

      // Send the complete state in one call
      onLayerVisibilityChange?.(newVisibility);
    }, 100);
  };

  return (
    <Box
      sx={{
        position: "absolute",
        top: 100, // Lower position to be over the map
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1000,
        display: "flex",
        gap: 2, // Space between buttons
        alignItems: "center",
      }}
    >
      <Button
        onClick={() => handleLayerChange("satellite")}
        variant={selectedLayer === "satellite" ? "contained" : "outlined"}
        sx={{
          px: 3,
          py: 1,
          fontWeight: selectedLayer === "satellite" ? 600 : 400,
          backgroundColor:
            selectedLayer === "satellite"
              ? "primary.main"
              : "rgba(255, 255, 255, 0.95)",
          color:
            selectedLayer === "satellite" ? "white" : "rgba(0, 0, 0, 0.87)",
          backdropFilter: "blur(10px)",
          borderRadius: 2,
          boxShadow: 3,
          border: selectedLayer === "satellite" ? "none" : "1px solid",
          borderColor:
            selectedLayer === "satellite" ? "none" : "rgba(0, 0, 0, 0.23)",
          "&:hover": {
            backgroundColor:
              selectedLayer === "satellite"
                ? "primary.dark"
                : "rgba(25, 118, 210, 0.1)",
            boxShadow: 4,
          },
        }}
      >
        Satellite
      </Button>

      <Button
        onClick={() => handleLayerChange("drone")}
        variant={selectedLayer === "drone" ? "contained" : "outlined"}
        sx={{
          px: 3,
          py: 1,
          fontWeight: selectedLayer === "drone" ? 600 : 400,
          backgroundColor:
            selectedLayer === "drone"
              ? "primary.main"
              : "rgba(255, 255, 255, 0.95)",
          color: selectedLayer === "drone" ? "white" : "rgba(0, 0, 0, 0.87)",
          backdropFilter: "blur(10px)",
          borderRadius: 2,
          boxShadow: 3,
          border: selectedLayer === "drone" ? "none" : "1px solid",
          borderColor:
            selectedLayer === "drone" ? "none" : "rgba(0, 0, 0, 0.23)",
          "&:hover": {
            backgroundColor:
              selectedLayer === "drone"
                ? "primary.dark"
                : "rgba(25, 118, 210, 0.1)",
            boxShadow: 4,
          },
        }}
      >
        Drone
      </Button>

      <Button
        onClick={() => handleLayerChange("aco")}
        variant={selectedLayer === "aco" ? "contained" : "outlined"}
        sx={{
          px: 3,
          py: 1,
          fontWeight: selectedLayer === "aco" ? 600 : 400,
          backgroundColor:
            selectedLayer === "aco"
              ? "primary.main"
              : "rgba(255, 255, 255, 0.95)",
          color: selectedLayer === "aco" ? "white" : "rgba(0, 0, 0, 0.87)",
          backdropFilter: "blur(10px)",
          borderRadius: 2,
          boxShadow: 3,
          border: selectedLayer === "aco" ? "none" : "1px solid",
          borderColor: selectedLayer === "aco" ? "none" : "rgba(0, 0, 0, 0.23)",
          "&:hover": {
            backgroundColor:
              selectedLayer === "aco"
                ? "primary.dark"
                : "rgba(25, 118, 210, 0.1)",
            boxShadow: 4,
          },
        }}
      >
        Airborne
      </Button>
    </Box>
  );
});

DataTypeToggle.displayName = "DataTypeToggle";

export default DataTypeToggle;
