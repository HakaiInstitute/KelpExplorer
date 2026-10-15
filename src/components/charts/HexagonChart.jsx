import PropTypes from 'prop-types';

import LandsatTimeSeriesChart from './LandsatTimeSeriesChart';

const HexagonChart = ({
  selectedHexagon,
  selectedYear,
  onTrendInfoChange,
  dataType = 'landsat',
  layerMaxKelp,
  yearCoverage,
}) => {
  return (
    <LandsatTimeSeriesChart
      data={selectedHexagon}
      selectedYear={selectedYear}
      onTrendInfoChange={onTrendInfoChange}
      gradientId={dataType === 'sentinel' ? 'sentinelGradient' : 'landsatGradient'}
      dataType={dataType}
      layerMaxKelp={layerMaxKelp}
      yearCoverage={yearCoverage}
    />
  );
};

// selectedHexagon holds dynamic `nKelp_Sum_<year>` keys, so it can't be a fixed shape
HexagonChart.propTypes = {
  selectedHexagon: PropTypes.object,
  selectedYear: PropTypes.number,
  onTrendInfoChange: PropTypes.func,
  dataType: PropTypes.string,
  layerMaxKelp: PropTypes.number,
  yearCoverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
};

export default HexagonChart;
