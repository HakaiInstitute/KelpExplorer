import { useEffect, useRef } from "react";
import * as d3 from "d3";

const DroneChart = ({ selectedDronePolygon, droneKelpData }) => {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!selectedDronePolygon || !droneKelpData) return;

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    // Filter data for selected site
    const siteData = droneKelpData.filter(
      (d) => d.siteName === selectedDronePolygon.siteName
    );

    if (siteData.length === 0) {
      d3.select(svgRef.current)
        .append("text")
        .attr("x", 180)
        .attr("y", 150)
        .style("text-anchor", "middle")
        .style("fill", "#6b7280")
        .text("No data available for this site");
      return;
    }

    // Get unique years and species
    const years = [...new Set(siteData.map((d) => d.year))].sort();
    const species = [...new Set(siteData.map((d) => d.species))].sort();

    // Restructure data for stacking
    const dataByYear = years.map((year) => {
      const yearData = { year };
      let total = 0;
      species.forEach((sp) => {
        const record = siteData.find(
          (d) => d.year === year && d.species === sp
        );
        yearData[sp] = record ? record.avg_area : 0;
        total += yearData[sp];
      });
      yearData.total = total;
      return yearData;
    });

    // Set dimensions and margins
    const margin = { top: 20, right: 120, bottom: 60, left: 60 };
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
      .domain([0, d3.max(dataByYear, (d) => d.total)])
      .nice()
      .range([height, 0]);

    // Color scale for species
    const colorScale = d3
      .scaleOrdinal()
      .domain(species)
      .range(["#3b82f6", "#f59e0b", "#8b5cf6"]);

    // Stack the data
    const stack = d3
      .stack()
      .keys(species)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetNone);

    const stackedData = stack(dataByYear);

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
      .text("Area (m²)");

    // svg.append("text")
    //   .attr("transform", `translate(${width / 2}, ${height + margin.bottom})`)
    //   .style("text-anchor", "middle")
    //   .style("font-size", "12px")
    //   .text("Year");

    // Create groups for each species
    const groups = svg
      .selectAll(".species-group")
      .data(stackedData)
      .enter()
      .append("g")
      .attr("class", "species-group")
      .attr("fill", (d) => colorScale(d.key));

    // Add bars
    groups
      .selectAll("rect")
      .data((d) => d)
      .enter()
      .append("rect")
      .attr("x", (d) => xScale(d.data.year))
      .attr("y", (d) => yScale(d[1]))
      .attr("height", (d) => yScale(d[0]) - yScale(d[1]))
      .attr("width", xScale.bandwidth())
      .on("mouseover", function (event, d) {
        const speciesName = d3.select(this.parentNode).datum().key;
        const value = d.data[speciesName];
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
            `Year: ${
              d.data.year
            }<br/>Species: ${speciesName}<br/>Area: ${value.toFixed(1)} m²`
          )
          .style("left", event.pageX + 10 + "px")
          .style("top", event.pageY - 28 + "px");
      })
      .on("mouseout", function () {
        d3.selectAll(".d3-tooltip").remove();
      });

    // Calculate and add regression line for total values
    const totals = dataByYear.map((d) => d.total);
    const n = years.length;
    const sumX = years.reduce((a, b) => a + b, 0);
    const sumY = totals.reduce((a, b) => a + b, 0);
    const sumXY = years.reduce((acc, x, i) => acc + x * totals[i], 0);
    const sumX2 = years.reduce((acc, x) => acc + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Generate regression line points
    const regressionLine = years.map((year) => ({
      x: year,
      y: slope * year + intercept,
    }));

    // Add regression line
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

    // Add legend
    const legend = svg
      .append("g")
      .attr("transform", `translate(${width + 10}, 10)`);

    // Species legend
    species.forEach((sp, i) => {
      const legendRow = legend
        .append("g")
        .attr("transform", `translate(0, ${i * 20})`);

      legendRow
        .append("rect")
        .attr("width", 15)
        .attr("height", 15)
        .attr("fill", colorScale(sp));

      legendRow
        .append("text")
        .attr("x", 20)
        .attr("y", 12)
        .style("font-size", "12px")
        .text(sp);
    });

    // Trend line legend
    // const trendLegend = legend
    //   .append("g")
    //   .attr("transform", `translate(0, ${(species.length + 0.5) * 20})`);

    // trendLegend
    //   .append("line")
    //   .attr("x1", 0)
    //   .attr("x2", 15)
    //   .attr("y1", 7)
    //   .attr("y2", 7)
    //   .attr("stroke", "#ef4444")
    //   .attr("stroke-width", 2)
    //   .attr("stroke-dasharray", "5,5")
    //   .attr("opacity", 0.7);

    // trendLegend
    //   .append("text")
    //   .attr("x", 20)
    //   .attr("y", 12)
    //   .style("font-size", "12px")
    //   .text("Trend");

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
        `Trend: ${trendText} (${slope > 0 ? "+" : "-"}${changePerYear} m²/year)`
      );
  }, [selectedDronePolygon, droneKelpData]);

  return <svg ref={svgRef}></svg>;
};

export default DroneChart;
