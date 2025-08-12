import { useState, useEffect, useRef } from "react";
import { TextField, Autocomplete, Paper, Box, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import mapboxgl from "mapbox-gl";

const SearchBar = ({ mapRef }) => {
  const [inputValue, setInputValue] = useState("");
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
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

  const handlePlaceSelect = (event, value) => {
    if (value && value.coordinates && mapRef?.current?.current) {
      const [lon, lat] = value.coordinates;
      const mapInstance = mapRef.current.current;

      // Fly to the selected location
      mapInstance.flyTo({
        center: [lon, lat],
        zoom: 12,
        essential: true,
        duration: 2000,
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
    }
  };

  return (
    <Paper
      elevation={3}
      sx={{
        position: "absolute",
        top: 20,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1000,
        width: 400,
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        backdropFilter: "blur(10px)",
      }}
    >
      <Box sx={{ p: 2 }}>
        <Typography
          variant="subtitle2"
          sx={{ mb: 1, color: "text.secondary", fontWeight: 500 }}
        >
          Search Central Coast BC
        </Typography>
        <Autocomplete
          freeSolo
          options={options}
          loading={loading}
          inputValue={inputValue}
          onInputChange={(event, newInputValue) => {
            setInputValue(newInputValue);
          }}
          onChange={handlePlaceSelect}
          getOptionLabel={(option) => {
            if (typeof option === "string") {
              return option;
            }
            return option.label || "";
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
  );
};

export default SearchBar;
