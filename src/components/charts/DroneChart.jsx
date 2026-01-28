import { useMemo } from "react";
import SpeciesTimeSeriesChart from "./SpeciesTimeSeriesChart";

const DroneChart = ({
  selectedDronePolygon,
  droneKelpData,
  selectedYear,
  layerMaxKelp,
  onTrendInfoChange,
  hasSignificantTrend,
}) => {
  // Extract siteName with memoization
  const siteName = useMemo(() => {
    if (!selectedDronePolygon) return null;
    return (
      selectedDronePolygon.properties?.siteName ||
      selectedDronePolygon.siteName
    );
  }, [selectedDronePolygon]);

  // Memoize filtered data to prevent infinite re-renders
  const siteData = useMemo(() => {
    if (!siteName || !droneKelpData) return [];
    return droneKelpData.filter((d) => d.siteName === siteName);
  }, [siteName, droneKelpData]);

  if (!selectedDronePolygon || !droneKelpData) return null;

  if (!siteName) {
    return (
      <SpeciesTimeSeriesChart
        data={[]}
        selectedYear={selectedYear}
        dataSource="drone"
        noDataMessage="No site name available for this hexagon"
      />
    );
  }

  return (
    <SpeciesTimeSeriesChart
      data={siteData}
      selectedYear={selectedYear}
      dataSource="drone"
      noDataMessage="No data available for this site"
      layerMaxKelp={layerMaxKelp}
      onTrendInfoChange={onTrendInfoChange}
      hasSignificantTrend={hasSignificantTrend}
    />
  );
};

export default DroneChart;
