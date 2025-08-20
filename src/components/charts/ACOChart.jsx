import { useRef, useEffect } from "react";
import * as d3 from "d3";
import { Box, Typography, useTheme, Alert } from "@mui/material";

const ACOChart = ({ selectedACOPolygon, acoKelpData }) => {
  const svgRef = useRef(null);
  const theme = useTheme();

  useEffect(() => {
    if (!acoKelpData || !selectedACOPolygon) return;

    // Filter data for the selected region
    const regionData = acoKelpData.filter(
      (d) => d.Regn_name === selectedACOPolygon.regionName
    );

    if (regionData.length === 0) return;

    // Process data: group by year and species
    const dataByYear = d3.rollup(
      regionData,
      (v) => ({
        Macro: v.find((d) => d.species === "Macro")?.avg_area || 0,
        Nereo: v.find((d) => d.species === "Nereo")?.avg_area || 0,
        Mixed: v.find((d) => d.species === "Mixed")?.avg_area || 0,
        hasLowData: v.some((d) => d.low_data_flag),
      }),
      (d) => d.year
    );

    // Convert to array and sort by year
    const processedData = Array.from(dataByYear, ([year, values]) => ({
      year,
      ...values,
      total: values.Macro + values.Nereo + values.Mixed,
    })).sort((a, b) => a.year - b.year);

    // Set up dimensions
    const margin = { top: 20, right: 80, bottom: 50, left: 70 };
    const width = 500 - margin.left - margin.right;
    const height = 400 - margin.top - margin.bottom;

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3
      .select(svgRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Set up scales
    const xScale = d3
      .scaleLinear()
      .domain(d3.extent(processedData, (d) => d.year))
      .range([0, width]);

    const yScale = d3
      .scaleLinear()
      .domain([0, d3.max(processedData, (d) => d.total) * 1.1])
      .range([height, 0]);

    // Color scale for species
    const colorScale = d3
      .scaleOrdinal()
      .domain(["Macro", "Nereo", "Mixed"])
      .range(["#2e7d32", "#66bb6a", "#a5d6a7"]);

    // Stack the data
    const stack = d3
      .stack()
      .keys(["Macro", "Nereo", "Mixed"])
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetNone);

    const stackedData = stack(processedData);

    // Add gridlines
    g.append("g")
      .attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).tickFormat(""))
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.3);

    g.append("g")
      .attr("class", "grid")
      .call(d3.axisLeft(yScale).tickSize(-width).tickFormat(""))
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.3);

    // Create area generator
    const area = d3
      .area()
      .x((d) => xScale(d.data.year))
      .y0((d) => yScale(d[0]))
      .y1((d) => yScale(d[1]))
      .curve(d3.curveMonotoneX);

    // Add the areas
    g.selectAll(".area")
      .data(stackedData)
      .enter()
      .append("path")
      .attr("class", "area")
      .attr("d", area)
      .attr("fill", (d) => colorScale(d.key))
      .attr("opacity", 0.8);

    // Add X axis
    g.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickFormat(d3.format("d"))
          .ticks(processedData.length)
      )
      .append("text")
      .attr("x", width / 2)
      .attr("y", 40)
      .attr("fill", theme.palette.text.primary)
      .style("text-anchor", "middle")
      .text("Year");

    // Add Y axis
    g.append("g")
      .call(d3.axisLeft(yScale).tickFormat((d) => `${d / 1000}k`))
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -50)
      .attr("x", -height / 2)
      .attr("fill", theme.palette.text.primary)
      .style("text-anchor", "middle")
      .text("Area (m²)");

    // Add legend
    const legend = g
      .append("g")
      .attr("transform", `translate(${width - 70}, 20)`);

    const legendItems = ["Macro", "Nereo", "Mixed"];
    legendItems.forEach((species, i) => {
      const legendRow = legend
        .append("g")
        .attr("transform", `translate(0, ${i * 20})`);

      legendRow
        .append("rect")
        .attr("width", 15)
        .attr("height", 15)
        .attr("fill", colorScale(species));

      legendRow
        .append("text")
        .attr("x", 20)
        .attr("y", 12)
        .attr("text-anchor", "start")
        .style("font-size", "12px")
        .text(species);
    });

    // Add total line
    const line = d3
      .line()
      .x((d) => xScale(d.year))
      .y((d) => yScale(d.total))
      .curve(d3.curveMonotoneX);

    g.append("path")
      .datum(processedData)
      .attr("fill", "none")
      .attr("stroke", theme.palette.primary.main)
      .attr("stroke-width", 2)
      .attr("d", line);

    // Add dots for data points with low data flag
    g.selectAll(".low-data-marker")
      .data(processedData.filter((d) => d.hasLowData))
      .enter()
      .append("circle")
      .attr("cx", (d) => xScale(d.year))
      .attr("cy", (d) => yScale(d.total))
      .attr("r", 4)
      .attr("fill", "orange")
      .attr("stroke", "white")
      .attr("stroke-width", 1)
      .append("title")
      .text("Low data quality");

    // Add tooltip
    const tooltip = d3
      .select("body")
      .append("div")
      .attr("class", "tooltip")
      .style("position", "absolute")
      .style("visibility", "hidden")
      .style("background-color", "white")
      .style("border", "1px solid #ddd")
      .style("border-radius", "4px")
      .style("padding", "8px")
      .style("z-index", "9999")
      .style("font-size", "12px");

    // Add invisible rectangles for hover interaction
    g.selectAll(".hover-rect")
      .data(processedData)
      .enter()
      .append("rect")
      .attr("x", (d, i) => {
        if (i === 0) return xScale(d.year);
        const prevYear = processedData[i - 1].year;
        return xScale((d.year + prevYear) / 2);
      })
      .attr("y", 0)
      .attr("width", (d, i) => {
        if (i === 0 && processedData.length > 1) {
          return xScale((d.year + processedData[1].year) / 2) - xScale(d.year);
        } else if (i === processedData.length - 1 && i > 0) {
          return (
            xScale(d.year) - xScale((d.year + processedData[i - 1].year) / 2)
          );
        } else if (processedData.length > 1) {
          const prevYear = i > 0 ? processedData[i - 1].year : d.year;
          const nextYear =
            i < processedData.length - 1 ? processedData[i + 1].year : d.year;
          return (
            xScale((d.year + nextYear) / 2) - xScale((d.year + prevYear) / 2)
          );
        }
        return width / processedData.length;
      })
      .attr("height", height)
      .attr("fill", "transparent")
      .on("mouseover", function (event, d) {
        tooltip.style("visibility", "visible").html(`
          <strong>${d.year}</strong><br/>
          Macro: ${d.Macro.toLocaleString()} m²<br/>
          Nereo: ${d.Nereo.toLocaleString()} m²<br/>
          Mixed: ${d.Mixed.toLocaleString()} m²<br/>
          <strong>Total: ${d.total.toLocaleString()} m²</strong>
          ${d.hasLowData ? "<br/><em>⚠️ Low data quality</em>" : ""}
        `);
      })
      .on("mousemove", function (event) {
        tooltip
          .style("top", event.pageY - 10 + "px")
          .style("left", event.pageX + 10 + "px");
      })
      .on("mouseout", function () {
        tooltip.style("visibility", "hidden");
      });

    // Cleanup
    return () => {
      d3.select("body").selectAll(".tooltip").remove();
    };
  }, [selectedACOPolygon, acoKelpData, theme]);

  if (!acoKelpData || !selectedACOPolygon) {
    return (
      <Box sx={{ p: 2 }}>
        <Typography variant="body2" color="text.secondary">
          No ACO data available
        </Typography>
      </Box>
    );
  }

  const regionData = acoKelpData.filter(
    (d) => d.Regn_name === selectedACOPolygon.regionName
  );

  if (regionData.length === 0) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="info">
          No kelp data available for {selectedACOPolygon.regionName}
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h6" sx={{ px: 2, pt: 2 }}>
        Airplane Survey - Kelp Area Over Time
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 1 }}>
        {selectedACOPolygon.regionName}
      </Typography>
      <Box sx={{ overflowX: "auto" }}>
        <svg ref={svgRef}></svg>
      </Box>
    </Box>
  );
};

export default ACOChart;
