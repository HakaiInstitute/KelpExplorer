import PropTypes from 'prop-types';

import LandsatTimeSeriesChart from './LandsatTimeSeriesChart';

const HexagonChart = ({
  selectedHexagon,
  selectedYear,
  onTrendInfoChange,
  dataType = 'landsat',
  layerMaxKelp,
  yearCoverage,
  trendRange,
}) => {
  return (
    <LandsatTimeSeriesChart
      data={selectedHexagon}
      selectedYear={selectedYear}
      onTrendInfoChange={onTrendInfoChange}
      gradientId={`${dataType}Gradient`}
      dataType={dataType}
      layerMaxKelp={layerMaxKelp}
      yearCoverage={yearCoverage}
      trendRange={trendRange}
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
  trendRange: PropTypes.arrayOf(PropTypes.number),
};

export default HexagonChart;
