import { Box, Typography } from '@mui/material';
import PropTypes from 'prop-types';

import { getSpeciesColor } from '../utils/colorScale';
import AOIMiniMap from './charts/AOIMiniMap';
import AOISummaryChart from './charts/AOISummaryChart';

export const DATA_SOURCE_COLORS = {
  landsat: '#7c3aed',
  sentinel: '#2563eb',
  planet: '#0891b2',
  drone: '#059669',
  aco: '#d97706',
};

const AOIDataSection = ({
  title,
  yearRange,
  data,
  dataType,
  selectedYear,
  onTrendInfoChange,
  trendInfo,
  aoiGeojson,
  coverage,
}) => {
  if (!data || data.hexCount === 0) {
    return (
      <Box sx={{ py: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {aoiGeojson && (
            <AOIMiniMap
              aoiGeojson={aoiGeojson}
              geometries={[]}
              hexColor={DATA_SOURCE_COLORS[dataType] || '#6b7280'}
              width={120}
              height={80}
            />
          )}
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, fontSize: '0.8rem', color: '#374151' }}
            >
              {title} ({yearRange})
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: '#9ca3af',
                fontSize: '0.75rem',
                fontStyle: 'italic',
                mt: 0.5,
              }}
            >
              No {title.toLowerCase()} data in this area
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  const isSpecies = dataType === 'drone' || dataType === 'aco';
  const simpleTrend = !isSpecies ? trendInfo : null;
  const speciesTrends = isSpecies ? trendInfo?.speciesTrends : null;

  return (
    <Box sx={{ py: 0.5 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 1.5,
          mb: 0.5,
        }}
      >
        {aoiGeojson && data.geometries && (
          <AOIMiniMap
            aoiGeojson={aoiGeojson}
            geometries={data.geometries}
            hexColor={DATA_SOURCE_COLORS[dataType] || '#6b7280'}
            width={180}
            height={120}
          />
        )}

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexWrap: 'wrap',
            }}
          >
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, fontSize: '0.8rem', color: '#374151' }}
            >
              {title} ({yearRange})
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.65rem',
                color: '#6b7280',
                backgroundColor: 'rgba(0,0,0,0.04)',
                px: 0.75,
                py: 0.25,
                borderRadius: 1,
              }}
            >
              {data.hexCount} hexagon{data.hexCount !== 1 ? 's' : ''}
            </Typography>
          </Box>

          {simpleTrend && simpleTrend.isSignificant && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                mt: 0.25,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.65rem',
                  color: simpleTrend.slope > 0 ? '#3b82f6' : '#ef4444',
                  fontWeight: 600,
                }}
              >
                {simpleTrend.slope > 0 ? '+' : ''}
                {Math.round(simpleTrend.slope).toLocaleString()} m²/yr
              </Typography>
              <Typography variant="caption" sx={{ fontSize: '0.6rem', color: '#9ca3af' }}>
                R²={simpleTrend.rSquared.toFixed(2)}
              </Typography>
            </Box>
          )}

          {speciesTrends && (
            <Box sx={{ display: 'flex', gap: 2, mt: 0.25, flexWrap: 'wrap' }}>
              {Object.entries(speciesTrends).map(
                ([species, trend]) =>
                  trend.isSignificant && (
                    <Box
                      key={species}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                      }}
                    >
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          backgroundColor: getSpeciesColor(species),
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          fontSize: '0.6rem',
                          color: trend.slope > 0 ? '#3b82f6' : '#ef4444',
                        }}
                      >
                        {species}: {trend.slope > 0 ? '+' : ''}
                        {Math.round(trend.slope).toLocaleString()} m²/yr
                      </Typography>
                    </Box>
                  )
              )}
            </Box>
          )}
        </Box>
      </Box>

      <AOISummaryChart
        data={data}
        selectedYear={selectedYear}
        onTrendInfoChange={onTrendInfoChange}
        dataType={dataType}
        coverage={coverage}
      />
    </Box>
  );
};

AOIDataSection.propTypes = {
  title: PropTypes.string.isRequired,
  yearRange: PropTypes.string,
  data: PropTypes.shape({
    hexCount: PropTypes.number,
    geometries: PropTypes.arrayOf(PropTypes.object),
    years: PropTypes.array,
  }),
  dataType: PropTypes.oneOf(['landsat', 'sentinel', 'planet', 'drone', 'aco']),
  selectedYear: PropTypes.number,
  onTrendInfoChange: PropTypes.func,
  trendInfo: PropTypes.shape({
    slope: PropTypes.number,
    rSquared: PropTypes.number,
    isSignificant: PropTypes.bool,
    speciesTrends: PropTypes.object,
  }),
  aoiGeojson: PropTypes.object,
  coverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
};

export default AOIDataSection;
