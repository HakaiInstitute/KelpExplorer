import { Box, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useMemo } from 'react';

import { aoiTrend } from '../utils/aoiAnalysis';
import { getSpeciesColor } from '../utils/colorScale';
import { DATASETS } from '../utils/dataSources';
import AOIMiniMap from './charts/AOIMiniMap';
import AOISummaryChart from './charts/AOISummaryChart';

const AOIDataSection = ({
  title,
  yearRange,
  data,
  dataType,
  selectedYear,
  aoiGeojson,
  coverage,
  stacked = false,
}) => {
  const trendInfo = useMemo(() => aoiTrend(data, dataType, coverage), [data, dataType, coverage]);

  if (!data || data.hexCount === 0) {
    return (
      <Box sx={{ py: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {aoiGeojson && (
            <AOIMiniMap
              aoiGeojson={aoiGeojson}
              geometries={[]}
              hexColor={DATASETS[dataType]?.color ?? '#6b7280'}
              width={120}
              height={80}
            />
          )}
          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--ink-2)' }}
            >
              {title} ({yearRange})
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: 'var(--ink-4)',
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

  const isSpecies = DATASETS[dataType]?.kind === 'species';
  const simpleTrend = !isSpecies ? trendInfo : null;
  const speciesTrends = isSpecies ? trendInfo?.speciesTrends : null;

  return (
    <Box sx={{ py: 0.5 }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: stacked ? 'column-reverse' : 'row',
          alignItems: stacked ? 'stretch' : 'flex-start',
          gap: stacked ? 1 : 1.5,
          mb: 0.5,
        }}
      >
        {aoiGeojson && data.geometries && (
          <AOIMiniMap
            aoiGeojson={aoiGeojson}
            geometries={data.geometries}
            hexColor={DATASETS[dataType]?.color ?? '#6b7280'}
            width={stacked ? 360 : 180}
            height={stacked ? 180 : 120}
            fluid={stacked}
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
              sx={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--ink-2)' }}
            >
              {title} ({yearRange})
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.65rem',
                color: 'var(--ink-3)',
                backgroundColor: 'var(--surface-muted)',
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
                  color: simpleTrend.slope > 0 ? 'var(--trend-up)' : 'var(--trend-down)',
                  fontWeight: 600,
                }}
              >
                {simpleTrend.slope > 0 ? '+' : ''}
                {Math.round(simpleTrend.slope).toLocaleString()} m²/yr
              </Typography>
              <Typography variant="caption" sx={{ fontSize: '0.6rem', color: 'var(--ink-4)' }}>
                φ={simpleTrend.phi.toFixed(2)}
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
                          color: trend.slope > 0 ? 'var(--trend-up)' : 'var(--trend-down)',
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
        trend={trendInfo}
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
  dataType: PropTypes.oneOf(Object.keys(DATASETS)),
  selectedYear: PropTypes.number,
  aoiGeojson: PropTypes.object,
  coverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
  stacked: PropTypes.bool,
};

export default AOIDataSection;
