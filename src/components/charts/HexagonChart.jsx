import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box, Typography, Chip } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";

const HexagonChart = ({ selectedHexagon, selectedYear, showComparison = false, hideTitle = false }) => {
  const svgRef = useRef(null);
  const [trendInfo, setTrendInfo] = useState(null);

  useEffect(() => {
    if (!selectedHexagon) return;

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    // Extract time series data and convert pixels to m²
    const years = [];
    const values = [];
    const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²

    // Create complete year range, using 0 for missing data
    for (let year = 1985; year <= 2024; year++) {
      const key = `nKelp_Sum_${year}`;
      years.push(year);
      // Convert pixels to m² or use 0 if no data
      values.push(
        selectedHexagon[key] !== undefined
          ? selectedHexagon[key] * PIXEL_TO_M2
          : 0
      );
    }

    // Calculate linear regression using only years with data (non-zero values)
    const dataPoints = years
      .map((year, i) => ({ year, value: values[i] }))
      .filter((d) => d.value > 0);

    let slope = 0;
    let intercept = 0;
    let regressionLine = [];

    if (dataPoints.length >= 2) {
      const dataYears = dataPoints.map((d) => d.year);
      const dataValues = dataPoints.map((d) => d.value);
      const n = dataPoints.length;
      const sumX = dataYears.reduce((a, b) => a + b, 0);
      const sumY = dataValues.reduce((a, b) => a + b, 0);
      const sumXY = dataYears.reduce((acc, x, i) => acc + x * dataValues[i], 0);
      const sumX2 = dataYears.reduce((acc, x) => acc + x * x, 0);

      slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      intercept = (sumY - slope * sumX) / n;

      // Generate regression line points for years with data
      regressionLine = dataYears.map((year) => ({
        x: year,
        y: slope * year + intercept,
      }));
    }

    // Set dimensions and margins - increased top margin for year indicator
    const margin = { top: 25, right: 30, bottom: 60, left: 60 };
    const width = 360 - margin.left - margin.right;
    const height = (showComparison ? 180 : 240) - margin.top - margin.bottom;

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
      .domain([0, d3.max(values)])
      .nice()
      .range([height, 0]);

    // Add X axis
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickValues(xScale.domain().filter((d, i) => i % 5 === 0)) // Show every 5th year
      )
      .selectAll("text")
      .style("text-anchor", "end")
      .attr("dx", "-.8em")
      .attr("dy", ".15em")
      .attr("transform", "rotate(-45)");

    // Add Y axis
    svg.append("g").call(d3.axisLeft(yScale));

    // Add vertical line for selected year
    if (selectedYear && selectedYear >= 1985 && selectedYear <= 2024) {
      svg
        .append("line")
        .attr("x1", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("x2", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("y1", 0)
        .attr("y2", height)
        .attr("stroke", "#667eea")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5")
        .attr("opacity", 0.7);

      // Add label for the selected year
      svg
        .append("text")
        .attr("x", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("y", -5)
        .attr("text-anchor", "middle")
        .attr("font-size", "11px")
        .attr("font-weight", "600")
        .attr("fill", "#667eea")
        .text(selectedYear);
    }

    // Add axis labels
    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", 0 - margin.left)
      .attr("x", 0 - height / 2)
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-size", "12px")
      .text("Kelp Coverage (m²)");

    // Add gradient for bars to match Landsat comparison charts
    const gradient = svg
      .append("defs")
      .append("linearGradient")
      .attr("id", "landsatGradient")
      .attr("x1", "0%")
      .attr("x2", "0%")
      .attr("y1", "0%")
      .attr("y2", "100%");

    gradient
      .append("stop")
      .attr("offset", "0%")
      .style("stop-color", "#10b981")
      .style("stop-opacity", 1);

    gradient
      .append("stop")
      .attr("offset", "100%")
      .style("stop-color", "#059669")
      .style("stop-opacity", 1);

    // Add bars
    svg
      .selectAll(".bar")
      .data(values)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", (d, i) => xScale(years[i]))
      .attr("y", (d) => yScale(d))
      .attr("width", xScale.bandwidth())
      .attr("height", (d) => height - yScale(d))
      .attr("fill", "url(#landsatGradient)")
      .attr("opacity", 0.8)
      .on("mouseover", function (event, d) {
        // Highlight bar on hover
        d3.select(this).attr("opacity", 1);

        const i = values.indexOf(d);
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

        tooltip
          .html(`Year: ${years[i]}<br/>Area: ${Math.round(d).toLocaleString()} m²`)
          .style("left", event.pageX + 10 + "px")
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
        .attr("stroke", "#ef4444")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5")
        .attr("d", lineGenerator)
        .attr("opacity", 0.7);
    }

    // Add legend
    const legend = svg
      .append("g")
      .attr("transform", `translate(${width - 120}, 10)`);

    // Bar legend
    // legend
    //   .append("rect")
    //   .attr("x", 0)
    //   .attr("width", 15)
    //   .attr("height", 15)
    //   .attr("fill", "#3b82f6");

    // legend
    //   .append("text")
    //   .attr("x", 20)
    //   .attr("y", 12)
    //   .style("font-size", "12px")
    //   .text("Kelp Count");

    // Regression line legend
    // legend
    //   .append("line")
    //   .attr("x1", 0)
    //   .attr("x2", 15)
    //   .attr("y1", 27)
    //   .attr("y2", 27)
    //   .attr("stroke", "#ef4444")
    //   .attr("stroke-width", 2)
    //   .attr("stroke-dasharray", "5,5")
    //   .attr("opacity", 0.7);

    // legend
    //   .append("text")
    //   .attr("x", 20)
    //   .attr("y", 30)
    //   .style("font-size", "12px")
    //   .text("Trend");

    // Set trend info
    const trendText =
      slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable";
    const changePerYear = Math.abs(slope).toFixed(1);
    setTrendInfo({
      trend: trendText,
      slope: slope,
      changePerYear: changePerYear,
    });
  }, [selectedHexagon, selectedYear]);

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

  return (
    <Box>
      {/* Info Panel */}
      <Box sx={{ mb: 2, p: 2, bgcolor: "grey.50", borderRadius: 1 }}>
        {!hideTitle && (
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
            Kelp Area (m²)
          </Typography>
        )}

        {/* Species Legend - Satellite only shows Kelp */}
        <Box sx={{ display: "flex", gap: 1, mb: 1, flexWrap: "wrap" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Box
              sx={{
                width: 12,
                height: 12,
                bgcolor: "#10b981",
                borderRadius: 0.5,
              }}
            />
            <Typography variant="caption">Kelp</Typography>
          </Box>
        </Box>

        {/* Trend Info */}
        {trendInfo && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Chip
              icon={getTrendIcon()}
              label={`${trendInfo.trend}`}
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

export default HexagonChart;
