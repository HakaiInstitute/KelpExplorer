import PropTypes from 'prop-types';

import LandsatTimeSeriesChart from './LandsatTimeSeriesChart';

const SubareasChart = ({ selectedRegion, selectedYear, onTrendInfoChange, layerMaxKelp }) => {
  return (
    <LandsatTimeSeriesChart
      data={selectedRegion}
      selectedYear={selectedYear}
      onTrendInfoChange={onTrendInfoChange}
      gradientId="regionGradient"
      dataType="regions"
      layerMaxKelp={layerMaxKelp}
    />
  );
};

// selectedRegion holds dynamic `nKelp_Sum_<year>` keys, so it can't be a fixed shape
SubareasChart.propTypes = {
  selectedRegion: PropTypes.object,
  selectedYear: PropTypes.number,
  onTrendInfoChange: PropTypes.func,
  layerMaxKelp: PropTypes.number,
};

export default SubareasChart;
