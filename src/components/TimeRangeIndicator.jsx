import { Box, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';

const TimeRangeIndicator = ({ selectedDataSource, showSidebar }) => {
  // Dynamic year range based on selected data source
  const getYearRange = () => {
    switch (selectedDataSource) {
      case 'drone':
        return { minYear: 2015, maxYear: 2025 };
      case 'aco':
        return { minYear: 2020, maxYear: 2024 };
      case 'sentinel':
        return { minYear: 2020, maxYear: 2024 };
      case 'planet':
        return { minYear: 2021, maxYear: 2025 };
      case 'satellite':
      case 'region':
      default:
        return { minYear: 1985, maxYear: 2023 };
    }
  };

  const { minYear, maxYear } = getYearRange();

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
