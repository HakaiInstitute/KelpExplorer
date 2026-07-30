import PropTypes from 'prop-types';
import { useMemo } from 'react';

import SpeciesTimeSeriesChart from './SpeciesTimeSeriesChart';

const ACOChart = ({
  selectedACOPolygon,
  acoKelpData,
  selectedYear,
  layerMaxKelp,
  onTrendInfoChange,
  hasSignificantTrend,
}) => {
  // Memoize filtered data to prevent infinite re-renders
  const regionData = useMemo(() => {
    if (!selectedACOPolygon || !acoKelpData) return [];
    return acoKelpData.filter((d) => d.Regn_name === selectedACOPolygon.regionName);
  }, [selectedACOPolygon, acoKelpData]);

  if (!selectedACOPolygon || !acoKelpData) return null;

  return (
    <SpeciesTimeSeriesChart
      data={regionData}
      selectedYear={selectedYear}
      dataSource="aco"
      noDataMessage="No data available for this region"
      layerMaxKelp={layerMaxKelp}
      onTrendInfoChange={onTrendInfoChange}
      hasSignificantTrend={hasSignificantTrend}
    />
  );
};

ACOChart.propTypes = {
  selectedACOPolygon: PropTypes.shape({
    regionName: PropTypes.string,
  }),
  acoKelpData: PropTypes.arrayOf(PropTypes.object),
  selectedYear: PropTypes.number,
  layerMaxKelp: PropTypes.number,
  onTrendInfoChange: PropTypes.func,
  hasSignificantTrend: PropTypes.bool,
};

export default ACOChart;
