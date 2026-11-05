import { Box, Checkbox, Divider, FormControlLabel, Tooltip, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';

import { normalizedValueAtColorPosition } from '../utils/colorScale';
import { formatYearRange } from '../utils/datasetYears';
import { hasFootprint } from '../utils/extentTilesets';
import { DEFAULT_MAP_MODE, MAP_MODE_IDS } from '../utils/mapModes';
import {
  ANNUAL_SCALE,
  NOT_SIGNIFICANT_COLOR,
  STATUS_SCALE,
  TREND_SCALE,
} from '../utils/modeScales';
import { STATUS_CATEGORIES } from '../utils/statusMap';
import { DEFAULT_YEAR } from '../utils/urlState';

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
  const stops = ANNUAL_SCALE.rampStops(GRADIENT_SAMPLES, { dataType }).map(
    ([position, color]) => `${color} ${barPercent(position).toFixed(2)}%`
  );
  return `linear-gradient(to right, #ffffff 0%, ${stops.join(', ')})`;
};

/** A mode scale's ramp across the full width of the bar */
const buildRampGradient = (scale, ctx) => {
  const stops = scale
    .rampStops(GRADIENT_SAMPLES, ctx)
    .map(([position, color]) => `${color} ${(100 * position).toFixed(2)}%`);
  return `linear-gradient(to right, ${stops.join(', ')})`;
};

// Per-source footprint blurb; the year range is filled in from the loaded data
const FOOTPRINT_TOOLTIPS = {
  landsat: (range) =>
    `This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline using Landsat satellite imagery from ${range}.`,
  sentinel: (range) =>
    `This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline using Sentinel-2 satellite imagery from ${range}.`,
  planet: (range) =>
    `This layer shows the maximum extent of kelp canopy mapped along British Columbia's Central Coast using Planet satellite imagery from ${range}.`,
  drone: (range) =>
    `This layer shows the maximum extent of kelp canopy mapped at survey sites using drone imagery from ${range}.`,
  aco: (range) =>
    `This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline using aircraft imagery from ${range}.`,
};

const FOOTPRINT_TOOLTIP_FALLBACK =
  "This layer shows the maximum extent of kelp canopy mapped along British Columbia's coastline.";

/** Rounds the axis max up to a readable number */
const roundMax = (max) => {
  if (max > 100000) return Math.ceil(max / 10000) * 10000;
  if (max > 10000) return Math.ceil(max / 5000) * 5000;
  if (max > 1000) return Math.ceil(max / 1000) * 1000;
  return Math.ceil(max / 100) * 100;
};

const SECTION_HEADER_SX = {
  backgroundColor: 'var(--surface-muted-2)',
  padding: '4px 12px',
  marginBottom: '12px',
  marginLeft: '-4px',
  marginRight: '-4px',
  height: '32px',
  display: 'flex',
  alignItems: 'center',
  borderRadius: 0,
};

const HEADER_TEXT_SX = {
  fontSize: '0.875rem',
  fontWeight: 400,
  color: 'var(--ink-strong)',
  letterSpacing: '0.02em',
};

const CAPTION_SX = { fontSize: '0.75rem', fontWeight: 400, letterSpacing: '0.01em' };

/** Hatch drawn by each source's -nodata layer */
const NoDataSwatch = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
    <Box
      sx={{
        width: 24,
        height: 14,
        flexShrink: 0,
        background:
          'repeating-linear-gradient(-45deg, var(--nodata-hatch) 0 1px, transparent 1px 6px)',
        border: '1px solid var(--line-3)',
        borderRadius: 0.5,
      }}
    />
    <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
      Insufficient data
    </Typography>
  </Box>
);

/** Checkbox for the searched hexagons (no kelp, or too little for stats), drawn as a wash */
const SearchedControl = ({ checked, onChange }) => (
  <FormControlLabel
    control={
      <Checkbox
        checked={checked}
        onChange={(e) => onChange?.(e.target.checked)}
        size="small"
        sx={{ color: 'var(--ink-muted)', '&.Mui-checked': { color: 'primary.main' } }}
      />
    }
    label={
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" style={{ flexShrink: 0, marginRight: 6 }}>
          <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="var(--searched-wash)" />
        </svg>
        <Tooltip
          title="Hexagons we searched that showed no kelp, or too little for statistics"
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
            Show all searched areas
          </Typography>
        </Tooltip>
      </Box>
    }
    sx={{ ml: 0, mb: 0.5 }}
  />
);

SearchedControl.propTypes = { checked: PropTypes.bool, onChange: PropTypes.func };

/** One year's area on the Viridis bar */
const AnnualScale = ({ year, maxKelp, dataType }) => {
  // The map scales every source to its sigma-clipped max, so the bar does too
  const maxValue = roundMax(maxKelp || 1);
  const ticks = TICK_POSITIONS.map((position) => ({
    position,
    value: Math.round(maxValue * normalizedValueAtColorPosition(position, dataType)),
  }));

  return (
    <Box sx={{ mb: 1 }}>
      <Box
        sx={{
          backgroundColor: 'var(--surface-muted-2)',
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
            color: 'var(--ink-strong)',
            letterSpacing: '0.02em',
          }}
        >
          Kelp Area {year}
        </Typography>
      </Box>

      {/* Gradient bar: full reversed Viridis ramp, labels placed by the transform */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1 }}>
          <Box
            sx={{
              width: '100%',
              height: 18,
              background: buildGradient(dataType),
              backgroundOrigin: 'border-box', // See TrendScale
              border: '1px solid var(--line-3)',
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

      <NoDataSwatch />
    </Box>
  );
};

AnnualScale.propTypes = {
  year: PropTypes.number,
  maxKelp: PropTypes.number,
  dataType: PropTypes.string,
};

// Link to a method's row in the About page Methods
const MethodsLink = ({ anchor, children }) => (
  <Typography
    component={RouterLink}
    to={`/about#${anchor}`}
    variant="caption"
    sx={{
      ...CAPTION_SX,
      display: 'inline-block',
      mt: 0.75,
      color: 'var(--action)',
      textDecoration: 'none',
      '&:hover, &:focus-visible': { textDecoration: 'underline' },
    }}
  >
    {children}
  </Typography>
);

MethodsLink.propTypes = {
  anchor: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

// Trend mode only shows datasets with a trendMax; without one there is no bar to draw
const TrendScale = ({ trendMax: max, trendRange: range, ...props }) =>
  max ? (
    <Box sx={{ mb: 1 }}>
      <Box sx={SECTION_HEADER_SX}>
        <Typography variant="subtitle2" sx={HEADER_TEXT_SX}>
          Kelp Trend {range && formatYearRange({ firstYear: range[0], lastYear: range[1] })}
        </Typography>
      </Box>

      <Box
        sx={{
          width: '100%',
          height: 18,
          background: buildRampGradient(TREND_SCALE, { trendMax: max }), // No change at the centre
          // Size the gradient to the border box, or it repeats under the translucent
          // border and each end shows the opposite end's colour
          backgroundOrigin: 'border-box',
          border: '1px solid var(--line-3)',
          borderRadius: 1,
        }}
      />
      <Box sx={{ position: 'relative', height: 18, mt: 0.5, color: 'text.secondary' }}>
        <Typography variant="caption" sx={{ ...CAPTION_SX, position: 'absolute', left: 0 }}>
          {`≤−${max}%`}
        </Typography>
        <Typography
          variant="caption"
          sx={{ ...CAPTION_SX, position: 'absolute', left: '50%', transform: 'translateX(-50%)' }}
        >
          0
        </Typography>
        <Typography variant="caption" sx={{ ...CAPTION_SX, position: 'absolute', right: 0 }}>
          {`≥+${max}%`}
        </Typography>
      </Box>
      <Typography
        variant="caption"
        sx={{
          ...CAPTION_SX,
          display: 'block',
          textAlign: 'center',
          mt: 0.5,
          color: 'text.secondary',
          fontStyle: 'italic',
        }}
      >
        (change across the range, % of mean area)
      </Typography>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
        <Box
          sx={{
            width: 18,
            height: 12,
            flexShrink: 0,
            backgroundColor: NOT_SIGNIFICANT_COLOR,
            border: '1px solid var(--line-3)',
            borderRadius: 0.5,
          }}
        />
        <Typography variant="caption" sx={{ ...CAPTION_SX, color: 'text.secondary' }}>
          No significant trend (p ≥ 0.05)
        </Typography>
      </Box>
      <NoDataSwatch />
      <MethodsLink anchor="kelp-trend">How kelp trends work</MethodsLink>
    </Box>
  ) : (
    <AnnualScale {...props} />
  );

TrendScale.propTypes = {
  trendMax: PropTypes.number,
  trendRange: PropTypes.arrayOf(PropTypes.number),
};

const StatusScale = ({ year, referencePeriod }) => {
  const period = formatYearRange(referencePeriod);
  return (
    <Box sx={{ mb: 1 }}>
      <Box sx={SECTION_HEADER_SX}>
        <Typography variant="subtitle2" sx={HEADER_TEXT_SX}>
          Kelp Status {year}
        </Typography>
      </Box>

      {[...STATUS_CATEGORIES].reverse().map(({ score, label, range }) => (
        <Box key={score} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
          <Box
            sx={{
              width: 24,
              height: 14,
              flexShrink: 0,
              backgroundColor: STATUS_SCALE.color(score),
              border: '1px solid var(--line-3)',
              borderRadius: 0.5,
            }}
          />
          <Typography variant="caption" sx={{ ...CAPTION_SX, flex: 1 }}>
            {label}
          </Typography>
          <Typography variant="caption" sx={{ ...CAPTION_SX, color: 'text.secondary' }}>
            {range}
          </Typography>
        </Box>
      ))}
      <Typography
        variant="caption"
        sx={{
          ...CAPTION_SX,
          display: 'block',
          textAlign: 'center',
          mt: 0.5,
          color: 'text.secondary',
          fontStyle: 'italic',
        }}
      >
        (percentile of each hexagon&apos;s {period ? `${period} ` : 'reference '}areas)
      </Typography>
      <NoDataSwatch />
      <MethodsLink anchor="kelp-status">How kelp status works</MethodsLink>
    </Box>
  );
};

StatusScale.propTypes = {
  year: PropTypes.number,
  referencePeriod: PropTypes.shape({ firstYear: PropTypes.number, lastYear: PropTypes.number }),
};

/** Each map mode's legend, keyed like MAP_MODES; each takes the same props */
export const MODE_LEGENDS = { annual: AnnualScale, trend: TrendScale, status: StatusScale };

const Legend = ({
  maxKelp = 0,
  selectedDataSource = 'landsat',
  selectedYear = DEFAULT_YEAR,
  extentVisible = false,
  onExtentVisibilityChange,
  yearCoverage = null,
  mapMode = DEFAULT_MAP_MODE,
  trendMax = null,
  trendRange = null,
  referencePeriod = null,
  hasSearched = false,
  searchedVisible = false,
  onSearchedVisibilityChange,
}) => {
  const ModeLegend = MODE_LEGENDS[mapMode];
  const showFootprintControl = hasFootprint(selectedDataSource);

  const proseRange = formatYearRange(yearCoverage, 'prose');
  const buildTooltip = FOOTPRINT_TOOLTIPS[selectedDataSource];
  const footprintTooltip =
    proseRange && buildTooltip ? buildTooltip(proseRange) : FOOTPRINT_TOOLTIP_FALLBACK;

  return (
    <Box
      sx={{
        padding: 0,
        width: '100%',
        margin: 0,
      }}
    >
      <ModeLegend
        year={selectedYear}
        maxKelp={maxKelp}
        dataType={selectedDataSource}
        referencePeriod={referencePeriod}
        trendMax={trendMax}
        trendRange={trendRange}
      />

      <Divider sx={{ my: 0.5, borderColor: 'var(--line)' }} />

      {/* Footprint control, only for sources that ship a max-extent tileset */}
      {showFootprintControl && (
        <>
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
                    color: 'var(--ink-muted)',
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
                      stroke="var(--chart-mark)"
                      strokeWidth="1.5"
                      opacity="0.6"
                    />
                  </svg>
                  <Tooltip title={footprintTooltip} arrow placement="top">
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
              {formatYearRange(yearCoverage, 'parens')}
            </Typography>
          </Box>
        </>
      )}

      {hasSearched && (
        <SearchedControl checked={searchedVisible} onChange={onSearchedVisibilityChange} />
      )}
    </Box>
  );
};

Legend.propTypes = {
  hasSearched: PropTypes.bool, // The source has hexagons searched without stats
  searchedVisible: PropTypes.bool,
  onSearchedVisibilityChange: PropTypes.func,
  maxKelp: PropTypes.number,
  selectedDataSource: PropTypes.string,
  selectedYear: PropTypes.number,
  extentVisible: PropTypes.bool,
  onExtentVisibilityChange: PropTypes.func,
  yearCoverage: PropTypes.shape({
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
  mapMode: PropTypes.oneOf(MAP_MODE_IDS),
  trendMax: PropTypes.number,
  trendRange: PropTypes.arrayOf(PropTypes.number),
  referencePeriod: PropTypes.shape({ firstYear: PropTypes.number, lastYear: PropTypes.number }),
};

export default Legend;
