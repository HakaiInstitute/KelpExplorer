import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  TextField,
  Autocomplete,
  Paper,
  Box,
  Typography,
  IconButton,
  Fade,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CloseIcon from "@mui/icons-material/Close";
import mapboxgl from "mapbox-gl";

const SearchBar = ({ mapRef, topOffset = 320 }) => {
  const [inputValue, setInputValue] = useState("");
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const searchTimeout = useRef(null);

  // Define bounding box for Central Coast of BC
  // Approximate coordinates for the region
  const CENTRAL_COAST_BC_BBOX = {
    minLon: -129.5,
    maxLon: -125.0,
    minLat: 50.0,
    maxLat: 52.5,
  };

  const searchPlaces = async (query) => {
    if (!query || query.length < 2) {
      setOptions([]);
      return;
    }

    setLoading(true);

    try {
      // Construct the Photon API URL with bbox parameter for Central Coast BC
      const bbox = `${CENTRAL_COAST_BC_BBOX.minLon},${CENTRAL_COAST_BC_BBOX.minLat},${CENTRAL_COAST_BC_BBOX.maxLon},${CENTRAL_COAST_BC_BBOX.maxLat}`;
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
        query
      )}&bbox=${bbox}&limit=10`;

      const response = await fetch(url);
      const data = await response.json();

      if (data.features) {
        // Filter results to ensure they're within our bounding box (double-check)
        const filteredFeatures = data.features.filter((feature) => {
          const [lon, lat] = feature.geometry.coordinates;
          return (
            lon >= CENTRAL_COAST_BC_BBOX.minLon &&
            lon <= CENTRAL_COAST_BC_BBOX.maxLon &&
            lat >= CENTRAL_COAST_BC_BBOX.minLat &&
            lat <= CENTRAL_COAST_BC_BBOX.maxLat
          );
        });

        // Format the results for the autocomplete
        const formattedOptions = filteredFeatures.map((feature) => ({
          label: formatPlaceName(feature.properties),
          coordinates: feature.geometry.coordinates,
          properties: feature.properties,
        }));

        setOptions(formattedOptions);
      } else {
        setOptions([]);
      }
    } catch (error) {
      console.error("Error searching places:", error);
      setOptions([]);
    } finally {
      setLoading(false);
    }
  };

  // Format the place name from Photon properties
  const formatPlaceName = (properties) => {
    const parts = [];

    if (properties.name) {
      parts.push(properties.name);
    }

    // Add location context
    const context = [];
    if (properties.city && properties.city !== properties.name) {
      context.push(properties.city);
    }
    if (properties.state) {
      context.push(properties.state);
    }
    if (properties.country && properties.country !== "Canada") {
      context.push(properties.country);
    }

    if (context.length > 0) {
      parts.push(context.join(", "));
    }

    // If we only have generic info, add the type
    if (parts.length === 0 || (parts.length === 1 && context.length > 0)) {
      if (properties.osm_value) {
        parts.unshift(properties.osm_value.replace(/_/g, " "));
      } else if (properties.type) {
        parts.unshift(properties.type);
      }
    }

    return parts.join(", ");
  };

  // Debounced search
  useEffect(() => {
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }

    searchTimeout.current = setTimeout(() => {
      searchPlaces(inputValue);
    }, 300);

    return () => {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }
    };
  }, [inputValue]);

  const handlePlaceSelect = (_, value) => {
    if (value && value.coordinates && mapRef?.current) {
      const [lon, lat] = value.coordinates;
      const mapInstance = mapRef.current;

      // Fly to the selected location with offset to avoid sidebar
      mapInstance.flyTo({
        center: [lon, lat],
        zoom: 12,
        essential: true,
        duration: 2000,
        offset: [150, 0], // Offset 150px to the right to avoid sidebar
      });

      // Optionally add a temporary marker
      // You can remove this if you don't want markers
      const marker = new mapboxgl.Marker({
        color: "#2563eb",
      })
        .setLngLat([lon, lat])
        .addTo(mapInstance);

      // Remove marker after 5 seconds
      setTimeout(() => {
        marker.remove();
      }, 5000);

      // Close the search popup
      setIsOpen(false);
      setInputValue("");
    }
  };

  return (
    <>
      {/* Magnifying glass icon */}
      <Box sx={{ width: "100%" }}>
        <IconButton
          onClick={() => setIsOpen(true)}
          sx={{
            width: "100%",
            backgroundColor: "rgba(255, 255, 255, 0.5)",
            backdropFilter: "blur(10px)",
            border: "1px solid rgba(0, 0, 0, 0.12)",
            borderRadius: 1,
            "&:hover": {
              backgroundColor: "rgba(255, 255, 255, 0.8)",
            },
          }}
        >
          <SearchIcon />
        </IconButton>
      </Box>

      {/* Render popup and backdrop using Portal to escape parent positioning */}
      {isOpen &&
        createPortal(
          <>
            {/* Backdrop to close popup when clicking outside */}
            <Box
              onClick={() => {
                setIsOpen(false);
                setInputValue("");
              }}
              sx={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0, 0, 0, 0.3)",
                zIndex: 1400,
              }}
            />

            {/* Search popup window */}
            <Fade in={isOpen}>
              <Paper
                elevation={8}
                sx={{
                  position: "fixed",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  zIndex: 1500,
                  width: 450,
                  backgroundColor: "rgba(255, 255, 255, 0.98)",
                  backdropFilter: "blur(10px)",
                  borderRadius: 2,
                }}
              >
                <Box sx={{ p: 2 }}>
                  <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                    <Typography
                      variant="h6"
                      sx={{ flex: 1, fontSize: "1rem", fontWeight: 600 }}
                    >
                      Search Places
                    </Typography>
                    <IconButton
                      onClick={() => {
                        setIsOpen(false);
                        setInputValue("");
                      }}
                      size="small"
                    >
                      <CloseIcon />
                    </IconButton>
                  </Box>

                  <Autocomplete
                    freeSolo
                    options={options}
                    loading={loading}
                    inputValue={inputValue}
                    onInputChange={(_, newInputValue) => {
                      setInputValue(newInputValue);
                    }}
                    onChange={handlePlaceSelect}
                    getOptionLabel={(option) => {
                      if (typeof option === "string") {
                        return option;
                      }
                      return option.label || "";
                    }}
                    componentsProps={{
                      popper: {
                        sx: {
                          zIndex: 1600,
                        },
                      },
                    }}
                    renderOption={(props, option) => (
                      <Box
                        component="li"
                        {...props}
                        sx={{ display: "flex", alignItems: "center", gap: 1 }}
                      >
                        <LocationOnIcon fontSize="small" color="action" />
                        <Typography variant="body2">{option.label}</Typography>
                      </Box>
                    )}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        placeholder="Search for a place..."
                        variant="outlined"
                        size="small"
                        autoFocus
                        InputProps={{
                          ...params.InputProps,
                          startAdornment: (
                            <SearchIcon sx={{ color: "action.active", mr: 1 }} />
                          ),
                        }}
                        sx={{
                          "& .MuiOutlinedInput-root": {
                            backgroundColor: "white",
                            "& fieldset": {
                              borderColor: "rgba(0, 0, 0, 0.23)",
                            },
                            "&:hover fieldset": {
                              borderColor: "primary.main",
                            },
                            "&.Mui-focused fieldset": {
                              borderColor: "primary.main",
                            },
                          },
                        }}
                      />
                    )}
                    noOptionsText={
                      inputValue.length < 2
                        ? "Type at least 2 characters to search"
                        : "No places found in Central Coast BC"
                    }
                    sx={{
                      width: "100%",
                    }}
                  />
                </Box>
              </Paper>
            </Fade>
          </>,
          document.body
        )}
    </>
  );
};

export default SearchBar;
