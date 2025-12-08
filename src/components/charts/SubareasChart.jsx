import LandsatTimeSeriesChart from "./LandsatTimeSeriesChart";

const SubareasChart = ({
  selectedRegion,
  selectedYear,
  onTrendInfoChange,
}) => {
  return (
    <LandsatTimeSeriesChart
      data={selectedRegion}
      selectedYear={selectedYear}
      onTrendInfoChange={onTrendInfoChange}
      gradientId="regionGradient"
    />
  );
};

export default SubareasChart;
