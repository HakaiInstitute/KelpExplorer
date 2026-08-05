import { Box, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';

import { getYearRange } from '../utils/yearRanges';

const TimeRangeIndicator = ({ selectedDataSource, showSidebar }) => {
  const { minYear, maxYear } = getYearRange(selectedDataSource);

  // Hide when charts (BottomBar) are open
  if (showSidebar) return null;

  return (
    <Box
      sx={{
        position: 'absolute',
        bottom: 82,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1000,
      }}
    >
      <Paper
        elevation={2}
        sx={{
          px: 1.5,
          py: 0.5,
          borderRadius: 1,
          background: 'linear-gradient(to bottom, #ffffff, #fafafa)',
        }}
      >
        <Typography
          variant="caption"
          sx={{
            fontSize: '0.8rem',
            fontWeight: 500,
            color: 'text.secondary',
          }}
        >
          {minYear} – {maxYear}
        </Typography>
      </Paper>
    </Box>
  );
};

TimeRangeIndicator.propTypes = {
  selectedDataSource: PropTypes.string,
  showSidebar: PropTypes.bool,
};

export default TimeRangeIndicator;
