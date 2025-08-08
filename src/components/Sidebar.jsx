import { useRef } from "react";
import HexagonChart from "./charts/HexagonChart";
import DroneChart from "./charts/DroneChart";
import HexagonStats from "./stats/HexagonStats";
import DroneStats from "./stats/DroneStats";

const Sidebar = ({
  showSidebar,
  sidebarType,
  selectedHexagon,
  selectedDronePolygon,
  droneKelpData,
  setShowSidebar,
}) => {
  const chartRef = useRef(null);

  if (!showSidebar) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: "400px",
        height: "100%",
        backgroundColor: "white",
        boxShadow: "2px 0 10px rgba(0,0,0,0.1)",
        zIndex: 1001,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "20px",
          background: "linear-gradient(135deg, #667eea 0%, #22c55e 100%)",
          color: "white",
          position: "relative",
        }}
      >
        <button
          onClick={() => setShowSidebar(false)}
          style={{
            position: "absolute",
            top: "20px",
            right: "20px",
            background: "rgba(255,255,255,0.2)",
            border: "none",
            color: "white",
            width: "30px",
            height: "30px",
            borderRadius: "50%",
            cursor: "pointer",
            fontSize: "18px",
          }}
        >
          ×
        </button>
        <h2 style={{ margin: 0, fontSize: "1.5rem" }}>
          {sidebarType === 'hexagon' ? 'Kelp Time Series' : 'Drone Survey Data'}
        </h2>
        <div style={{ fontSize: "0.9rem", marginTop: "5px", opacity: 0.9 }}>
          {sidebarType === 'hexagon' 
            ? `Grid ID: ${selectedHexagon?.GRID_ID || "Unknown"}`
            : `Site: ${selectedDronePolygon?.siteName || "Unknown"}`}
        </div>
      </div>

      {/* Chart */}
      <div style={{ padding: "20px", flex: 1, overflow: "auto" }}>
        <h3 style={{ marginBottom: "15px", color: "#333", fontSize: "1.1rem" }}>
          {sidebarType === 'hexagon' 
            ? 'Annual Kelp Pixel Count (1985-2024)'
            : 'Kelp Area by Species (m²)'}
        </h3>
        <div ref={chartRef}>
          {sidebarType === 'hexagon' && selectedHexagon && (
            <HexagonChart selectedHexagon={selectedHexagon} />
          )}
          {sidebarType === 'drone' && selectedDronePolygon && droneKelpData && (
            <DroneChart 
              selectedDronePolygon={selectedDronePolygon} 
              droneKelpData={droneKelpData} 
            />
          )}
        </div>
        
        {/* Statistics */}
        {sidebarType === 'hexagon' && selectedHexagon && (
          <HexagonStats selectedHexagon={selectedHexagon} />
        )}
        
        {sidebarType === 'drone' && selectedDronePolygon && droneKelpData && (
          <DroneStats 
            selectedDronePolygon={selectedDronePolygon} 
            droneKelpData={droneKelpData} 
          />
        )}
      </div>
    </div>
  );
};

export default Sidebar;
