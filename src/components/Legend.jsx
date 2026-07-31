import { Box, Checkbox, Divider, FormControlLabel, Tooltip, Typography } from '@mui/material';
import PropTypes from 'prop-types';

import { kelpColorScale, normalizedValueAtColorPosition } from '../utils/colorScale';

// Number of samples used to draw the gradient bar
const GRADIENT_SAMPLES = 32;
// Left slice of the bar reserved for the white "no kelp" swatch
const ZERO_SWATCH_PERCENT = 2;
// Where interior tick labels sit along the bar (0 = yellow end, 1 = purple end)
const TICK_POSITIONS = [0.5];

/** Maps a 0-1 ramp position to a CSS percentage, leaving room for the zero swatch */
const barPercent = (position) => ZERO_SWATCH_PERCENT + position * (100 - ZERO_SWATCH_PERCENT);

/**
 * Draws the bar as an evenly spaced Viridis ramp so the full colour range is
 * always visible. The power transformation shows up in the tick labels instead,
 * which shift along the bar as the exponent changes.
 */
const buildGradient = (dataType) => {
  const stops = ['#ffffff 0%'];
  for (let i = 0; i <= GRADIENT_SAMPLES; i++) {
    const position = i / GRADIENT_SAMPLES;
    const value = normalizedValueAtColorPosition(position, dataType);
    stops.push(`${kelpColorScale(value, dataType)} ${barPercent(position).toFixed(2)}%`);
  }
  return `linear-gradient(to right, ${stops.join(', ')})`;
};

/** Rounds the axis max up to a readable number */
const roundMax = (max) => {
  if (max > 100000) return Math.ceil(max / 10000) * 10000;
  if (max > 10000) return Math.ceil(max / 5000) * 5000;
  if (max > 1000) return Math.ceil(max / 1000) * 1000;
  return Math.ceil(max / 100) * 100;
};

const Legend = ({
  kelpStats,
  selectedDataSource = 'landsat',
  selectedAggregation = 'hexagons',
  selectedYear = 2024,
  extentVisible = false,
  onExtentVisibilityChange,
  autoScaleToViewport = true,
  onAutoScaleChange,
}) => {
  // Matches the dataType the map uses for this source's colour scale
  const colorDataType = selectedAggregation === 'regions' ? 'regions' : selectedDataSource;

  // The map scales every source to its sigma-clipped max, so the bar does too
  const maxValue = roundMax(kelpStats.max || 1);

  const ticks = TICK_POSITIONS.map((position) => ({
    position,
    value: Math.round(maxValue * normalizedValueAtColorPosition(position, colorDataType)),
  }));

  return (
    <Box
      sx={{
        padding: 0,
        width: '100%',
        margin: 0,
      }}
    >
      {/* Kelp Coverage Color Scale */}
      <Box sx={{ mb: 1 }}>
        <Box
          sx={{
            backgroundColor: 'rgba(0, 0, 0, 0.05)',
            padding: '4px 12px',
            marginBottom: '12px',
            marginLeft: '-4px',
            marginRight: '-4px',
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
            Kelp Area {selectedYear}
          </Typography>
        </Box>

        {/* Gradient bar: full reversed Viridis ramp, labels placed by the transform */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Box
              sx={{
                width: '100%',
                height: 18,
                background: buildGradient(colorDataType),
                border: '1px solid rgba(0, 0, 0, 0.15)',
                borderRadius: 1,
              }}
            />
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                mt: 0.5,
                fontSize: '0.75rem',
                color: 'text.secondary',
                position: 'relative',
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  position: 'absolute',
                  left: 0,
                  fontSize: '0.75rem',
                  fontWeight: 400,
                  letterSpacing: '0.01em',
                }}
              >
                0
              </Typography>

              {ticks.map((tick) => (
                <Typography
                  key={tick.position}
                  variant="caption"
                  sx={{
                    position: 'absolute',
                    left: `${barPercent(tick.position)}%`,
                    transform: 'translateX(-50%)',
                    fontSize: '0.75rem',
                    fontWeight: 400,
                    letterSpacing: '0.01em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tick.value.toLocaleString()}
                </Typography>
              ))}

              <Typography
                variant="caption"
                sx={{
                  position: 'absolute',
                  right: 0,
                  fontSize: '0.75rem',
                  fontWeight: 400,
                  letterSpacing: '0.01em',
                }}
              >
                {/* Scale max is sigma-clipped, so the top bucket is open-ended */}
                {`≥${maxValue.toLocaleString()}`}
              </Typography>
            </Box>
            {/* Add unit label */}
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                textAlign: 'center',
                mt: 1.5,
                fontSize: '0.75rem',
                color: 'text.secondary',
                fontStyle: 'italic',
                letterSpacing: '0.01em',
              }}
            >
              (m²)
            </Typography>
          </Box>
        </Box>

        {/* Scale the colour range to the current view rather than the whole coast */}
        <Tooltip
          title="Spreads the colour range over the kelp values visible in the current view, so panning and zooming rescales the legend. Uncheck to hold a fixed coastwide scale for comparing regions."
          arrow
          placement="top"
        >
          <FormControlLabel
            control={
              <Checkbox
                checked={autoScaleToViewport}
                onChange={(e) => onAutoScaleChange?.(e.target.checked)}
                size="small"
                sx={{
                  color: 'rgba(0, 0, 0, 0.6)',
                  '&.Mui-checked': { color: 'primary.main' },
                }}
              />
            }
            label={
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.75rem',
                  color: 'text.secondary',
                  cursor: 'help',
                  letterSpacing: '0.01em',
                }}
              >
                Scale colours to view
              </Typography>
            }
            sx={{ ml: 0, mt: 0.5 }}
          />
        </Tooltip>
      </Box>

      <Divider sx={{ my: 0.5, borderColor: 'rgba(0, 0, 0, 0.08)' }} />

      {/* Kelp Extent Background Section with Checkbox */}
      <Box
        sx={{
          mb: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Checkbox to show/hide extent boundary */}
        <FormControlLabel
          control={
            <Checkbox
              checked={extentVisible}
              onChange={(e) => {
                if (onExtentVisibilityChange) {
                  onExtentVisibilityChange(e.target.checked, selectedDataSource);
                }
              }}
              size="small"
              sx={{
                color: 'rgba(0, 0, 0, 0.6)',
                '&.Mui-checked': {
                  color: 'primary.main',
                },
              }}
            />
          }
          label={
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                style={{ flexShrink: 0, marginRight: 6 }}
              >
                <polygon
                  points="3,5 8,3 16,4 21,7 22,12 19,19 15,21 7,20 2,15 1,9"
                  fill="none"
                  stroke="#000"
                  strokeWidth="1.5"
                  opacity="0.6"
                />
              </svg>
              <Tooltip
                title={
                  selectedDataSource === 'landsat'
                    ? "This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline using Landsat satellite imagery from 1985 to 2023."
                    : selectedDataSource === 'sentinel'
                      ? "This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline using Sentinel-2 satellite imagery from 2020 to 2024."
                      : selectedDataSource === 'planet'
                        ? "This layer shows the maximum extent of kelp canopy mapped along British Columbia's Central Coast using Planet satellite imagery from 2021 to 2025."
                        : selectedDataSource === 'drone'
                          ? 'This layer shows the maximum extent of kelp canopy mapped at survey sites using drone imagery from 2015 to 2025.'
                          : selectedDataSource === 'aco'
                            ? "This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline using aircraft imagery from 2020 to 2024."
                            : "This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline."
                }
                arrow
                placement="top"
              >
                <Typography
                  variant="subtitle2"
                  sx={{
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    color: 'text.primary',
                    letterSpacing: '0.02em',
                    cursor: 'help',
                  }}
                >
                  Kelp Forest Footprint
                </Typography>
              </Tooltip>
            </Box>
          }
          sx={{
            ml: 0,
            mb: 0.5,
          }}
        />

        {/* Date range info - shown when available */}
        <Typography
          variant="caption"
          sx={{
            fontSize: '0.6875rem',
            color: 'text.secondary',
            fontStyle: 'italic',
            display: 'block',
            letterSpacing: '0.01em',
            ml: 4,
            mt: -0.5,
          }}
        >
          {selectedDataSource === 'landsat'
            ? '(1985 - 2023)'
            : selectedDataSource === 'sentinel'
              ? '(2020 - 2024)'
              : selectedDataSource === 'planet'
                ? '(2021 - 2025)'
                : selectedDataSource === 'drone'
                  ? '(2015 - 2025)'
                  : selectedDataSource === 'aco'
                    ? '(2020 - 2024)'
                    : '(1985 - 2023)'}
        </Typography>
      </Box>
    </Box>
  );
};

Legend.propTypes = {
  kelpStats: PropTypes.shape({ max: PropTypes.number }).isRequired,
  selectedDataSource: PropTypes.string,
  selectedAggregation: PropTypes.string,
  selectedYear: PropTypes.number,
  extentVisible: PropTypes.bool,
  onExtentVisibilityChange: PropTypes.func,
  autoScaleToViewport: PropTypes.bool,
  onAutoScaleChange: PropTypes.func,
};

export default Legend;
