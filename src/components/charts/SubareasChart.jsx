import LandsatTimeSeriesChart from "./LandsatTimeSeriesChart";

const SubareasChart = ({
  selectedRegion,
  selectedYear,
  onTrendInfoChange,
  layerMaxKelp,
}) => {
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

export default SubareasChart;
