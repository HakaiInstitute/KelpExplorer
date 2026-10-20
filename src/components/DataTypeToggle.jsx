import { Box, MenuItem, Select, Typography } from '@mui/material';
import PropTypes from 'prop-types';

import { DATASETS } from '../utils/dataSources';
import { DATA_SOURCES } from '../utils/urlState';

const DataTypeToggle = ({ value, onChange }) => {
  return (
    <Box sx={{ padding: 0, width: '100%', margin: 0 }}>
      {/* Title */}
      <Box
        sx={{
          backgroundColor: 'var(--surface-muted-2)',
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
            color: 'var(--ink-strong)',
            letterSpacing: '0.02em',
          }}
        >
          Data Source
        </Typography>
      </Box>

      <Select
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        size="small"
        fullWidth
        sx={{
          fontSize: '0.8125rem',
          '& .MuiSelect-select': { py: 0.75 },
        }}
      >
        {DATA_SOURCES.map((key) => (
          <MenuItem key={key} value={key} sx={{ fontSize: '0.8125rem' }}>
            {DATASETS[key].label}
          </MenuItem>
        ))}
      </Select>
    </Box>
  );
};

DataTypeToggle.propTypes = {
  value: PropTypes.oneOf(DATA_SOURCES).isRequired,
  onChange: PropTypes.func,
};

export default DataTypeToggle;
