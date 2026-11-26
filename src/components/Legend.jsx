import { Box, Checkbox, FormControlLabel, Tooltip, Typography } from '@mui/material';
import PropTypes from 'prop-types';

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

const CAPTION_SX = { fontSize: '0.75rem', fontWeight: 400, letterSpacing: '0.01em' };

// What the bar measures, under its labels
const NOTE_SX = {
  ...CAPTION_SX,
  display: 'block',
  mt: 0.75,
  lineHeight: 1.4,
  color: 'var(--ink-3)',
};

/** The legend's title: what the map is showing, and when */
const LegendTitle = ({ children }) => (
  <Typography
    component="h2"
    sx={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--ink-1)', lineHeight: 1.3, mb: 1 }}
  >
    {children}
  </Typography>
);

LegendTitle.propTypes = { children: PropTypes.node };

/** Overlay checkbox with a map swatch; the label carries its explanation as a tooltip */
const LayerToggle = ({ checked, onChange, swatch, label, tooltip, detail }) => (
  <FormControlLabel
    control={
      <Checkbox
        checked={checked}
        onChange={(e) => onChange?.(e.target.checked)}
        size="small"
        sx={{ p: 0.5, color: 'var(--ink-muted)', '&.Mui-checked': { color: 'primary.main' } }}
      />
    }
    label={
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        {swatch}
        <Tooltip title={tooltip} arrow placement="top">
          <Typography
            sx={{ fontSize: '0.8125rem', color: 'text.primary', cursor: 'help', lineHeight: 1.3 }}
          >
            {label}
            {detail && (
              <Box component="span" sx={{ display: 'block', ...CAPTION_SX, color: 'var(--ink-3)' }}>
                {detail}
              </Box>
            )}
          </Typography>
        </Tooltip>
      </Box>
    }
    sx={{ ml: -0.5, mr: 0, alignItems: 'center' }}
  />
);

LayerToggle.propTypes = {
  checked: PropTypes.bool,
  onChange: PropTypes.func,
  swatch: PropTypes.node,
  label: PropTypes.string,
  tooltip: PropTypes.string,
  detail: PropTypes.string,
};

/** Hatch drawn by each source's -nodata layer */
const NoDataSwatch = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.25 }}>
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
  <LayerToggle
    checked={checked}
    onChange={onChange}
    swatch={
      <svg width="20" height="20" viewBox="0 0 24 24" style={{ flexShrink: 0 }} aria-hidden>
        <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="var(--searched-wash)" />
      </svg>
    }
    label="All searched areas"
    tooltip="Hexagons we searched that showed no kelp, or too little for statistics"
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
    <Box>
      <LegendTitle>Kelp area in {year}</LegendTitle>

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
          <Box sx={{ position: 'relative', height: 18, mt: 0.5, color: 'text.secondary' }}>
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
              {`≥${maxValue.toLocaleString()} m²`}
            </Typography>
          </Box>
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

// Trend mode only shows datasets with a trendMax; without one there is no bar to draw
const TrendScale = ({ trendMax: max, trendRange: range, ...props }) =>
  max ? (
    <Box>
      <LegendTitle>
        Kelp trend{range && `, ${formatYearRange({ firstYear: range[0], lastYear: range[1] })}`}
      </LegendTitle>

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
      <Typography variant="caption" sx={NOTE_SX}>
        Change across the range, as % of mean area
      </Typography>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.25 }}>
        <Box
          sx={{
            width: 24,
            height: 14,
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
    </Box>
  ) : (
    <AnnualScale {...props} />
  );

TrendScale.propTypes = {
  trendMax: PropTypes.number,
  trendRange: PropTypes.arrayOf(PropTypes.number),
};

const StatusScale = ({ year, referencePeriod, compact = false }) => {
  const period = formatYearRange(referencePeriod);
  const categories = STATUS_CATEGORIES;
  return (
    <Box>
      <LegendTitle>Kelp status in {year}</LegendTitle>

      {/* The mobile strip shows only its top, so lead with all five as one bar */}
      {compact && (
        <Box sx={{ mb: 1 }}>
          <Box sx={{ display: 'flex', height: 14, borderRadius: 0.5, overflow: 'hidden' }}>
            {categories.map(({ score }) => (
              <Box key={score} sx={{ flex: 1, backgroundColor: STATUS_SCALE.color(score) }} />
            ))}
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.25 }}>
            <Typography variant="caption" sx={CAPTION_SX}>
              {categories[0].label}
            </Typography>
            <Typography variant="caption" sx={CAPTION_SX}>
              {categories[categories.length - 1].label}
            </Typography>
          </Box>
        </Box>
      )}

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
      <Typography variant="caption" sx={NOTE_SX}>
        Percentile of each hexagon&apos;s {period ? `${period} ` : 'reference '}areas
      </Typography>
      <NoDataSwatch />
    </Box>
  );
};

StatusScale.propTypes = {
  compact: PropTypes.bool,
  year: PropTypes.number,
  referencePeriod: PropTypes.shape({ firstYear: PropTypes.number, lastYear: PropTypes.number }),
};

/** Each map mode's legend, keyed like MAP_MODES; each takes the same props */
export const MODE_LEGENDS = { annual: AnnualScale, trend: TrendScale, status: StatusScale };

/** The active mode's colour key */
const Legend = ({
  maxKelp = 0,
  selectedDataSource = 'landsat',
  selectedYear = DEFAULT_YEAR,
  mapMode = DEFAULT_MAP_MODE,
  trendMax = null,
  trendRange = null,
  referencePeriod = null,
  compact = false,
}) => {
  const ModeLegend = MODE_LEGENDS[mapMode];
  return (
    <ModeLegend
      compact={compact}
      year={selectedYear}
      maxKelp={maxKelp}
      dataType={selectedDataSource}
      referencePeriod={referencePeriod}
      trendMax={trendMax}
      trendRange={trendRange}
    />
  );
};

Legend.propTypes = {
  compact: PropTypes.bool, // The collapsible mobile strip
  maxKelp: PropTypes.number,
  selectedDataSource: PropTypes.string,
  selectedYear: PropTypes.number,
  mapMode: PropTypes.oneOf(MAP_MODE_IDS),
  trendMax: PropTypes.number,
  trendRange: PropTypes.arrayOf(PropTypes.number),
  referencePeriod: PropTypes.shape({ firstYear: PropTypes.number, lastYear: PropTypes.number }),
};

/** Overlay checkboxes for the active source: its footprint and its searched hexagons */
export const MapLayers = ({
  selectedDataSource = 'landsat',
  extentVisible = false,
  onExtentVisibilityChange,
  yearCoverage = null,
  hasSearched = false,
  searchedVisible = false,
  onSearchedVisibilityChange,
}) => {
  const proseRange = formatYearRange(yearCoverage, 'prose');
  const buildTooltip = FOOTPRINT_TOOLTIPS[selectedDataSource];
  const footprintTooltip =
    proseRange && buildTooltip ? buildTooltip(proseRange) : FOOTPRINT_TOOLTIP_FALLBACK;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
      {/* Footprint control, only for sources that ship a max-extent tileset */}
      {hasFootprint(selectedDataSource) && (
        <LayerToggle
          checked={extentVisible}
          onChange={(checked) => onExtentVisibilityChange?.(checked, selectedDataSource)}
          swatch={
            <svg width="20" height="20" viewBox="0 0 24 24" style={{ flexShrink: 0 }} aria-hidden>
              <polygon
                points="3,5 8,3 16,4 21,7 22,12 19,19 15,21 7,20 2,15 1,9"
                fill="none"
                stroke="var(--chart-mark)"
                strokeWidth="1.5"
                opacity="0.6"
              />
            </svg>
          }
          label="Kelp forest footprint"
          detail={formatYearRange(yearCoverage)}
          tooltip={footprintTooltip}
        />
      )}

      {hasSearched && (
        <SearchedControl checked={searchedVisible} onChange={onSearchedVisibilityChange} />
      )}
    </Box>
  );
};

MapLayers.propTypes = {
  selectedDataSource: PropTypes.string,
  extentVisible: PropTypes.bool,
  onExtentVisibilityChange: PropTypes.func,
  yearCoverage: PropTypes.shape({
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
  hasSearched: PropTypes.bool, // The source has hexagons searched without stats
  searchedVisible: PropTypes.bool,
  onSearchedVisibilityChange: PropTypes.func,
};

export default Legend;
