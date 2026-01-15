import SpeciesTimeSeriesChart from "./SpeciesTimeSeriesChart";

const DroneChart = ({
  selectedDronePolygon,
  droneKelpData,
  selectedYear,
  layerMaxKelp,
  onTrendInfoChange,
}) => {
  if (!selectedDronePolygon || !droneKelpData) return null;

  // Filter data for selected site
  const siteName =
    selectedDronePolygon.properties?.siteName ||
    selectedDronePolygon.siteName;

  if (!siteName) {
    return <SpeciesTimeSeriesChart
      data={[]}
      selectedYear={selectedYear}
      dataSource="drone"
      noDataMessage="No site name available for this hexagon"
    />;
  }

  const siteData = droneKelpData.filter((d) => d.siteName === siteName);

  return (
    <SpeciesTimeSeriesChart
      data={siteData}
      selectedYear={selectedYear}
      dataSource="drone"
      noDataMessage="No data available for this site"
      layerMaxKelp={layerMaxKelp}
      onTrendInfoChange={onTrendInfoChange}
    />
  );
};

export default DroneChart;
