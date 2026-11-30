import PauseIcon from '@mui/icons-material/esm/Pause';
import PlayArrowIcon from '@mui/icons-material/esm/PlayArrow';
import ShowChartIcon from '@mui/icons-material/esm/ShowChart';
import { Box, IconButton, Paper, Slider, Tooltip, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';

import { useDevice } from '../hooks/useDevice';
import { yearTicks } from '../utils/datasetYears';
import { DEFAULT_DATA_YEARS } from '../utils/dataSources';
import { MIN_TREND_YEARS } from '../utils/trend';

const TimeSlider = ({
  selectedYear,
  setSelectedYear,
  // Coverage of the active data source, derived from its data
  yearCoverage = DEFAULT_DATA_YEARS.landsat,
  onPlayingChange, // Add this prop to notify parent when playing state changes
  dimmed = false,
  // 'range' picks the [start, end] years the trend is fitted over (MAP_MODES `slider`)
  sliderKind = 'year',
  trendRange = null,
  setTrendRange, // Called with the dragged [start, end] and the thumb that moved
}) => {
  const { isMobile, isTouch } = useDevice();
  const [isPlaying, setIsPlaying] = useState(false);
  const isRange = sliderKind === 'range' && Boolean(trendRange);

  // Playback has nothing to animate over a range, so switching to one stops playback
  const [wasRange, setWasRange] = useState(isRange);
  if (isRange !== wasRange) {
    setWasRange(isRange);
    if (isRange) setIsPlaying(false);
  }

  // Notify parent when playing state changes
  useEffect(() => {
    if (onPlayingChange) {
      onPlayingChange(isPlaying);
    }
  }, [isPlaying, onPlayingChange]);

  // A coverage with no bounds would leave the slider with no range at all
  const minYear = yearCoverage.firstYear ?? DEFAULT_DATA_YEARS.landsat.firstYear;
  const maxYear = yearCoverage.lastYear ?? DEFAULT_DATA_YEARS.landsat.lastYear;

  // Repainting is owned by Map.jsx, and clamping by useTimeSelection: this
  // component renders the resolved year or range and reports what was dragged.

  // Auto-play functionality
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setSelectedYear((prev) => {
        if (prev >= maxYear) {
          setIsPlaying(false);
          return minYear;
        }
        return prev + 1;
      });
    }, 500); // Change year every 500ms

    return () => clearInterval(interval);
  }, [isPlaying, maxYear, minYear, setSelectedYear]);

  const handleYearChange = (event, newValue) => {
    setSelectedYear(newValue);
    setIsPlaying(false);
  };

  // Pushing one thumb into the other drags it along; useTimeSelection holds the span
  const handleRangeChange = (event, newValue, activeThumb) => setTrendRange(newValue, activeThumb);

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  // Fewer labels on a phone, where ten crowd the track
  const marks = yearTicks(minYear, maxYear, isMobile ? 6 : undefined).map((value) => ({
    value,
    label: String(value),
  }));

  function getAriaValueText(value) {
    return `Year ${value}`;
  }

  const sliderProps = isRange
    ? {
        getAriaLabel: (index) => (index === 0 ? 'Trend start year' : 'Trend end year'),
        value: trendRange,
        onChange: handleRangeChange,
        disableSwap: true,
      }
    : { 'aria-label': 'Year selection', value: selectedYear, onChange: handleYearChange };

  return (
    <Paper
      elevation={4}
      sx={{
        position: 'absolute',
        bottom: 6,
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '4px 6px',
        borderRadius: 2,
        background: 'linear-gradient(to bottom, var(--surface), var(--surface-end))',
        width: '90%',
        maxWidth: 700,
        ...(isMobile && {
          position: 'fixed',
          bottom: 0,
          left: 0,
          transform: 'none',
          width: '100%',
          maxWidth: 'none',
          height: 'var(--mobile-bottom-inset)',
          padding: '2px 6px calc(2px + env(safe-area-inset-bottom))',
          borderRadius: 0,
        }),
        zIndex: 1000,
        opacity: dimmed ? 0.35 : 1,
        pointerEvents: dimmed ? 'none' : 'auto',
        transition: 'opacity 0.3s ease-in-out',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {/* Play controls and Year display stacked vertically */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            minWidth: 60,
          }}
        >
          {isRange ? (
            <Tooltip
              title={`Drag the ends to choose the years the trend is fitted over (at least ${MIN_TREND_YEARS})`}
            >
              <ShowChartIcon color="primary" sx={{ fontSize: 35, m: '5px', ml: 2 }} />
            </Tooltip>
          ) : (
            <Tooltip title={isPlaying ? 'Pause' : 'Play animation'}>
              <IconButton size="small" onClick={handlePlayPause} color="primary" sx={{ ml: 2 }}>
                {isPlaying ? <PauseIcon fontSize="large" /> : <PlayArrowIcon fontSize="large" />}
              </IconButton>
            </Tooltip>
          )}
          <Typography
            sx={{
              fontWeight: 700,
              fontSize: '0.85rem',
              color: 'primary.main',
              lineHeight: 1,
              ml: 2,
              mb: 1,
              whiteSpace: 'nowrap',
            }}
          >
            {isRange ? `${trendRange[0]}–${trendRange[1]}` : selectedYear}
          </Typography>
        </Box>

        {/* Slider */}
        <Box
          sx={{
            flex: 1,
            pl: (() => {
              const n = maxYear - minYear + 1;
              // Band scale with padding 0.1: step = width / (n + 0.2)
              // Offset to first bar center = step / 2 = width / (2 * (n + 0.2))
              const paddingPercent = 100 / (2 * (n + 0.2));
              return `calc(8px + ${paddingPercent}%)`;
            })(),
            pr: (() => {
              const n = maxYear - minYear + 1;
              const paddingPercent = 100 / (2 * (n + 0.2));
              return `calc(16px + ${paddingPercent}%)`;
            })(),
            transition: 'padding-left 0.3s ease-in-out, padding-right 0.3s ease-in-out',
          }}
        >
          <Slider
            {...sliderProps}
            getAriaValueText={getAriaValueText}
            min={minYear}
            max={maxYear}
            step={1}
            marks={marks}
            // A finger hides the thumbs, so on touch a range shows its years at all times
            valueLabelDisplay={isTouch && isRange ? 'on' : 'auto'}
            sx={{
              transition: 'all 0.3s ease-in-out',
              '& .MuiSlider-track': {
                display: isRange ? 'block' : 'none', // Only a range has a track to show
              },
              '& .MuiSlider-thumb': {
                backgroundColor: 'var(--surface)',
                border: '2px solid currentColor',
                ...(isTouch && { width: 28, height: 28 }),
                '&:hover': {
                  boxShadow: '0 0 0 8px rgba(102, 126, 234, 0.16)',
                },
              },
              '& .MuiSlider-mark': {
                display: 'none', // Hide the mark dots
              },
              '& .MuiSlider-markLabel': {
                fontSize: '0.7rem',
                color: 'text.secondary', // Consistent color for all labels
                transition: 'opacity 0.3s ease-in-out',
                '&.MuiSlider-markLabelActive': {
                  color: 'text.secondary', // Keep same color when active
                },
              },
            }}
          />
        </Box>
      </Box>

      {/* Legend for temporal data */}
    </Paper>
  );
};

TimeSlider.propTypes = {
  selectedYear: PropTypes.number.isRequired,
  setSelectedYear: PropTypes.func.isRequired,
  yearCoverage: PropTypes.shape({
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
  onPlayingChange: PropTypes.func,
  dimmed: PropTypes.bool,
  sliderKind: PropTypes.oneOf(['year', 'range']),
  trendRange: PropTypes.arrayOf(PropTypes.number),
  setTrendRange: PropTypes.func,
};

export default TimeSlider;
