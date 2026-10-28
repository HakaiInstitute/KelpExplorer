import CloseIcon from '@mui/icons-material/Close';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { Box, Chip, Divider, IconButton, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useMemo, useRef, useState } from 'react';

import { getSpeciesColor, getSpeciesDisplayName } from '../utils/colorScale';
import { formatYearRange, speciesRecords } from '../utils/datasetYears';
import { DATASETS } from '../utils/dataSources';
import { formatOrdinal, statusTextColor } from '../utils/mapEventHandlers';
import { TREND_SCALE } from '../utils/modeScales';
import { referenceBaseline, referenceYears, statusCategory, yearStatus } from '../utils/statusMap';
import HexagonChart from './charts/HexagonChart';
import SpeciesTimeSeriesChart from './charts/SpeciesTimeSeriesChart';

// One dataset's derived year coverage, as produced by extractYearCoverage
const coverageShape = PropTypes.shape({
  years: PropTypes.arrayOf(PropTypes.number),
  firstYear: PropTypes.number,
  lastYear: PropTypes.number,
  species: PropTypes.arrayOf(PropTypes.string),
});

// Shared header for drone/ACO panels: shows selected year, per-species trend stats, and species value legend
const SpeciesSummaryHeader = ({ selectedYear, trendInfo, currentYearValue, allSpecies }) => (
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

      {trendInfo && (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          {trendInfo.hasAnySignificantTrend ? (
            trendInfo.significantTrends.map((speciesTrend) => (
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
                  <Typography variant="caption" sx={{ color: 'var(--ink-3)', fontSize: '0.7rem' }}>
                    slope
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: 'var(--ink-2)', fontWeight: 600, fontSize: '0.75rem', ml: 0.5 }}
                  >
                    {speciesTrend.slope > 0 ? '+' : ''}
                    {speciesTrend.slope.toFixed(1)} m²/yr
                  </Typography>
                </Box>

                <Divider orientation="vertical" flexItem />

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}>
                    R² = {speciesTrend.rSquared.toFixed(3)}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}>
                    p{' '}
                    {speciesTrend.pValue < 0.001
                      ? '< 0.001'
                      : speciesTrend.pValue < 0.01
                        ? '< 0.01'
                        : '< 0.05'}
                  </Typography>
                </Box>

                <Divider orientation="vertical" flexItem />

                <Chip
                  icon={
                    speciesTrend.trend === 'Increasing' ? (
                      <TrendingUpIcon fontSize="small" />
                    ) : speciesTrend.trend === 'Decreasing' ? (
                      <TrendingDownIcon fontSize="small" />
                    ) : (
                      <TrendingFlatIcon fontSize="small" />
                    )
                  }
                  label={speciesTrend.trend}
                  size="small"
                  sx={{ bgcolor: '#6b7280', color: 'white', '& .MuiChip-icon': { color: 'white' } }}
                />
              </Box>
            ))
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              {!trendInfo.insufficientData && (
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
  trendInfo: PropTypes.shape({
    hasAnySignificantTrend: PropTypes.bool,
    insufficientData: PropTypes.bool,
    significantTrends: PropTypes.arrayOf(
      PropTypes.shape({
        species: PropTypes.string,
        slope: PropTypes.number,
        rSquared: PropTypes.number,
        pValue: PropTypes.number,
        trend: PropTypes.string,
      })
    ),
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
  const [trendInfo, setTrendInfo] = useState(null);

  const dataset = DATASETS[sidebarType];
  const coverage = dataYears?.[sidebarType];
  const properties = selection?.key === sidebarType ? selection.properties : null;
  const isSpecies = dataset?.kind === 'species';

  // Memoized so the chart's effect doesn't re-run on every render
  const records = useMemo(
    () => (isSpecies ? speciesRecords(properties, coverage) : []),
    [isSpecies, properties, coverage]
  );

  // AOI data is shown in AOIRightPanel
  if (!showSidebar || !dataset || !properties) return null;

  const allSpecies = [...new Set(records.map((d) => d.species))];

  // The selected year's total (single-value) or per-species values
  const getCurrentYearValue = () => {
    if (!selectedYear) return null;

    if (!isSpecies) {
      const total = properties[`nKelp_Sum_${selectedYear}`];
      if (total === undefined) return null;
      return { total };
    }

    const yearData = records.filter((d) => d.year === selectedYear);
    if (yearData.length === 0) return null;
    return { species: Object.fromEntries(yearData.map((d) => [d.species, d.avg_area])) };
  };

  const getCurrentTrendInfo = () => trendInfo;
  // Fitted change across the trend map's range, % of mean area: what its hexagon is coloured by
  const trendChange =
    trendRange && trendInfo ? trendInfo.pctPerYear * (trendRange[1] - trendRange[0]) : null;

  const baseline =
    referencePeriod && !isSpecies ? referenceBaseline(properties, referenceYears(coverage)) : null;
  const status = baseline && yearStatus(getCurrentYearValue()?.total, baseline);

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
                    color: getCurrentYearValue() ? 'var(--ink-2)' : 'var(--ink-4)',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    fontStyle: getCurrentYearValue() ? 'normal' : 'italic',
                  }}
                >
                  {getCurrentYearValue()
                    ? `${Math.round(getCurrentYearValue().total).toLocaleString()} m²`
                    : 'Insufficient data'}
                </Typography>
              </Box>

              {baseline && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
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
                      <Typography
                        variant="caption"
                        title="The selected year's percentile among the reference years — what the status map colours"
                        sx={{
                          color: statusTextColor(status.score),
                          fontSize: '0.85rem',
                          fontWeight: 600,
                        }}
                      >
                        {statusCategory(status.score).label}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'var(--ink-3)', fontSize: '0.75rem' }}
                      >
                        {formatOrdinal(status.percentile)} percentile ·{' '}
                        {Math.round(status.percent).toLocaleString()}% of median
                      </Typography>
                    </>
                  )}
                </Box>
              )}

              {!baseline && getCurrentTrendInfo() && (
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
                    <Typography
                      variant="caption"
                      sx={{ color: 'var(--ink-3)', fontSize: '0.75rem' }}
                    >
                      {formatYearRange({ firstYear: trendRange[0], lastYear: trendRange[1] })}
                    </Typography>
                  )}
                  {getCurrentTrendInfo().isSignificant ? (
                    <>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box sx={{ width: 24, height: 0, borderTop: '2px dashed #ef4444' }} />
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
                          {getCurrentTrendInfo().slope > 0 ? '+' : ''}
                          {getCurrentTrendInfo().slope.toFixed(1)} m²/yr
                        </Typography>
                        <Typography
                          variant="caption"
                          title="Slope as % of this hexagon's mean area, per year and across the range — the trend map colours by the latter"
                          sx={{
                            // The hexagon's colour on the trend map
                            color:
                              trendMax && trendChange !== null
                                ? TREND_SCALE.color(trendChange, { trendMax })
                                : 'var(--ink-3)',
                            fontSize: '0.75rem',
                          }}
                        >
                          ({formatSignedFixed(getCurrentTrendInfo().pctPerYear, 1)} %/yr
                          {trendChange !== null && `, ${formatSignedFixed(trendChange, 0)} %`})
                        </Typography>
                      </Box>

                      <Divider orientation="vertical" flexItem />

                      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                        <Typography
                          variant="caption"
                          sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}
                        >
                          R² = {getCurrentTrendInfo().rSquared.toFixed(3)}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: 'var(--ink-2)', fontSize: '0.75rem' }}
                        >
                          p{' '}
                          {getCurrentTrendInfo().pValue < 0.001
                            ? '< 0.001'
                            : getCurrentTrendInfo().pValue < 0.01
                              ? '< 0.01'
                              : '< 0.05'}
                        </Typography>
                      </Box>

                      <Divider orientation="vertical" flexItem />

                      <Chip
                        icon={
                          getCurrentTrendInfo().trend === 'Increasing' ? (
                            <TrendingUpIcon fontSize="small" />
                          ) : getCurrentTrendInfo().trend === 'Decreasing' ? (
                            <TrendingDownIcon fontSize="small" />
                          ) : (
                            <TrendingFlatIcon fontSize="small" />
                          )
                        }
                        label={getCurrentTrendInfo().trend}
                        size="small"
                        sx={{
                          bgcolor: '#6b7280',
                          color: 'white',
                          '& .MuiChip-icon': { color: 'white' },
                        }}
                      />
                    </>
                  ) : (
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
          )}

          <Box ref={chartRef} sx={{ mb: 0 }}>
            {isSpecies ? (
              <>
                <SpeciesSummaryHeader
                  selectedYear={selectedYear}
                  trendInfo={trendInfo}
                  currentYearValue={getCurrentYearValue()}
                  allSpecies={allSpecies}
                />
                <Box sx={{ position: 'relative' }}>
                  <SpeciesTimeSeriesChart
                    data={records}
                    selectedYear={selectedYear}
                    dataSource={sidebarType}
                    noDataMessage="No data available for this location"
                    layerMaxKelp={maxKelp[sidebarType]}
                    onTrendInfoChange={setTrendInfo}
                    hasSignificantTrend={trendInfo?.hasAnySignificantTrend}
                    yearCoverage={coverage}
                  />
                  {trendInfo?.hasMissingData && <InsufficientDataLabel bottom={-10} />}
                </Box>
              </>
            ) : (
              <Box sx={{ position: 'relative' }}>
                <HexagonChart
                  selectedHexagon={properties}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setTrendInfo}
                  dataType={sidebarType}
                  layerMaxKelp={maxKelp[sidebarType]}
                  yearCoverage={coverage}
                  trendRange={trendRange}
                  referenceMedian={baseline?.median ?? null}
                  showTrendLine={!baseline}
                />
                {trendInfo?.hasMissingData && <InsufficientDataLabel bottom={-10} />}
              </Box>
            )}
          </Box>
        </Box>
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
