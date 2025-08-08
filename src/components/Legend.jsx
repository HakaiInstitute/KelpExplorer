import { interpolateBuGn } from "d3-scale-chromatic";

const Legend = ({ mapLoaded, kelpStats }) => {
  if (!mapLoaded) return null;

  return (
    <div
      style={{
        position: "absolute",
        bottom: 30,
        left: 10,
        zIndex: 1000,
        background: "rgba(255, 255, 255, 0.95)",
        padding: "15px",
        borderRadius: "5px",
        boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
      }}
    >
      <h4 style={{ margin: "0 0 10px 0", color: "#333", fontSize: "16px" }}>
        Kelp Pixel Count (2024)
      </h4>

      {/* Color scale info */}
      <div
        style={{ marginBottom: "12px", fontSize: "11px", color: "#666" }}
      >
        <div>0 = White (no kelp)</div>
        <div>1-50 = Light blue-greens</div>
        <div>50-150 = Medium blue-greens</div>
        <div>150-250 = Dark greens</div>
        <div>&gt; 250 = Darkest greens</div>
      </div>

      {/* Gradient bar with hexagon */}
      <div style={{ marginBottom: "8px", display: "flex", alignItems: "center", gap: "10px" }}>
        <div>
          <div
            style={{
              width: "200px",
              height: "20px",
              background: `linear-gradient(to right, #ffffff, ${interpolateBuGn(
                0.1
              )} 10%, ${interpolateBuGn(0.2)} 20%, ${interpolateBuGn(
                0.3
              )} 30%, ${interpolateBuGn(0.4)} 40%, ${interpolateBuGn(
                0.5
              )} 50%, ${interpolateBuGn(0.6)} 60%, ${interpolateBuGn(
                0.7
              )} 70%, ${interpolateBuGn(0.8)} 80%, ${interpolateBuGn(
                0.9
              )} 90%, ${interpolateBuGn(1.0)})`,
              border: "1px solid #ccc",
              borderRadius: "2px",
            }}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: "4px",
              fontSize: "12px",
              color: "#666",
            }}
          >
            <span>{kelpStats.min}</span>
            <span>{kelpStats.max}</span>
          </div>
        </div>
        {/* Hexagon shape */}
        <svg width="30" height="30" viewBox="0 0 30 30">
          <polygon
            points="15,3 25,8 25,18 15,23 5,18 5,8"
            fill={interpolateBuGn(0.6)}
            stroke="#000"
            strokeWidth="0.5"
            opacity="0.7"
          />
        </svg>
      </div>

      <p
        style={{
          margin: "10px 0 0 0",
          fontSize: "12px",
          color: "#666",
          fontStyle: "italic",
        }}
      >
        Hover over areas for details
      </p>

      {/* Drone polygon indicator */}
      <div
        style={{
          marginTop: "15px",
          paddingTop: "15px",
          borderTop: "1px solid #ddd",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          {/* Irregular polygon shape mimicking drone survey area */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <polygon
              points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
              fill="#ff6b35"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="0.3"
            />
            <polygon
              points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
              fill="none"
              stroke="#ff6b35"
              strokeWidth="1.5"
              opacity="1"
            />
          </svg>
          <span style={{ fontSize: "14px", color: "#333" }}>
            Drone Survey Areas
          </span>
        </div>
      </div>
    </div>
  );
};

export default Legend;
