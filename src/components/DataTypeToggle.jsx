import { Box, MenuItem, Select, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { forwardRef, useImperativeHandle, useState } from 'react';

const DataTypeToggle = forwardRef(({ onLayerVisibilityChange, initialLayer = 'landsat' }, ref) => {
  const [selectedLayer, setSelectedLayer] = useState(initialLayer);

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
        landsat: newLayer === 'landsat',
        drone: newLayer === 'drone',
        aco: newLayer === 'aco',
        planet: newLayer === 'planet',
      };

      // Send the complete state in one call
      onLayerVisibilityChange?.(newVisibility);
    }, 100);
  };

  const options = [
    { key: 'landsat', label: 'Landsat' },
    { key: 'planet', label: 'Planet - Beta' },
    { key: 'aco', label: 'Aircraft' },
    { key: 'drone', label: 'Drone' },
  ];

  return (
    <Box sx={{ padding: 0, width: '100%', margin: 0 }}>
      {/* Title */}
      <Box
        sx={{
          backgroundColor: 'rgba(0, 0, 0, 0.05)',
          padding: '4px 12px',
          marginBottom: '12px',
          marginLeft: '-4px',
          marginRight: '-4px',
          marginTop: '-8px',
          height: '32px',
          display: 'flex',
          alignItems: 'center',
          borderRadius: 0,
        }}
      >
        <Typography
          variant="subtitle2"
          sx={{
            fontSize: '0.875rem',
            fontWeight: 400,
            color: 'rgba(0, 0, 0, 0.87)',
            letterSpacing: '0.02em',
          }}
        >
          Data Source
        </Typography>
      </Box>

      <Select
        value={selectedLayer}
        onChange={(e) => handleLayerChange(e.target.value)}
        size="small"
        fullWidth
        sx={{
          fontSize: '0.8125rem',
          '& .MuiSelect-select': { py: 0.75 },
        }}
      >
        {options.map((o) => (
          <MenuItem key={o.key} value={o.key} sx={{ fontSize: '0.8125rem' }}>
            {o.label}
          </MenuItem>
        ))}
      </Select>
    </Box>
  );
});

DataTypeToggle.displayName = 'DataTypeToggle';

DataTypeToggle.propTypes = {
  onLayerVisibilityChange: PropTypes.func,
  initialLayer: PropTypes.string,
};

export default DataTypeToggle;
