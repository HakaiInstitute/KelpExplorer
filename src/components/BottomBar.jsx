import CloseIcon from '@mui/icons-material/Close';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { Box, Chip, Divider, IconButton, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useRef, useState } from 'react';

import { getPixelToM2, getSpeciesColor, getSpeciesDisplayName } from '../utils/colorScale';
import ACOChart from './charts/ACOChart';
import DroneChart from './charts/DroneChart';
import HexagonChart from './charts/HexagonChart';
import SubareasChart from './charts/SubareasChart';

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
      <Typography variant="caption" sx={{ color: '#374151', fontSize: '0.7rem', fontWeight: 600 }}>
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
                  <Typography variant="caption" sx={{ color: '#6b7280', fontSize: '0.7rem' }}>
                    slope
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: '#374151', fontWeight: 600, fontSize: '0.75rem', ml: 0.5 }}
                  >
                    {speciesTrend.slope > 0 ? '+' : ''}
                    {speciesTrend.slope.toFixed(1)} m²/yr
                  </Typography>
                </Box>

                <Divider orientation="vertical" flexItem />

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: '#374151', fontSize: '0.75rem' }}>
                    R² = {speciesTrend.rSquared.toFixed(3)}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#374151', fontSize: '0.75rem' }}>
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
                  sx={{ color: '#6b7280', fontSize: '0.75rem', fontStyle: 'italic' }}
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
                      color: '#374151',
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
                    color: value !== undefined ? '#6b7280' : '#9ca3af',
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
            color: '#9ca3af',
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
  selectedHexagon,
  selectedDronePolygon,
  selectedACOPolygon,
  selectedRegion,
  droneKelpData,
  acoKelpData,
  setShowSidebar,
  selectedYear,
  overallMaxKelp,
  droneMaxKelp,
  acoMaxKelp,
  regionMaxKelp,
  sentinelMaxKelp,
  planetMaxKelp,
}) => {
  const chartRef = useRef(null);
  const [hexagonTrendInfo, setHexagonTrendInfo] = useState(null);
  const [regionTrendInfo, setRegionTrendInfo] = useState(null);
  const [droneTrendInfo, setDroneTrendInfo] = useState(null);
  const [acoTrendInfo, setAcoTrendInfo] = useState(null);

  // AOI data is now shown in AOIRightPanel — skip rendering for AOI
  if (!showSidebar || sidebarType === 'aoi') return null;

  // Helper function to get current trend info based on sidebar type
  const getCurrentTrendInfo = () => {
    if (sidebarType === 'hexagon' || sidebarType === 'sentinel' || sidebarType === 'planet')
      return hexagonTrendInfo;
    if (sidebarType === 'region') return regionTrendInfo;
    if (sidebarType === 'drone') return droneTrendInfo;
    if (sidebarType === 'aco') return acoTrendInfo;
    return null;
  };

  // Helper function to get all species for the selected site/region (across all years)
  const getAllSpecies = () => {
    if (sidebarType === 'drone' && selectedDronePolygon && droneKelpData) {
      const siteName = selectedDronePolygon.properties?.siteName || selectedDronePolygon.siteName;
      if (!siteName) return [];
      const siteData = droneKelpData.filter((d) => d.siteName === siteName);
      const speciesSet = new Set(siteData.map((d) => d.species));
      return Array.from(speciesSet);
    }

    if (sidebarType === 'aco' && selectedACOPolygon && acoKelpData) {
      const regionData = acoKelpData.filter((d) => d.Regn_name === selectedACOPolygon.regionName);
      const speciesSet = new Set(regionData.map((d) => d.species));
      return Array.from(speciesSet);
    }

    return [];
  };

  // Helper function to get current year's value for selected hexagon
  const getCurrentYearValue = () => {
    if (!selectedYear) return null;

    if (
      (sidebarType === 'hexagon' || sidebarType === 'sentinel' || sidebarType === 'planet') &&
      selectedHexagon
    ) {
      const key = `nKelp_Sum_${selectedYear}`;
      const pixelValue = selectedHexagon[key];
      if (pixelValue === undefined) return null;
      const PIXEL_TO_M2 = getPixelToM2(
        sidebarType === 'sentinel' ? 'sentinel' : sidebarType === 'planet' ? 'planet' : 'satellite'
      );
      return { total: pixelValue * PIXEL_TO_M2 };
    }

    if (sidebarType === 'region' && selectedRegion) {
      const key = `nKelp_Sum_${selectedYear}`;
      const pixelValue = selectedRegion[key];
      if (pixelValue === undefined) return null;
      const PIXEL_TO_M2 = getPixelToM2('satellite');
      return { total: pixelValue * PIXEL_TO_M2 };
    }

    if (sidebarType === 'drone' && selectedDronePolygon && droneKelpData) {
      const siteName = selectedDronePolygon.properties?.siteName || selectedDronePolygon.siteName;
      if (!siteName) return null;
      const yearData = droneKelpData.filter(
        (d) => d.siteName === siteName && d.year === selectedYear
      );
      if (yearData.length === 0) return null;
      const speciesValues = {};
      yearData.forEach((d) => {
        speciesValues[d.species] = d.avg_area;
      });
      return { species: speciesValues };
    }

    if (sidebarType === 'aco' && selectedACOPolygon && acoKelpData) {
      const yearData = acoKelpData.filter(
        (d) => d.Regn_name === selectedACOPolygon.regionName && d.year === selectedYear
      );
      if (yearData.length === 0) return null;
      const speciesValues = {};
      yearData.forEach((d) => {
        speciesValues[d.species] = d.avg_area;
      });
      return { species: speciesValues };
    }

    return null;
  };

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
          background: 'linear-gradient(to bottom, #ffffff, #fafafa)',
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
            borderBottom: '1px solid rgba(0, 0, 0, 0.12)',
          }}
        >
          <Typography variant="h6" component="h2" sx={{ fontWeight: 600, fontSize: '1rem' }}>
            {sidebarType === 'hexagon'
              ? 'Landsat satellite data'
              : sidebarType === 'sentinel'
                ? 'Sentinel-2 satellite data'
                : sidebarType === 'planet'
                  ? 'Planet satellite data'
                  : sidebarType === 'aco'
                    ? 'Airplane Survey Data'
                    : sidebarType === 'region'
                      ? 'Landsat satellite data'
                      : 'Drone Survey Data'}
          </Typography>
          <IconButton
            onClick={() => setShowSidebar(false)}
            sx={{
              color: 'black',
              '&:hover': { backgroundColor: 'rgba(0, 0, 0, 0.04)' },
            }}
            size="small"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Chart and Stats Content */}
        <Box sx={{ padding: 1.5, overflowY: 'visible', maxHeight: 'none' }}>
          {(sidebarType === 'hexagon' ||
            sidebarType === 'sentinel' ||
            sidebarType === 'planet' ||
            sidebarType === 'region') && (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 1,
                gap: 2,
              }}
            >
              {/* Current year value display */}
              <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                <Typography
                  variant="caption"
                  sx={{ color: '#374151', fontSize: '0.7rem', fontWeight: 600 }}
                >
                  {selectedYear}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: getCurrentYearValue() ? '#374151' : '#9ca3af',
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

              {getCurrentTrendInfo() && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  {getCurrentTrendInfo().isSignificant ? (
                    <>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box sx={{ width: 24, height: 0, borderTop: '2px dashed #ef4444' }} />
                        <Typography variant="caption" sx={{ color: '#6b7280', fontSize: '0.7rem' }}>
                          slope
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: '#374151', fontWeight: 600, fontSize: '0.75rem', ml: 0.5 }}
                        >
                          {getCurrentTrendInfo().slope > 0 ? '+' : ''}
                          {getCurrentTrendInfo().slope.toFixed(1)} m²/yr
                        </Typography>
                      </Box>

                      <Divider orientation="vertical" flexItem />

                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography
                          variant="caption"
                          sx={{ color: '#374151', fontSize: '0.75rem' }}
                        >
                          R² = {getCurrentTrendInfo().rSquared.toFixed(3)}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: '#374151', fontSize: '0.75rem' }}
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
                      sx={{ color: '#6b7280', fontSize: '0.75rem', fontStyle: 'italic' }}
                    >
                      No significant trend
                    </Typography>
                  )}
                </Box>
              )}
            </Box>
          )}

          <Box ref={chartRef} sx={{ mb: 0 }}>
            {sidebarType === 'hexagon' && selectedHexagon && (
              <Box sx={{ position: 'relative' }}>
                <HexagonChart
                  selectedHexagon={selectedHexagon}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setHexagonTrendInfo}
                  layerMaxKelp={overallMaxKelp}
                />
                {hexagonTrendInfo?.hasMissingData && <InsufficientDataLabel bottom={-10} />}
              </Box>
            )}
            {sidebarType === 'sentinel' && selectedHexagon && (
              <Box sx={{ position: 'relative' }}>
                <HexagonChart
                  selectedHexagon={selectedHexagon}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setHexagonTrendInfo}
                  dataType="sentinel"
                  layerMaxKelp={sentinelMaxKelp}
                />
                {hexagonTrendInfo?.hasMissingData && <InsufficientDataLabel bottom={-10} />}
              </Box>
            )}
            {sidebarType === 'planet' && selectedHexagon && (
              <Box sx={{ position: 'relative' }}>
                <HexagonChart
                  selectedHexagon={selectedHexagon}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setHexagonTrendInfo}
                  dataType="planet"
                  layerMaxKelp={planetMaxKelp}
                />
                {hexagonTrendInfo?.hasMissingData && <InsufficientDataLabel bottom={-10} />}
              </Box>
            )}
            {sidebarType === 'region' && selectedRegion && (
              <Box sx={{ position: 'relative' }}>
                <SubareasChart
                  selectedRegion={selectedRegion}
                  selectedYear={selectedYear}
                  onTrendInfoChange={setRegionTrendInfo}
                  layerMaxKelp={regionMaxKelp}
                />
                {regionTrendInfo?.hasMissingData && <InsufficientDataLabel bottom={-10} />}
              </Box>
            )}
            {sidebarType === 'drone' && selectedDronePolygon && droneKelpData && (
              <>
                <SpeciesSummaryHeader
                  selectedYear={selectedYear}
                  trendInfo={droneTrendInfo}
                  currentYearValue={getCurrentYearValue()}
                  allSpecies={getAllSpecies()}
                />
                <Box sx={{ position: 'relative' }}>
                  <DroneChart
                    selectedDronePolygon={selectedDronePolygon}
                    droneKelpData={droneKelpData}
                    selectedYear={selectedYear}
                    layerMaxKelp={droneMaxKelp}
                    onTrendInfoChange={setDroneTrendInfo}
                    hasSignificantTrend={droneTrendInfo?.hasAnySignificantTrend}
                  />
                  {droneTrendInfo?.hasMissingData && <InsufficientDataLabel bottom={-10} />}
                </Box>
              </>
            )}
            {sidebarType === 'aco' && selectedACOPolygon && acoKelpData && (
              <>
                <SpeciesSummaryHeader
                  selectedYear={selectedYear}
                  trendInfo={acoTrendInfo}
                  currentYearValue={getCurrentYearValue()}
                  allSpecies={getAllSpecies()}
                />
                <Box sx={{ position: 'relative' }}>
                  <ACOChart
                    selectedACOPolygon={selectedACOPolygon}
                    acoKelpData={acoKelpData}
                    selectedYear={selectedYear}
                    layerMaxKelp={acoMaxKelp}
                    onTrendInfoChange={setAcoTrendInfo}
                    hasSignificantTrend={acoTrendInfo?.hasAnySignificantTrend}
                  />
                  {acoTrendInfo?.hasMissingData && <InsufficientDataLabel bottom={-8} />}
                </Box>
              </>
            )}
          </Box>
        </Box>
      </Paper>
    </Box>
  );
};

BottomBar.propTypes = {
  showSidebar: PropTypes.bool,
  sidebarType: PropTypes.oneOf(['hexagon', 'sentinel', 'planet', 'region', 'drone', 'aco', 'aoi']),
  selectedHexagon: PropTypes.object,
  selectedDronePolygon: PropTypes.shape({
    properties: PropTypes.shape({ siteName: PropTypes.string }),
    siteName: PropTypes.string,
  }),
  selectedACOPolygon: PropTypes.shape({ regionName: PropTypes.string }),
  selectedRegion: PropTypes.object,
  droneKelpData: PropTypes.arrayOf(PropTypes.object),
  acoKelpData: PropTypes.arrayOf(PropTypes.object),
  setShowSidebar: PropTypes.func.isRequired,
  selectedYear: PropTypes.number,
  overallMaxKelp: PropTypes.number,
  droneMaxKelp: PropTypes.number,
  acoMaxKelp: PropTypes.number,
  regionMaxKelp: PropTypes.number,
  sentinelMaxKelp: PropTypes.number,
  planetMaxKelp: PropTypes.number,
};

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
        border: '1px solid black',
        bgcolor: 'white',
        opacity: 0.1,
      }}
    />
    <Typography variant="caption" sx={{ color: '#6b7280', fontSize: '0.7rem' }}>
      Insufficient data
    </Typography>
  </Box>
);

InsufficientDataLabel.propTypes = {
  bottom: PropTypes.number.isRequired,
};

export default BottomBar;
