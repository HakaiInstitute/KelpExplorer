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

export default HexagonChart;
