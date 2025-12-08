import LandsatTimeSeriesChart from "./LandsatTimeSeriesChart";

const HexagonChart = ({
  selectedHexagon,
  selectedYear,
  onTrendInfoChange,
}) => {
  return (
    <LandsatTimeSeriesChart
      data={selectedHexagon}
      selectedYear={selectedYear}
      onTrendInfoChange={onTrendInfoChange}
      gradientId="landsatGradient"
    />
  );
};

export default HexagonChart;
