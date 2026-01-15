import SpeciesTimeSeriesChart from "./SpeciesTimeSeriesChart";

const ACOChart = ({
  selectedACOPolygon,
  acoKelpData,
  selectedYear,
  layerMaxKelp,
}) => {
  if (!selectedACOPolygon || !acoKelpData) return null;

  // Filter data for selected region
  const regionData = acoKelpData.filter(
    (d) => d.Regn_name === selectedACOPolygon.regionName
  );

  return (
    <SpeciesTimeSeriesChart
      data={regionData}
      selectedYear={selectedYear}
      dataSource="aco"
      noDataMessage="No data available for this region"
      layerMaxKelp={layerMaxKelp}
    />
  );
};

export default ACOChart;
