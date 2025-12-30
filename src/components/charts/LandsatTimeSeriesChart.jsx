import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box } from "@mui/material";
import { getPixelToM2 } from "../../utils/colorScale";

const LandsatTimeSeriesChart = ({
  data,
  selectedYear,
  onTrendInfoChange,
  gradientId = "landsatGradient",
  dataType = "landsat",
}) => {
  const svgRef = useRef(null);
  const [trendInfo, setTrendInfo] = useState(null);

  useEffect(() => {
    if (!data) return;

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    // Extract time series data and convert pixels to m²
    const years = [];
    const values = [];
    // Get conversion factor based on data type (Landsat = 900m²/pixel, Sentinel = 100m²/pixel)
    const PIXEL_TO_M2 = getPixelToM2(dataType);

    // Determine year range based on data type
    const yearRange = dataType === "sentinel"
      ? { start: 2020, end: 2024 }
      : { start: 1985, end: 2023 };

    // Create complete year range, using 0 for missing data
    for (let year = yearRange.start; year <= yearRange.end; year++) {
      const key = `nKelp_Sum_${year}`;
      years.push(year);
      // Convert pixels to m² or use 0 if no data
      values.push(
        data[key] !== undefined
          ? data[key] * PIXEL_TO_M2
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

    // Set dimensions and margins to align with TimeSlider
    // TimeSlider now has: stacked play button + year (~60px) + gap (8px) + slider padding (16px) = ~84px left
    // TimeSlider has: slider padding (16px) = 16px right
    // Adjusted margins to use freed up space on the left by extending the chart more to the right
    const margin = { top: 20, right: 16, bottom: 25, left: 84 };
    const containerWidth = svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    const height = 200 - margin.top - margin.bottom;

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
      .domain([0, d3.max(values) * 1.1]) // Add 10% padding at top for year label
      .nice()
      .range([height, 0]);

    // Add X axis - use same tick values as TimeSlider for alignment
    const tickValues = dataType === "sentinel"
      ? [2020, 2021, 2022, 2023, 2024]
      : [1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2023];
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickValues(tickValues) // Align with TimeSlider marks
      )
      .selectAll("text")
      .style("text-anchor", "middle");

    // Add Y axis
    svg.append("g").call(d3.axisLeft(yScale));

    // Add vertical line for selected year
    if (selectedYear && selectedYear >= yearRange.start && selectedYear <= yearRange.end) {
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
      .attr("id", gradientId)
      .attr("x1", "0%")
      .attr("x2", "0%")
      .attr("y1", "0%")
      .attr("y2", "100%");

    gradient
      .append("stop")
      .attr("offset", "0%")
      .style("stop-color", "#fb923c")
      .style("stop-opacity", 1);

    gradient
      .append("stop")
      .attr("offset", "100%")
      .style("stop-color", "#f97316")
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
      .attr("fill", `url(#${gradientId})`)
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
          .html(
            `Year: ${years[i]}<br/>Area: ${Math.round(d).toLocaleString()} m²`
          )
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

    // Set trend info
    const trendText =
      slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable";
    const changePerYear = Math.abs(slope).toFixed(1);
    const newTrendInfo = {
      trend: trendText,
      slope: slope,
      changePerYear: changePerYear,
    };
    setTrendInfo(newTrendInfo);

    // Call callback if provided
    if (onTrendInfoChange) {
      onTrendInfoChange(newTrendInfo);
    }
  }, [data, selectedYear, onTrendInfoChange, gradientId, dataType]);

  return (
    <Box>
      {/* Chart */}
      <svg ref={svgRef} style={{ width: '100%', display: 'block' }}></svg>
    </Box>
  );
};

export default LandsatTimeSeriesChart;
