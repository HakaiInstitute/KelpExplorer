import { MenuItem, Select } from '@mui/material';
import PropTypes from 'prop-types';

import { DATASETS } from '../utils/dataSources';
import { DATA_SOURCES } from '../utils/urlState';

const DataTypeToggle = ({ value, onChange }) => (
  <Select
    value={value}
    onChange={(e) => onChange?.(e.target.value)}
    size="small"
    fullWidth
    inputProps={{ 'aria-label': 'Dataset' }}
    sx={{
      fontSize: '0.875rem',
      fontWeight: 500,
      '& .MuiSelect-select': { py: 0.75 },
    }}
  >
    {DATA_SOURCES.map((key) => (
      <MenuItem key={key} value={key} sx={{ fontSize: '0.875rem' }}>
        {DATASETS[key].label}
      </MenuItem>
    ))}
  </Select>
);

DataTypeToggle.propTypes = {
  value: PropTypes.oneOf(DATA_SOURCES).isRequired,
  onChange: PropTypes.func,
};

export default DataTypeToggle;
