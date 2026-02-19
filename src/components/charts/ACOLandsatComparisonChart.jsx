import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box, Typography, Chip } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";

const ACOLandsatComparisonChart = ({
  overlappingHexagons,
  acoYears,
  showInfoPanel = false,
}) => {
  const svgRef = useRef(null);
  const [trendInfo, setTrendInfo] = useState(null);

  useEffect(() => {
    if (
      !overlappingHexagons ||
      overlappingHexagons.length === 0 ||
      !acoYears ||
      acoYears.length === 0
    ) {
      // Clear previous chart
      d3.select(svgRef.current).selectAll("*").remove();
      setTrendInfo(null);

      // Show no data message
      d3.select(svgRef.current)
        .append("text")
        .attr("x", 180)
        .attr("y", 100)
        .style("text-anchor", "middle")
        .style("fill", "#6b7280")
        .text("No overlapping hexagon data available");
      return;
    }

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    // Create complete year range from ACO data
    const minYear = Math.min(...acoYears);
    const maxYear = Math.max(...acoYears);
    const allYears = [];
    for (let year = minYear; year <= maxYear; year++) {
      allYears.push(year);
    }

    // Aggregate Landsat data from all overlapping hexagons for complete year range
    const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²
    const aggregatedData = [];

    allYears.forEach((year) => {
      const yearKey = `nKelp_Sum_${year}`;
      let totalKelpArea = 0;
      let hexagonsWithData = 0;

      overlappingHexagons.forEach((hexagon) => {
        if (hexagon[yearKey] !== undefined && hexagon[yearKey] !== null) {
          totalKelpArea += hexagon[yearKey] * PIXEL_TO_M2;
          hexagonsWithData++;
        }
      });

      // Always push data, using 0 if no data available
      aggregatedData.push({
        year: year,
        value: totalKelpArea,
        hexagonCount: hexagonsWithData,
      });
    });

    // Filter data for regression calculation (only years with data)
    const dataPointsForRegression = aggregatedData.filter((d) => d.value > 0);

    if (dataPointsForRegression.length === 0) {
      d3.select(svgRef.current)
        .append("text")
        .attr("x", 180)
        .attr("y", 100)
        .style("text-anchor", "middle")
        .style("fill", "#6b7280")
        .text("No Landsat data available for airplane survey years");
      setTrendInfo(null);
      return;
    }

    // Calculate linear regression using only years with data
    const years = allYears;
    const values = aggregatedData.map((d) => d.value);

    let slope = 0;
    let intercept = 0;

    if (dataPointsForRegression.length >= 5) {
      const regressionYears = dataPointsForRegression.map((d) => d.year);
      const regressionValues = dataPointsForRegression.map((d) => d.value);
      const n = regressionYears.length;
      const sumX = regressionYears.reduce((a, b) => a + b, 0);
      const sumY = regressionValues.reduce((a, b) => a + b, 0);
      const sumXY = regressionYears.reduce(
        (acc, x, i) => acc + x * regressionValues[i],
        0,
      );
      const sumX2 = regressionYears.reduce((acc, x) => acc + x * x, 0);

      slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      intercept = (sumY - slope * sumX) / n;
    }

    // Set trend info
    const trendText =
      slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable";
    const changePerYear = Math.abs(slope).toFixed(1);
    setTrendInfo({
      trend: trendText,
      slope: slope,
      changePerYear: Math.round(changePerYear).toLocaleString(),
      hexagonCount: overlappingHexagons.length,
    });

    // Generate regression line points for years with data
    const regressionLine =
      dataPointsForRegression.length >= 5
        ? dataPointsForRegression.map((d) => ({
            x: d.year,
            y: slope * d.year + intercept,
          }))
        : [];

    // Set dimensions and margins
    const margin = { top: 10, right: 30, bottom: 20, left: 70 };
    const width = 360 - margin.left - margin.right;
    const height = 180 - margin.top - margin.bottom;

    // Create SVG
    const svg = d3
      .select(svgRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create scales
    const xScale = d3.scaleBand().domain(years).range([0, width]).padding(0.1);

    const yScale = d3
      .scaleLinear()
      .domain([0, d3.max(values) || 1])
      .nice()
      .range([height, 0]);

    // Add X axis with horizontal labels
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale))
      .selectAll("text")
      .style("text-anchor", "middle");

    // Add Y axis with reduced ticks
    svg.append("g").call(d3.axisLeft(yScale).ticks(4));

    // Add axis labels
    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", 0 - margin.left + 15)
      .attr("x", 0 - height / 2)
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-size", "12px")
      .text("Kelp Coverage (m²)");

    // Add bars with gradient fill
    const gradient = svg
      .append("defs")
      .append("linearGradient")
      .attr("id", "acoLandsatGradient")
      .attr("x1", "0%")
      .attr("x2", "0%")
      .attr("y1", "0%")
      .attr("y2", "100%");

    gradient
      .append("stop")
      .attr("offset", "0%")
      .style("stop-color", "#9333ea")
      .style("stop-opacity", 1);

    gradient
      .append("stop")
      .attr("offset", "100%")
      .style("stop-color", "#7c3aed")
      .style("stop-opacity", 1);

    svg
      .selectAll(".bar")
      .data(aggregatedData)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", (d) => xScale(d.year))
      .attr("y", (d) => yScale(d.value))
      .attr("width", xScale.bandwidth())
      .attr("height", (d) => height - yScale(d.value))
      .attr("fill", "url(#acoLandsatGradient)")
      .attr("opacity", 0.8)
      .on("mouseover", function (event, d) {
        // Highlight bar on hover
        d3.select(this).attr("opacity", 1);

        const tooltip = d3
          .select("body")
          .append("div")
          .attr("class", "d3-tooltip")
          .style("position", "absolute")
          .style("background", "rgba(0, 0, 0, 0.8)")
          .style("color", "white")
          .style("padding", "8px")
          .style("border-radius", "4px")
          .style("font-size", "12px")
          .style("pointer-events", "none")
          .style("z-index", "9999")
          .style("opacity", 0);

        tooltip.transition().duration(200).style("opacity", 0.9);

        tooltip.html(
            `Year: ${d.year}<br/>
            Total Landsat Area: ${d.value.toLocaleString()} m²<br/>
            Hexagons with data: ${d.hexagonCount}`,
          );

        const tooltipNode = tooltip.node();
        const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
        const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
        tooltip
          .style("left", (flipLeft ? event.pageX - tooltipWidth - 10 : event.pageX + 10) + "px")
          .style("top", event.pageY - 28 + "px");
      })
      .on("mouseout", function () {
        d3.select(this).attr("opacity", 0.8);
        d3.selectAll(".d3-tooltip").remove();
      });

    // Add the regression line if we have data
    if (regressionLine.length > 1) {
      const lineGenerator = d3
        .line()
        .x((d) => xScale(d.x) + xScale.bandwidth() / 2)
        .y((d) => yScale(d.y));

      svg
        .append("path")
        .datum(regressionLine)
        .attr("fill", "none")
        .attr("stroke", "#9333ea")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5")
        .attr("d", lineGenerator)
        .attr("opacity", 0.7);
    }
  }, [overlappingHexagons, acoYears]);

  const getTrendIcon = () => {
    if (!trendInfo) return null;
    if (trendInfo.trend === "Increasing")
      return <TrendingUpIcon fontSize="small" />;
    if (trendInfo.trend === "Decreasing")
      return <TrendingDownIcon fontSize="small" />;
    return <TrendingFlatIcon fontSize="small" />;
  };

  const getTrendColor = () => {
    if (!trendInfo) return "#6b7280";
    if (trendInfo.trend === "Increasing") return "#22c55e";
    if (trendInfo.trend === "Decreasing") return "#ef4444";
    return "#6b7280";
  };

  // If showInfoPanel is false, just return the chart
  if (!showInfoPanel) {
    return <svg ref={svgRef}></svg>;
  }

  return (
    <Box>
      {/* Info Panel */}
      <Box sx={{ mb: 2, p: 2, bgcolor: "grey.50", borderRadius: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
          Landsat Satellite Data Comparison
        </Typography>

        {/* Bar Legend */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
          <Box
            sx={{
              width: 12,
              height: 12,
              background: "linear-gradient(180deg, #9333ea 0%, #7c3aed 100%)",
              borderRadius: 0.5,
            }}
          />
          <Typography variant="caption">
            Aggregated from {trendInfo?.hexagonCount || 0} overlapping hexagon
            {trendInfo?.hexagonCount !== 1 ? "s" : ""}
          </Typography>
        </Box>

        {/* Trend Info */}
        {trendInfo && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Chip
              icon={getTrendIcon()}
              label={`Landsat ${trendInfo.trend}: ${trendInfo.slope > 0 ? "+" : "-"}${
                trendInfo.changePerYear
              } m²/year`}
              size="small"
              sx={{
                bgcolor: getTrendColor(),
                color: "white",
                "& .MuiChip-icon": { color: "white" },
              }}
            />
          </Box>
        )}
      </Box>

      {/* Chart */}
      <svg ref={svgRef}></svg>
    </Box>
  );
};

export default ACOLandsatComparisonChart;
