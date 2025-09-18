/* eslint-disable react/prop-types */
import { Box, Button, ButtonGroup } from "@mui/material";
import { useState, useImperativeHandle, forwardRef } from "react";

const DataTypeToggle = forwardRef(({
  onLayerVisibilityChange,
}, ref) => {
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
        aco: newLayer === "aco"
      };
      
      // Send the complete state in one call
      onLayerVisibilityChange?.(newVisibility);
    }, 100);
  };

  return (
    <Box
      sx={{
        position: "absolute",
        top: 20,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1000,
      }}
    >
      <ButtonGroup
        variant="contained"
        sx={{
          backgroundColor: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(10px)",
          borderRadius: 2,
          boxShadow: 3,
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
                : "rgba(255, 255, 255, 0.9)",
            color:
              selectedLayer === "satellite"
                ? "white"
                : "primary.main",
            "&:hover": {
              backgroundColor:
                selectedLayer === "satellite"
                  ? "primary.dark"
                  : "rgba(25, 118, 210, 0.1)",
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
                ? "#ff6b35"
                : "rgba(255, 255, 255, 0.9)",
            color:
              selectedLayer === "drone"
                ? "white"
                : "#ff6b35",
            "&:hover": {
              backgroundColor:
                selectedLayer === "drone"
                  ? "#e55a2b"
                  : "rgba(255, 107, 53, 0.1)",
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
                ? "#8b4789"
                : "rgba(255, 255, 255, 0.9)",
            color:
              selectedLayer === "aco"
                ? "white"
                : "#8b4789",
            "&:hover": {
              backgroundColor:
                selectedLayer === "aco"
                  ? "#7a3f77"
                  : "rgba(139, 71, 137, 0.1)",
            },
          }}
        >
          ACO
        </Button>
      </ButtonGroup>
    </Box>
  );
});

DataTypeToggle.displayName = "DataTypeToggle";

export default DataTypeToggle;