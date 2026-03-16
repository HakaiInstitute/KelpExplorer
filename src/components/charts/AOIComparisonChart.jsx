import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box, Typography } from "@mui/material";

const SOURCES = [
  { key: "landsat", label: "Landsat", color: "#7c3aed" },
  { key: "sentinel", label: "Sentinel", color: "#2563eb" },
  { key: "planet", label: "Planet", color: "#0891b2" },
  { key: "drone", label: "Drone", color: "#059669" },
  { key: "aco", label: "Aircraft", color: "#d97706" },
];

/**
 * Extracts { year, sum } array from an aoiAnalysis data source.
 * For species data (drone/aco), aggregates sum across all species per year.
 */
function extractSeriesData(sourceData) {
  if (!sourceData?.years?.length) return [];

  const hasSpecies = sourceData.years.some((d) => d.species);

  if (!hasSpecies) {
    return sourceData.years
      .filter((d) => d.sum !== null && d.sum > 0)
      .map((d) => ({ year: d.year, sum: d.sum }));
  }

  // Aggregate species sums per year
  const byYear = new Map();
  sourceData.years.forEach((d) => {
    if (d.sum !== null && d.sum > 0) {
      byYear.set(d.year, (byYear.get(d.year) || 0) + d.sum);
    }
  });

  return Array.from(byYear.entries())
    .map(([year, sum]) => ({ year, sum }))
    .sort((a, b) => a.year - b.year);
}

/* eslint-disable react/prop-types */
const AOIComparisonChart = ({ aoiAnalysis }) => {
  const svgRef = useRef(null);

  // Determine which sources have data
  const availableSources = SOURCES.filter(
    (s) => aoiAnalysis[s.key] && aoiAnalysis[s.key].hexCount > 0
  );

  const [visible, setVisible] = useState(() => {
    const init = {};
    SOURCES.forEach((s) => (init[s.key] = true));
    return init;
  });

  const toggleSource = (key) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (!aoiAnalysis) return;

    d3.select(svgRef.current).selectAll("*").remove();

    // Build series for each visible source that has data
    const seriesMap = {};
    availableSources.forEach((s) => {
      if (visible[s.key]) {
        seriesMap[s.key] = extractSeriesData(aoiAnalysis[s.key]);
      }
    });

    const allPoints = Object.values(seriesMap).flat();
    if (allPoints.length === 0) return;

    const margin = { top: 10, right: 16, bottom: 25, left: 84 };
    const containerWidth = svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    const height = 220 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // X: full Landsat range
    const xScale = d3.scaleLinear().domain([1985, 2025]).range([0, width]);

    const maxSum = d3.max(allPoints, (d) => d.sum) || 1;
    const yScale = d3
      .scaleLinear()
      .domain([0, maxSum * 1.1])
      .nice()
      .range([height, 0]);

    // Axes
    const xTicks = [1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025];
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3.axisBottom(xScale).tickValues(xTicks).tickFormat(d3.format("d"))
      );

    svg.append("g").call(d3.axisLeft(yScale));

    // Y axis label
    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -margin.left)
      .attr("x", -height / 2)
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-size", "12px")
      .text("Total Kelp Coverage (m²)");

    // Draw each visible source
    const lineGen = d3
      .line()
      .x((d) => xScale(d.year))
      .y((d) => yScale(d.sum))
      .curve(d3.curveMonotoneX);

    availableSources.forEach((source) => {
      if (!visible[source.key]) return;
      const points = seriesMap[source.key];
      if (!points || points.length === 0) return;

      // Line
      svg
        .append("path")
        .datum(points)
        .attr("fill", "none")
        .attr("stroke", source.color)
        .attr("stroke-width", 1.5)
        .attr("d", lineGen);

      // Dots
      svg
        .selectAll(`.dot-${source.key}`)
        .data(points)
        .enter()
        .append("circle")
        .attr("cx", (d) => xScale(d.year))
        .attr("cy", (d) => yScale(d.sum))
        .attr("r", 3)
        .attr("fill", source.color)
        .attr("stroke", "white")
        .attr("stroke-width", 1);
    });

    // Interactive tooltip overlay
    const focusLine = svg
      .append("line")
      .attr("y1", 0)
      .attr("y2", height)
      .attr("stroke", "#9ca3af")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "3,3")
      .style("display", "none");

    // Collect all visible data indexed by year for tooltip
    const allByYear = new Map();
    availableSources.forEach((source) => {
      if (!visible[source.key]) return;
      const points = seriesMap[source.key];
      if (!points) return;
      points.forEach((p) => {
        if (!allByYear.has(p.year)) allByYear.set(p.year, {});
        allByYear.get(p.year)[source.key] = p.sum;
      });
    });
    const allYears = Array.from(allByYear.keys()).sort((a, b) => a - b);
    const bisector = d3.bisector((d) => d).left;

    svg
      .append("rect")
      .attr("width", width)
      .attr("height", height)
      .attr("fill", "none")
      .attr("pointer-events", "all")
      .on("mousemove", function (event) {
        const [mx] = d3.pointer(event);
        const x0 = xScale.invert(mx);
        const idx = bisector(allYears, x0, 1);
        const y0 = allYears[idx - 1];
        const y1 = allYears[idx];
        if (y0 === undefined && y1 === undefined) return;
        const year =
          y1 === undefined ||
          (y0 !== undefined && Math.abs(x0 - y0) <= Math.abs(y1 - x0))
            ? y0
            : y1;

        focusLine
          .attr("x1", xScale(year))
          .attr("x2", xScale(year))
          .style("display", null);

        d3.selectAll(".d3-tooltip").remove();

        const yearData = allByYear.get(year);
        if (!yearData) return;

        const lines = availableSources
          .filter((s) => visible[s.key] && yearData[s.key] !== undefined)
          .map(
            (s) =>
              `<span style="color:${s.color}">●</span> ${s.label}: ${Math.round(yearData[s.key]).toLocaleString()} m²`
          )
          .join("<br/>");

        d3.select("body")
          .append("div")
          .attr("class", "d3-tooltip")
          .style("position", "absolute")
          .style("background", "rgba(0, 0, 0, 0.85)")
          .style("color", "white")
          .style("padding", "8px 10px")
          .style("border-radius", "4px")
          .style("font-size", "12px")
          .style("pointer-events", "none")
          .style("z-index", "9999")
          .html(`<strong>${year}</strong><br/>` + lines);

        const tooltipNode = d3.select(".d3-tooltip").node();
        const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
        const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
        d3.select(".d3-tooltip")
          .style("left", (flipLeft ? event.pageX - tooltipWidth - 12 : event.pageX + 12) + "px")
          .style("top", event.pageY - 28 + "px");
      })
      .on("mouseout", function () {
        focusLine.style("display", "none");
        d3.selectAll(".d3-tooltip").remove();
      });
  }, [aoiAnalysis, visible]);

  if (!aoiAnalysis) return null;

  return (
    <Box>
      {/* Toggleable legend */}
      <Box
        sx={{
          display: "flex",
          gap: 1.5,
          flexWrap: "wrap",
          mb: 0.5,
          px: 0.5,
        }}
      >
        {SOURCES.map((source) => {
          const hasData =
            aoiAnalysis[source.key] &&
            aoiAnalysis[source.key].hexCount > 0;
          if (!hasData) return null;

          const isActive = visible[source.key];

          return (
            <Box
              key={source.key}
              onClick={() => toggleSource(source.key)}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                cursor: "pointer",
                userSelect: "none",
                opacity: isActive ? 1 : 0.5,
                transition: "opacity 0.15s",
                "&:hover": { opacity: isActive ? 0.85 : 0.65 },
              }}
            >
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: "2px",
                  border: `1.5px solid ${source.color}`,
                  backgroundColor: isActive ? source.color : "transparent",
                  transition: "background-color 0.15s",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {isActive && (
                  <svg width="8" height="8" viewBox="0 0 8 8">
                    <path
                      d="M1.5 4L3.2 5.8L6.5 2.2"
                      stroke="white"
                      strokeWidth="1.3"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </Box>
              <Typography
                variant="caption"
                sx={{
                  fontSize: "0.7rem",
                  color: isActive ? "#374151" : "#9ca3af",
                  fontWeight: isActive ? 600 : 400,
                }}
              >
                {source.label}
              </Typography>
            </Box>
          );
        })}
      </Box>

      <svg ref={svgRef} style={{ width: "100%", display: "block" }} />
    </Box>
  );
};

export default AOIComparisonChart;
