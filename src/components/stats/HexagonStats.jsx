const HexagonStats = ({ selectedHexagon }) => {
  // Calculate statistics
  const values = [];
  for (let year = 1985; year <= 2024; year++) {
    const key = `nKelp_Sum_${year}`;
    if (selectedHexagon[key] !== undefined) {
      values.push(selectedHexagon[key]);
    }
  }
  
  const average = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  const maximum = Math.max(...values);
  const minimum = Math.min(...values);
  
  // Calculate trend
  const years = [];
  for (let year = 1985; year <= 2024; year++) {
    const key = `nKelp_Sum_${year}`;
    if (selectedHexagon[key] !== undefined) {
      years.push(year);
    }
  }
  
  const n = years.length;
  const sumX = years.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = years.reduce((acc, x, i) => acc + x * values[i], 0);
  const sumX2 = years.reduce((acc, x) => acc + x * x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const trendColor = slope > 0 ? "#22c55e" : slope < 0 ? "#ef4444" : "#6b7280";
  
  // Calculate R-squared
  const intercept = (sumY - slope * sumX) / n;
  const yMean = sumY / n;
  const ssTotal = values.reduce((acc, y) => acc + Math.pow(y - yMean, 2), 0);
  const ssResidual = values.reduce((acc, y, i) => {
    const yPred = slope * years[i] + intercept;
    return acc + Math.pow(y - yPred, 2);
  }, 0);
  const rSquared = 1 - (ssResidual / ssTotal);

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
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>2024 Value</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#22c55e" }}>
            {selectedHexagon.nKelp_Sum_2024}
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Average (All Years)</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {average}
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Maximum</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {maximum}
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Minimum</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {minimum}
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>Trend (per year)</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem" }}>
            <span style={{ color: trendColor }}>
              {slope > 0 ? "+" : ""}{slope.toFixed(1)}
            </span>
          </div>
        </div>
        <div>
          <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>R² Value</div>
          <div style={{ fontWeight: "600", fontSize: "1.1rem", color: "#495057" }}>
            {rSquared.toFixed(3)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HexagonStats;
