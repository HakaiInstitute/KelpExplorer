import { useEffect, useRef } from "react";
import * as d3 from "d3";

const ACOLandsatComparisonChart = ({ overlappingHexagons, acoYears }) => {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!overlappingHexagons || overlappingHexagons.length === 0 || !acoYears || acoYears.length === 0) {
      // Clear previous chart
      d3.select(svgRef.current).selectAll("*").remove();
      
      // Show no data message
      d3.select(svgRef.current)
        .append("text")
        .attr("x", 180)
        .attr("y", 150)
        .style("text-anchor", "middle")
        .style("fill", "#6b7280")
        .text("No overlapping hexagon data available");
      return;
    }

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    // Aggregate Landsat data from all overlapping hexagons
    const PIXEL_TO_M2 = 900; // 1 pixel = 30x30m = 900m²
    const aggregatedData = [];

    acoYears.forEach((year) => {
      const yearKey = `nKelp_Sum_${year}`;
      let totalKelpArea = 0;
      let hexagonsWithData = 0;

      overlappingHexagons.forEach((hexagon) => {
        if (hexagon[yearKey] !== undefined && hexagon[yearKey] !== null) {
          totalKelpArea += hexagon[yearKey] * PIXEL_TO_M2;
          hexagonsWithData++;
        }
      });

      if (hexagonsWithData > 0) {
        aggregatedData.push({
          year: year,
          value: totalKelpArea,
          hexagonCount: hexagonsWithData,
        });
      }
    });

    if (aggregatedData.length === 0) {
      d3.select(svgRef.current)
        .append("text")
        .attr("x", 180)
        .attr("y", 150)
        .style("text-anchor", "middle")
        .style("fill", "#6b7280")
        .text("No Landsat data available for airplane survey years");
      return;
    }

    // Calculate linear regression
    const years = aggregatedData.map((d) => d.year);
    const values = aggregatedData.map((d) => d.value);

    const n = years.length;
    const sumX = years.reduce((a, b) => a + b, 0);
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = years.reduce((acc, x, i) => acc + x * values[i], 0);
    const sumX2 = years.reduce((acc, x) => acc + x * x, 0);

    const slope =
      n > 1 ? (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX) : 0;
    const intercept = n > 1 ? (sumY - slope * sumX) / n : values[0];

    // Generate regression line points
    const regressionLine = years.map((year) => ({
      x: year,
      y: slope * year + intercept,
    }));

    // Set dimensions and margins
    const margin = { top: 50, right: 30, bottom: 60, left: 60 };
    const width = 360 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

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

    // Add info text at top
    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", -30)
      .attr("text-anchor", "middle")
      .style("font-size", "11px")
      .style("fill", "#6b7280")
      .style("font-weight", "400")
      .text(`Aggregated from ${overlappingHexagons.length} overlapping hexagon${overlappingHexagons.length > 1 ? 's' : ''}`);

    // Add X axis
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale))
      .selectAll("text")
      .style("text-anchor", "end")
      .attr("dx", "-.8em")
      .attr("dy", ".15em")
      .attr("transform", "rotate(-45)");

    // Add Y axis
    svg.append("g").call(d3.axisLeft(yScale));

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

        tooltip
          .html(
            `Year: ${d.year}<br/>
            Total Landsat Area: ${d.value.toLocaleString()} m²<br/>
            Hexagons with data: ${d.hexagonCount}`
          )
          .style("left", event.pageX + 10 + "px")
          .style("top", event.pageY - 28 + "px");
      })
      .on("mouseout", function () {
        d3.select(this).attr("opacity", 0.8);
        d3.selectAll(".d3-tooltip").remove();
      });

    // Add the regression line if we have more than one data point
    if (n > 1) {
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

    // Add trend information text
    const trendText =
      slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable";
    const trendColor =
      slope > 0 ? "#22c55e" : slope < 0 ? "#ef4444" : "#6b7280";
    const changePerYear = Math.abs(slope).toFixed(1);

    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", height + margin.bottom - 5)
      .attr("text-anchor", "middle")
      .style("font-size", "11px")
      .style("fill", trendColor)
      .style("font-weight", "500")
      .text(
        `Landsat Trend: ${trendText} (${slope > 0 ? "+" : "-"}${Math.round(
          changePerYear
        ).toLocaleString()} m²/year)`
      );
  }, [overlappingHexagons, acoYears]);

  return <svg ref={svgRef}></svg>;
};

export default ACOLandsatComparisonChart;
