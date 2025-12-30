import LandsatTimeSeriesChart from "./LandsatTimeSeriesChart";

const HexagonChart = ({
  selectedHexagon,
  selectedYear,
  onTrendInfoChange,
  dataType = "landsat",
}) => {
  return (
    <LandsatTimeSeriesChart
      data={selectedHexagon}
      selectedYear={selectedYear}
      onTrendInfoChange={onTrendInfoChange}
      gradientId={dataType === "sentinel" ? "sentinelGradient" : "landsatGradient"}
      dataType={dataType}
    />
  );
};

export default HexagonChart;
