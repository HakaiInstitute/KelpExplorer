import CloseIcon from '@mui/icons-material/esm/Close';
import TrendingDownIcon from '@mui/icons-material/esm/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/esm/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/esm/TrendingUp';
import { Box, Chip, Divider, IconButton, Paper, Tooltip, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useMemo, useRef, useState } from 'react';

import { useDevice } from '../hooks/useDevice';
import { getSpeciesColor, getSpeciesDisplayName } from '../utils/colorScale';
import { formatYearRange } from '../utils/datasetYears';
import { DATASETS } from '../utils/dataSources';
import {
  featureSeries,
  formatPValue,
  speciesTrendSummary,
  trendColor,
  trendLabel,
} from '../utils/featureSeries';
import { formatOrdinal, statusTextColor } from '../utils/mapEventHandlers';
import { TREND_SCALE } from '../utils/modeScales';
import { statusCategory } from '../utils/statusMap';
import BottomSheet from './BottomSheet';
import LandsatTimeSeriesChart from './charts/LandsatTimeSeriesChart';
import SpeciesTimeSeriesChart from './charts/SpeciesTimeSeriesChart';
import MethodsInfo from './MethodsInfo';

// One dataset's derived year coverage, as produced by extractYearCoverage
const coverageShape = PropTypes.shape({
  years: PropTypes.arrayOf(PropTypes.number),
  firstYear: PropTypes.number,
  lastYear: PropTypes.number,
  species: PropTypes.arrayOf(PropTypes.string),
});

// trendShape: a trendOf result (featureSeries.js)
const trendShape = PropTypes.shape({
  status: PropTypes.string,
  slope: PropTypes.number,
  phi: PropTypes.number,
  pValue: PropTypes.number,
});

/** Increasing / Decreasing chip, coloured like the trend map */
const TrendChip = ({ trend }) => (
  <Chip
    icon={
      trend.status === 'increasing' ? (
        <TrendingUpIcon fontSize="small" />
      ) : trend.status === 'decreasing' ? (
        <TrendingDownIcon fontSize="small" />
      ) : (
        <TrendingFlatIcon fontSize="small" />
      )
    }
    label={trendLabel(trend)}
    size="small"
    sx={{ bgcolor: trendColor(trend), color: 'white', '& .MuiChip-icon': { color: 'white' } }}
  />
);

TrendChip.propTypes = { trend: trendShape.isRequired };

// Shared header for drone/ACO panels: shows selected year, per-species trend stats, and species value legend
const SpeciesSummaryHeader = ({ selectedYear, summary, currentYearValue, allSpecies }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mb: 1 }}>
    {/* Top row: Year and trend stats */}
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      <Typography
        variant="caption"
        sx={{ color: 'var(--ink-2)', fontSize: '0.7rem', fontWeight: 600 }}
      >
        {selectedYear}
      </Typography>

      {summary && (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            {summary.significant.length > 0 ? (
              summary.significant.map((speciesTrend) => (
                <Box
                  key={speciesTrend.species}
                  sx={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    mb: 0.5,
                    gap: 2,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      color: getSpeciesColor(speciesTrend.species),
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      fontStyle: speciesTrend.species !== 'Mixed' ? 'italic' : 'normal',
                    }}
                  >
                    {getSpeciesDisplayName(speciesTrend.species, true)}:
                  </Typography>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Box
                      sx={{
                        width: 24,
                        height: 0,
                        borderTop: `2px dashed ${getSpeciesColor(speciesTrend.species)}`,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{ color: 'var(--ink-3)', fontSize: '0.7rem' }}
                    >
                      slope
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: 'var(--ink-2)', fontWeight: 600, fontSize: '0.75rem', ml: 0.5 }}
                    >
                      {speciesTrend.slope > 0 ? '+' : ''}
                      {Math.round(speciesTrend.slope).toLocaleString()} m²/yr
                    </Typography>
                  </Box>

                  <Divider orientation="vertical" flexItem />

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography
                      variant="caption"
                      sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}
                    >
                      AR(1) φ {speciesTrend.phi.toFixed(2)}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}
                    >
                      {formatPValue(speciesTrend.pValue)}
                    </Typography>
                  </Box>

                  <Divider orientation="vertical" flexItem />

                  <TrendChip trend={speciesTrend} />
                </Box>
              ))
            ) : (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                {!summary.insufficientData && (
                  <Typography
                    variant="caption"
                    sx={{ color: 'var(--ink-3)', fontSize: '0.75rem', fontStyle: 'italic' }}
                  >
                    No significant trend
                  </Typography>
                )}
              </Box>
            )}
          </Box>
          {summary.significant.length > 0 && <MethodsInfo method="trend" />}
        </Box>
      )}
    </Box>

    {/* Bottom row: Species legend with values */}
    <Box>
      {allSpecies.length > 1 ? (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
          {allSpecies.map((species) => {
            const value = currentYearValue?.species?.[species];
            return (
              <Box
                key={species}
                sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25 }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Box
                    sx={{
                      width: 12,
                      height: 9,
                      bgcolor: getSpeciesColor(species),
                      borderRadius: 0.5,
                    }}
                  />
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '0.7rem',
                      color: 'var(--ink-2)',
                      fontStyle: species !== 'Mixed' ? 'italic' : 'normal',
                    }}
                  >
                    {getSpeciesDisplayName(species)}
                  </Typography>
                </Box>
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: '0.7rem',
                    color: value !== undefined ? 'var(--ink-3)' : 'var(--ink-4)',
                    fontWeight: 600,
                    fontStyle: value !== undefined ? 'normal' : 'italic',
                  }}
                >
                  {value !== undefined ? `${Math.round(value).toLocaleString()} m²` : 'No data'}
                </Typography>
              </Box>
            );
          })}
        </Box>
      ) : currentYearValue?.species ? (
        Object.entries(currentYearValue.species).map(([species, value]) => (
          <Typography
            key={species}
            variant="caption"
            sx={{
              color: getSpeciesColor(species),
              fontSize: '0.75rem',
              fontWeight: 600,
              fontStyle: species !== 'Mixed' ? 'italic' : 'normal',
              lineHeight: 1.3,
            }}
          >
            {getSpeciesDisplayName(species, true)}: {Math.round(value).toLocaleString()} m²
          </Typography>
        ))
      ) : (
        <Typography
          variant="caption"
          sx={{
            color: 'var(--ink-4)',
            fontSize: '0.75rem',
            fontWeight: 600,
            fontStyle: 'italic',
            lineHeight: 1.3,
          }}
        >
          Insufficient data
        </Typography>
      )}
    </Box>
  </Box>
);

SpeciesSummaryHeader.propTypes = {
  selectedYear: PropTypes.number,
  // speciesTrendSummary of the feature's per-species trends
  summary: PropTypes.shape({
    insufficientData: PropTypes.bool,
    significant: PropTypes.arrayOf(trendShape),
  }),
  currentYearValue: PropTypes.shape({
    total: PropTypes.number,
    species: PropTypes.objectOf(PropTypes.number),
  }),
  allSpecies: PropTypes.arrayOf(PropTypes.string).isRequired,
};

const BottomBar = ({
  showSidebar,
  sidebarType,
  selection,
  setShowSidebar,
  selectedYear,
  maxKelp = {},
  dataYears,
  trendRange = null, // [start, end] of the trend map's range; null outside trend mode
  trendMax = null, // Trend map colour-scale max (% change); null outside trend mode
  referencePeriod = null, // { firstYear, lastYear } of the status baseline; null outside status mode
}) => {
  const chartRef = useRef(null);
  const { isMobile } = useDevice();

  // Closing clears the selection; the mobile sheet keeps the last one to slide out with
  const [lastSelection, setLastSelection] = useState(selection);
  if (selection && selection !== lastSelection) setLastSelection(selection);
  const shown = isMobile ? (selection ?? lastSelection) : selection;

  const dataset = DATASETS[sidebarType];
  const coverage = dataYears?.[sidebarType];
  const properties = shown?.key === sidebarType ? shown.properties : null;
  const isSpecies = dataset?.kind === 'species';
  // Primitives, so a new array with the same years doesn't refit
  const [trendStart, trendEnd] = trendRange ?? [];

  // Memoized so the charts' effects only re-run when the feature or range changes
  const series = useMemo(
    () => (dataset && properties ? featureSeries(properties, sidebarType, coverage) : null),
    [dataset, properties, sidebarType, coverage]
  );
  const trend = useMemo(
    () =>
      series?.kind === 'single'
        ? series.trend(trendStart == null ? null : [trendStart, trendEnd])
        : null,
    [series, trendStart, trendEnd]
  );
  const speciesTrends = useMemo(
    () => (series?.kind === 'species' ? series.trend() : null),
    [series]
  );

  // Mobile keeps the sheet mounted so it slides in and out
  const mobileSheet = (content) => (
    <BottomSheet
      open={showSidebar && !!series}
      // Opens to its content's height; dragging down closes it
      snap="full"
      onSnapChange={(snap) => snap === 'peek' && setShowSidebar(false)}
      onClose={() => setShowSidebar(false)}
      // Covers the TimeSlider too, leaving more of the map above it
      bottom={0}
      // Stops below the legend strip, so the colours keep their key
      fullHeight="calc(var(--viewport-height) - var(--mobile-map-top))"
      label={dataset?.panelTitle ?? 'Feature details'}
    >
      {content}
    </BottomSheet>
  );

  // AOI data is shown in AOIRightPanel
  if (!series) return isMobile ? mobileSheet(null) : null;
  if (!showSidebar && !isMobile) return null;

  const allSpecies = [...new Set((series.records ?? []).map((d) => d.species))];
  const currentValue = selectedYear ? series.value(selectedYear) : null;
  // Fitted change across the trend map's range, % of mean area: what its hexagon is coloured by
  const trendChange = trendRange && trend ? trend.change : null;

  const statusInfo = referencePeriod && !isSpecies ? series.status(selectedYear) : null;
  const baseline = statusInfo?.baseline ?? null;
  const status = statusInfo?.status ?? null;

  const panel = (
    <>
      {/* Compact Header */}
      <Box
        sx={{
          padding: '8px 16px',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--line-2)',
        }}
      >
        <Typography variant="h6" component="h2" sx={{ fontWeight: 600, fontSize: '1rem' }}>
          {dataset.panelTitle}
        </Typography>
        <IconButton
          onClick={() => setShowSidebar(false)}
          sx={{
            color: 'black',
            '&:hover': { backgroundColor: 'var(--surface-muted)' },
          }}
          size="small"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Chart and Stats Content */}
      <Box sx={{ padding: 1.5, overflowY: 'visible', maxHeight: 'none' }}>
        {!isSpecies && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 1,
              gap: 2,
              // Keep each value on one line; whole groups wrap if the panel is too narrow
              '& .MuiTypography-root': { whiteSpace: 'nowrap' },
              ...(isMobile && { flexWrap: 'wrap', rowGap: 0.5 }),
            }}
          >
            {/* Current year value display */}
            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
              <Typography
                variant="caption"
                sx={{ color: 'var(--ink-2)', fontSize: '0.7rem', fontWeight: 600 }}
              >
                {selectedYear}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: currentValue !== null ? 'var(--ink-2)' : 'var(--ink-4)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  fontStyle: currentValue !== null ? 'normal' : 'italic',
                }}
              >
                {currentValue !== null
                  ? `${Math.round(currentValue).toLocaleString()} m²`
                  : 'Insufficient data'}
              </Typography>
            </Box>

            {baseline && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  ...(isMobile && { flexWrap: 'wrap', rowGap: 0.5 }),
                }}
              >
                <Box sx={{ width: 24, height: 0, borderTop: '2px dashed var(--chart-mark)' }} />
                <Typography variant="caption" sx={{ color: 'var(--ink-3)', fontSize: '0.75rem' }}>
                  {formatYearRange(referencePeriod)} median
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: 'var(--ink-2)', fontSize: '0.75rem', fontWeight: 600 }}
                >
                  {baseline.median > 0
                    ? `${Math.round(baseline.median).toLocaleString()} m²`
                    : baseline.baseline === 'ephemeral'
                      ? 'none (ephemeral kelp)'
                      : 'too few years'}
                </Typography>
                {status && (
                  <>
                    <Divider orientation="vertical" flexItem />
                    <Tooltip title="The selected year's percentile among the reference years — what the status map colours">
                      <Typography
                        variant="caption"
                        sx={{
                          color: statusTextColor(status.score),
                          fontSize: '0.85rem',
                          fontWeight: 600,
                        }}
                      >
                        {statusCategory(status.score).label}
                      </Typography>
                    </Tooltip>
                    <Typography
                      variant="caption"
                      sx={{ color: 'var(--ink-3)', fontSize: '0.75rem' }}
                    >
                      {formatOrdinal(status.percentile)} percentile ·{' '}
                      {Math.round(status.percent).toLocaleString()}% of median
                    </Typography>
                    <MethodsInfo method="status" />
                  </>
                )}
              </Box>
            )}

            {!baseline && trend && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  flexWrap: 'wrap',
                  columnGap: 2,
                  rowGap: 0.5,
                }}
              >
                {trendRange && (
                  <Typography variant="caption" sx={{ color: 'var(--ink-3)', fontSize: '0.75rem' }}>
                    {formatYearRange({ firstYear: trendRange[0], lastYear: trendRange[1] })}
                  </Typography>
                )}
                {trend.isSignificant ? (
                  <>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box
                        sx={{
                          width: 24,
                          height: 0,
                          borderTop: `2px dashed ${trendColor(trend)}`,
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{ color: 'var(--ink-3)', fontSize: '0.7rem' }}
                      >
                        slope
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          color: 'var(--ink-2)',
                          fontWeight: 600,
                          fontSize: '0.75rem',
                          ml: 0.5,
                        }}
                      >
                        {trend.slope > 0 ? '+' : ''}
                        {Math.round(trend.slope).toLocaleString()} m²/yr
                      </Typography>
                      <Tooltip title="Slope as % of this hexagon's mean area, per year and across the range — the trend map colours by the latter">
                        <Typography
                          variant="caption"
                          sx={{
                            // The hexagon's colour on the trend map
                            color:
                              trendMax && trendChange !== null
                                ? TREND_SCALE.color(trendChange, { trendMax })
                                : 'var(--ink-3)',
                            fontSize: '0.75rem',
                          }}
                        >
                          ({formatSignedFixed(trend.pctPerYear, 1)} %/yr
                          {trendChange !== null && `, ${formatSignedFixed(trendChange, 0)} %`})
                        </Typography>
                      </Tooltip>
                    </Box>

                    <Divider orientation="vertical" flexItem />

                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography
                        variant="caption"
                        sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}
                      >
                        AR(1) φ {trend.phi.toFixed(2)}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}
                      >
                        {formatPValue(trend.pValue)}
                      </Typography>
                    </Box>

                    <Divider orientation="vertical" flexItem />

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TrendChip trend={trend} />
                      <MethodsInfo method="trend" />
                    </Box>
                  </>
                ) : (
                  <Typography
                    variant="caption"
                    sx={{ color: 'var(--ink-3)', fontSize: '0.75rem', fontStyle: 'italic' }}
                  >
                    {trendLabel(trend)}
                  </Typography>
                )}
              </Box>
            )}
          </Box>
        )}

        <Box ref={chartRef} sx={{ mb: 0 }}>
          {isSpecies ? (
            <>
              <SpeciesSummaryHeader
                selectedYear={selectedYear}
                summary={speciesTrendSummary(speciesTrends)}
                currentYearValue={currentValue}
                allSpecies={allSpecies}
              />
              <Box sx={{ position: 'relative' }}>
                <SpeciesTimeSeriesChart
                  data={series.records}
                  selectedYear={selectedYear}
                  dataSource={sidebarType}
                  noDataMessage="No data available for this location"
                  layerMaxKelp={maxKelp[sidebarType]}
                  speciesTrends={speciesTrends}
                  yearCoverage={coverage}
                />
                {series.hasMissingData && <InsufficientDataLabel bottom={-10} />}
              </Box>
            </>
          ) : (
            <Box sx={{ position: 'relative' }}>
              <LandsatTimeSeriesChart
                points={series.points}
                trend={baseline ? null : trend}
                selectedYear={selectedYear}
                dataType={sidebarType}
                layerMaxKelp={maxKelp[sidebarType]}
                yearCoverage={coverage}
                trendRange={trendRange}
                referenceMedian={baseline?.median ?? null}
              />
              {series.hasMissingData && <InsufficientDataLabel bottom={-10} />}
            </Box>
          )}
        </Box>
      </Box>
    </>
  );

  if (isMobile) return mobileSheet(panel);

  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: showSidebar ? 82 : -500, // Position above TimeSlider (which is at bottom: 6)
        left: '50%',
        transform: 'translateX(-50%)',
        width: '90%',
        maxWidth: 700,
        zIndex: 999, // Below TimeSlider (which is 1000)
        transition: 'bottom 0.3s ease-in-out',
        pointerEvents: showSidebar ? 'auto' : 'none',
      }}
    >
      <Paper
        elevation={8}
        sx={{
          height: 'fit-content',
          maxHeight: '45vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 2,
          overflow: 'hidden',
          background: 'linear-gradient(to bottom, var(--surface), var(--surface-end))',
        }}
      >
        {panel}
      </Paper>
    </Box>
  );
};

BottomBar.propTypes = {
  showSidebar: PropTypes.bool,
  sidebarType: PropTypes.oneOf([...Object.keys(DATASETS), 'aoi']),
  // Properties carry dynamic `nKelp_Sum_<year>` keys, so they can't be a fixed shape
  selection: PropTypes.shape({ key: PropTypes.string, properties: PropTypes.object }),
  setShowSidebar: PropTypes.func.isRequired,
  selectedYear: PropTypes.number,
  maxKelp: PropTypes.objectOf(PropTypes.number),
  dataYears: PropTypes.objectOf(coverageShape),
  trendRange: PropTypes.arrayOf(PropTypes.number),
  trendMax: PropTypes.number,
  referencePeriod: PropTypes.shape({ firstYear: PropTypes.number, lastYear: PropTypes.number }),
};

const formatSignedFixed = (value, digits) => `${value > 0 ? '+' : ''}${value.toFixed(digits)}`;

// Small "Insufficient data" label shown below charts when hasMissingData is true
const InsufficientDataLabel = ({ bottom }) => (
  <Box
    sx={{
      position: 'absolute',
      bottom,
      left: 6,
      display: 'flex',
      alignItems: 'center',
      gap: 0.5,
    }}
  >
    <Box
      sx={{
        width: 12,
        height: 12,
        border: '1px solid var(--chart-mark)',
        bgcolor: 'var(--surface)',
        opacity: 0.1,
      }}
    />
    <Typography variant="caption" sx={{ color: 'var(--ink-3)', fontSize: '0.7rem' }}>
      Insufficient data
    </Typography>
  </Box>
);

InsufficientDataLabel.propTypes = {
  bottom: PropTypes.number.isRequired,
};

export default BottomBar;
