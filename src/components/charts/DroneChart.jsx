import PropTypes from 'prop-types';
import { useMemo } from 'react';

import SpeciesTimeSeriesChart from './SpeciesTimeSeriesChart';

const DroneChart = ({
  selectedDronePolygon,
  droneKelpData,
  selectedYear,
  layerMaxKelp,
  onTrendInfoChange,
  hasSignificantTrend,
  yearCoverage,
}) => {
  // Extract siteName with memoization
  const siteName = useMemo(() => {
    if (!selectedDronePolygon) return null;
    return selectedDronePolygon.properties?.siteName || selectedDronePolygon.siteName;
  }, [selectedDronePolygon]);

  // Memoize filtered data to prevent infinite re-renders
  const siteData = useMemo(() => {
    if (!siteName || !droneKelpData) return [];
    return droneKelpData.filter((d) => d.siteName === siteName);
  }, [siteName, droneKelpData]);

  if (!selectedDronePolygon || !droneKelpData) return null;

  if (!siteName) {
    return (
      <SpeciesTimeSeriesChart
        data={[]}
        selectedYear={selectedYear}
        dataSource="drone"
        noDataMessage="No site name available for this hexagon"
        yearCoverage={yearCoverage}
      />
    );
  }

  return (
    <SpeciesTimeSeriesChart
      data={siteData}
      selectedYear={selectedYear}
      dataSource="drone"
      noDataMessage="No data available for this site"
      layerMaxKelp={layerMaxKelp}
      onTrendInfoChange={onTrendInfoChange}
      hasSignificantTrend={hasSignificantTrend}
      yearCoverage={yearCoverage}
    />
  );
};

DroneChart.propTypes = {
  selectedDronePolygon: PropTypes.shape({
    siteName: PropTypes.string,
    properties: PropTypes.shape({
      siteName: PropTypes.string,
    }),
  }),
  droneKelpData: PropTypes.arrayOf(PropTypes.object),
  selectedYear: PropTypes.number,
  layerMaxKelp: PropTypes.number,
  onTrendInfoChange: PropTypes.func,
  hasSignificantTrend: PropTypes.bool,
  yearCoverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
};

export default DroneChart;
