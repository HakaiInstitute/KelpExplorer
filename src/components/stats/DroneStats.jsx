const DroneStats = ({ selectedDronePolygon, droneKelpData }) => {
  const siteData = droneKelpData.filter(d => d.siteName === selectedDronePolygon.siteName);
  
  if (siteData.length === 0) return null;
  
  const years = [...new Set(siteData.map(d => d.year))].sort();
  const totalsByYear = years.map(year => {
    return siteData
      .filter(d => d.year === year)
      .reduce((sum, d) => sum + d.avg_area, 0);
  });
  
  const latestYear = years[years.length - 1];
  const latestTotal = totalsByYear[totalsByYear.length - 1];
  const avgTotal = totalsByYear.reduce((a, b) => a + b, 0) / totalsByYear.length;
  const maxTotal = Math.max(...totalsByYear);
  const minTotal = Math.min(...totalsByYear);
  
  // Calculate trend
  const n = years.length;
  const sumX = years.reduce((a, b) => a + b, 0);
  const sumY = totalsByYear.reduce((a, b) => a + b, 0);
  const sumXY = years.reduce((acc, x, i) => acc + x * totalsByYear[i], 0);
  const sumX2 = years.reduce((acc, x) => acc + x * x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const trendColor = slope > 0 ? "#22c55e" : slope < 0 ? "#ef4444" : "#6b7280";

  return (
    <div
      style={{
        marginTop: "30px",
        padding: "15px",
        backgroundColor: "#f8f9fa",
        borderRadius: "8px",
      }}
    >
      <h4 style={{ margin: "0 0 15px 0", color: "#333", fontSize: "1rem" }}>
        Statistics
      </h4>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>{latestYear} Total</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#22c55e" }}>
            {latestTotal.toFixed(0)} m²
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Average (All Years)</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {avgTotal.toFixed(0)} m²
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Maximum</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {maxTotal.toFixed(0)} m²
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Minimum</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {minTotal.toFixed(0)} m²
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Trend (per year)</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem" }}>
            <span style={{ color: trendColor }}>
              {slope > 0 ? "+" : ""}{slope.toFixed(0)} m²
            </span>
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Years of Data</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {years.length}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DroneStats;
