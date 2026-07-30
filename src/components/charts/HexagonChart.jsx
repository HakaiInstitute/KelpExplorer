import PropTypes from 'prop-types';

import LandsatTimeSeriesChart from './LandsatTimeSeriesChart';

const HexagonChart = ({
  selectedHexagon,
  selectedYear,
  onTrendInfoChange,
  dataType = 'landsat',
  layerMaxKelp,
}) => {
  return (
    <LandsatTimeSeriesChart
      data={selectedHexagon}
      selectedYear={selectedYear}
      onTrendInfoChange={onTrendInfoChange}
      gradientId={dataType === 'sentinel' ? 'sentinelGradient' : 'landsatGradient'}
      dataType={dataType}
      layerMaxKelp={layerMaxKelp}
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
};

export default HexagonChart;
