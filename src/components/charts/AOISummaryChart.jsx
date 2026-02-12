import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box } from "@mui/material";
import { getKelpColor, getSpeciesColor } from "../../utils/colorScale";

/**
 * AOI Summary Chart - shows aggregated kelp data with mean bars and min/max whiskers.
 *
 * For Landsat/Sentinel (dataType="landsat"|"sentinel"):
 *   data.years = [{ year, mean, min, max, sum, count }]
 *
 * For Drone/ACO (dataType="drone"|"aco"):
 *   data.years = [{ year, species, mean, min, max, sum, count }]
 */
const AOISummaryChart = ({
  data,
  selectedYear,
  onTrendInfoChange,
  dataType = "landsat",
}) => {
  const svgRef = useRef(null);
  const onTrendInfoChangeRef = useRef(onTrendInfoChange);

  useEffect(() => {
    onTrendInfoChangeRef.current = onTrendInfoChange;
  }, [onTrendInfoChange]);

  useEffect(() => {
    if (!data?.years?.length) return;

    d3.select(svgRef.current).selectAll("*").remove();

    const isSpeciesData = dataType === "drone" || dataType === "aco";

    if (isSpeciesData) {
      renderSpeciesChart(data, dataType);
    } else {
      renderSimpleChart(data, dataType);
    }
  }, [data, selectedYear, dataType]);

  function renderSimpleChart(data, dataType) {
    const yearRange =
      dataType === "sentinel"
        ? { start: 2020, end: 2024 }
        : { start: 1985, end: 2023 };

    // Build complete year array
    const allYears = [];
    for (let y = yearRange.start; y <= yearRange.end; y++) allYears.push(y);

    // Map data by year for quick lookup
    const byYear = new Map();
    data.years.forEach((d) => byYear.set(d.year, d));

    const margin = { top: 20, right: 16, bottom: 25, left: 84 };
    const containerWidth = svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    const height = 200 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleBand().domain(allYears).range([0, width]).padding(0.1);

    // Y-axis max from the highest max value (or mean if max not available)
    const maxVal = d3.max(data.years, (d) => d.max ?? d.mean) || 1;
    const yScale = d3.scaleLinear().domain([0, maxVal * 1.1]).nice().range([height, 0]);

    // X axis ticks
    const tickValues =
      dataType === "sentinel"
        ? [2020, 2021, 2022, 2023, 2024]
        : [1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2023];

    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(tickValues))
      .selectAll("text")
      .style("text-anchor", "middle");

    svg.append("g").call(d3.axisLeft(yScale));

    // Selected year line
    if (selectedYear >= yearRange.start && selectedYear <= yearRange.end) {
      svg
        .append("line")
        .attr("x1", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("x2", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("y1", 0)
        .attr("y2", height)
        .attr("stroke", "#000000")
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "5,5")
        .attr("opacity", 0.7);

      svg
        .append("text")
        .attr("x", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("y", -5)
        .attr("text-anchor", "middle")
        .attr("font-size", "11px")
        .attr("font-weight", "400")
        .attr("fill", "#000000")
        .text(selectedYear);
    }

    // Y axis label
    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -margin.left)
      .attr("x", -height / 2)
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-size", "12px")
      .text("Kelp Coverage (m²)");

    // Color type mapping
    const colorDataType =
      dataType === "sentinel" ? "sentinel" : dataType === "regions" ? "regions" : "satellite";

    // Bars for mean values
    allYears.forEach((year) => {
      const d = byYear.get(year);
      const hasMeanData = d && d.mean !== null && d.mean > 0;

      if (hasMeanData) {
        // Mean bar
        svg
          .append("rect")
          .attr("x", xScale(year))
          .attr("y", yScale(d.mean))
          .attr("width", xScale.bandwidth())
          .attr("height", height - yScale(d.mean))
          .attr("fill", getKelpColor(d.mean, maxVal, colorDataType))
          .attr("opacity", 0.8)
          .on("mouseover", function (event) {
            d3.select(this).attr("opacity", 1);
            showTooltip(event, year, d);
          })
          .on("mouseout", function () {
            d3.select(this).attr("opacity", 0.8);
            d3.selectAll(".d3-tooltip").remove();
          });

        // Min-max whisker
        if (d.min !== null && d.max !== null && d.max > d.min) {
          const cx = xScale(year) + xScale.bandwidth() / 2;
          const capWidth = xScale.bandwidth() * 0.4;

          // Vertical line
          svg
            .append("line")
            .attr("x1", cx)
            .attr("x2", cx)
            .attr("y1", yScale(d.max))
            .attr("y2", yScale(d.min))
            .attr("stroke", "#374151")
            .attr("stroke-width", 1)
            .attr("opacity", 0.6);

          // Top cap
          svg
            .append("line")
            .attr("x1", cx - capWidth / 2)
            .attr("x2", cx + capWidth / 2)
            .attr("y1", yScale(d.max))
            .attr("y2", yScale(d.max))
            .attr("stroke", "#374151")
            .attr("stroke-width", 1)
            .attr("opacity", 0.6);

          // Bottom cap
          svg
            .append("line")
            .attr("x1", cx - capWidth / 2)
            .attr("x2", cx + capWidth / 2)
            .attr("y1", yScale(d.min))
            .attr("y2", yScale(d.min))
            .attr("stroke", "#374151")
            .attr("stroke-width", 1)
            .attr("opacity", 0.6);
        }
      } else {
        // No data - outlined bar
        svg
          .append("rect")
          .attr("x", xScale(year))
          .attr("y", 0)
          .attr("width", xScale.bandwidth())
          .attr("height", height)
          .attr("fill", "none")
          .attr("stroke", "black")
          .attr("stroke-width", 1)
          .attr("opacity", 0.1);
      }
    });

    // Linear regression on mean values
    const dataPoints = data.years
      .filter((d) => d.mean !== null && d.mean > 0)
      .map((d) => ({ year: d.year, value: d.mean }));

    const trendInfo = computeRegression(dataPoints);

    if (trendInfo.isSignificant && trendInfo.regressionLine.length > 1) {
      const lineGenerator = d3
        .line()
        .x((d) => xScale(d.x) + xScale.bandwidth() / 2)
        .y((d) => yScale(d.y));

      svg
        .append("path")
        .datum(trendInfo.regressionLine)
        .attr("fill", "none")
        .attr("stroke", "#ef4444")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5")
        .attr("d", lineGenerator)
        .attr("opacity", 0.7);
    }

    if (onTrendInfoChangeRef.current) {
      onTrendInfoChangeRef.current(trendInfo);
    }
  }

  function renderSpeciesChart(data, dataType) {
    const yearRange =
      dataType === "aco"
        ? { start: 2020, end: 2024 }
        : { start: 2015, end: 2025 };

    const allYears = [];
    for (let y = yearRange.start; y <= yearRange.end; y++) allYears.push(y);

    const speciesList = [...new Set(data.years.map((d) => d.species))].sort();

    // Index data by year+species
    const lookup = new Map();
    data.years.forEach((d) => {
      lookup.set(`${d.year}_${d.species}`, d);
    });

    const margin = { top: 20, right: 16, bottom: 40, left: 84 };
    const containerWidth = svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    const height = 200 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleBand().domain(allYears).range([0, width]).padding(0.1);
    const xSub = d3
      .scaleBand()
      .domain(speciesList)
      .range([0, xScale.bandwidth()])
      .padding(0.05);

    const maxVal = d3.max(data.years, (d) => d.max ?? d.mean) || 1;
    const yScale = d3.scaleLinear().domain([0, maxVal * 1.1]).nice().range([height, 0]);

    // X axis
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(allYears))
      .selectAll("text")
      .style("text-anchor", "middle")
      .style("font-size", "10px");

    svg.append("g").call(d3.axisLeft(yScale));

    // Selected year line
    if (selectedYear >= yearRange.start && selectedYear <= yearRange.end) {
      svg
        .append("line")
        .attr("x1", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("x2", xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr("y1", 0)
        .attr("y2", height)
        .attr("stroke", "#000000")
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "5,5")
        .attr("opacity", 0.7);
    }

    // Y axis label
    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -margin.left)
      .attr("x", -height / 2)
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-size", "12px")
      .text("Kelp Coverage (m²)");

    // Grouped bars
    allYears.forEach((year) => {
      speciesList.forEach((species) => {
        const d = lookup.get(`${year}_${species}`);
        const hasMeanData = d && d.mean !== null && d.mean > 0;
        const barX = xScale(year) + xSub(species);
        const barW = xSub.bandwidth();

        if (hasMeanData) {
          svg
            .append("rect")
            .attr("x", barX)
            .attr("y", yScale(d.mean))
            .attr("width", barW)
            .attr("height", height - yScale(d.mean))
            .attr("fill", getSpeciesColor(species))
            .attr("opacity", 0.8)
            .on("mouseover", function (event) {
              d3.select(this).attr("opacity", 1);
              showSpeciesTooltip(event, year, species, d);
            })
            .on("mouseout", function () {
              d3.select(this).attr("opacity", 0.8);
              d3.selectAll(".d3-tooltip").remove();
            });

          // Whisker
          if (d.min !== null && d.max !== null && d.max > d.min) {
            const cx = barX + barW / 2;
            const capW = barW * 0.5;

            svg
              .append("line")
              .attr("x1", cx).attr("x2", cx)
              .attr("y1", yScale(d.max)).attr("y2", yScale(d.min))
              .attr("stroke", "#374151").attr("stroke-width", 1).attr("opacity", 0.5);

            svg
              .append("line")
              .attr("x1", cx - capW / 2).attr("x2", cx + capW / 2)
              .attr("y1", yScale(d.max)).attr("y2", yScale(d.max))
              .attr("stroke", "#374151").attr("stroke-width", 1).attr("opacity", 0.5);

            svg
              .append("line")
              .attr("x1", cx - capW / 2).attr("x2", cx + capW / 2)
              .attr("y1", yScale(d.min)).attr("y2", yScale(d.min))
              .attr("stroke", "#374151").attr("stroke-width", 1).attr("opacity", 0.5);
          }
        } else if (d && d.count === 0) {
          // No data bar
          svg
            .append("rect")
            .attr("x", barX)
            .attr("y", 0)
            .attr("width", barW)
            .attr("height", height)
            .attr("fill", "none")
            .attr("stroke", getSpeciesColor(species))
            .attr("stroke-width", 1)
            .attr("opacity", 0.1);
        }
      });
    });

    // Species legend below chart
    const legendG = svg
      .append("g")
      .attr("transform", `translate(${width / 2 - speciesList.length * 40}, ${height + 22})`);

    speciesList.forEach((species, i) => {
      const g = legendG.append("g").attr("transform", `translate(${i * 80}, 0)`);
      g.append("rect")
        .attr("width", 10)
        .attr("height", 10)
        .attr("fill", getSpeciesColor(species))
        .attr("opacity", 0.8);
      g.append("text")
        .attr("x", 14)
        .attr("y", 9)
        .style("font-size", "10px")
        .style("fill", "#374151")
        .text(species);
    });

    // Compute per-species trends and aggregate
    const speciesTrends = {};
    let hasAnySignificant = false;

    speciesList.forEach((species) => {
      const points = data.years
        .filter((d) => d.species === species && d.mean !== null && d.mean > 0)
        .map((d) => ({ year: d.year, value: d.mean }));

      const trend = computeRegression(points);
      speciesTrends[species] = trend;
      if (trend.isSignificant) hasAnySignificant = true;

      // Draw regression line
      if (trend.isSignificant && trend.regressionLine.length > 1) {
        const lineGenerator = d3
          .line()
          .x((d) => xScale(d.x) + xSub(species) + xSub.bandwidth() / 2)
          .y((d) => yScale(d.y));

        svg
          .append("path")
          .datum(trend.regressionLine)
          .attr("fill", "none")
          .attr("stroke", getSpeciesColor(species))
          .attr("stroke-width", 2)
          .attr("stroke-dasharray", "5,5")
          .attr("d", lineGenerator)
          .attr("opacity", 0.7);
      }
    });

    if (onTrendInfoChangeRef.current) {
      onTrendInfoChangeRef.current({
        speciesTrends,
        hasAnySignificantTrend: hasAnySignificant,
      });
    }
  }

  return (
    <Box>
      <svg ref={svgRef} style={{ width: "100%", display: "block" }}></svg>
    </Box>
  );
};

function showTooltip(event, year, d) {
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
      `Year: ${year}<br/>` +
        `Mean: ${Math.round(d.mean).toLocaleString()} m²<br/>` +
        `Range: ${Math.round(d.min).toLocaleString()} – ${Math.round(d.max).toLocaleString()} m²<br/>` +
        `Hexagons: ${d.count}`
    )
    .style("left", event.pageX + 10 + "px")
    .style("top", event.pageY - 28 + "px");
}

function showSpeciesTooltip(event, year, species, d) {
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
      `Year: ${year} · ${species}<br/>` +
        `Mean: ${Math.round(d.mean).toLocaleString()} m²<br/>` +
        `Range: ${Math.round(d.min).toLocaleString()} – ${Math.round(d.max).toLocaleString()} m²<br/>` +
        `Hexagons: ${d.count}`
    )
    .style("left", event.pageX + 10 + "px")
    .style("top", event.pageY - 28 + "px");
}

/**
 * Compute linear regression - same logic as LandsatTimeSeriesChart
 */
function computeRegression(dataPoints) {
  if (dataPoints.length < 5) {
    return {
      slope: 0,
      intercept: 0,
      rSquared: 0,
      pValue: 1,
      isSignificant: false,
      regressionLine: [],
      trend: "Stable",
      changePerYear: "0.0",
    };
  }

  const years = dataPoints.map((d) => d.year);
  const values = dataPoints.map((d) => d.value);
  const n = dataPoints.length;
  const sumX = years.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = years.reduce((acc, x, i) => acc + x * values[i], 0);
  const sumX2 = years.reduce((acc, x) => acc + x * x, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  const ssTotal = values.reduce((acc, y) => acc + Math.pow(y - meanY, 2), 0);
  const ssResidual = values.reduce((acc, y, i) => {
    const predicted = slope * years[i] + intercept;
    return acc + Math.pow(y - predicted, 2);
  }, 0);
  const rSquared = ssTotal > 0 ? 1 - ssResidual / ssTotal : 0;

  const se = Math.sqrt(ssResidual / (n - 2)) / Math.sqrt(sumX2 - (sumX * sumX) / n);
  const tStat = Math.abs(slope / se);
  const df = n - 2;

  const tCritical = {
    1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571,
    6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228,
    15: 2.131, 20: 2.086, 30: 2.042, 40: 2.021, 60: 2.0, 120: 1.98,
  };

  let criticalValue = 1.96;
  if (df <= 10) criticalValue = tCritical[df] || 1.96;
  else if (df <= 15) criticalValue = tCritical[15];
  else if (df <= 20) criticalValue = tCritical[20];
  else if (df <= 30) criticalValue = tCritical[30];
  else if (df <= 40) criticalValue = tCritical[40];

  const isSignificant = tStat > criticalValue;

  let pValue = 0.1;
  if (tStat > 4) pValue = 0.001;
  else if (tStat > 3) pValue = 0.01;
  else if (tStat > 2.5) pValue = 0.02;
  else if (tStat > criticalValue) pValue = 0.04;

  const regressionLine = years.map((year) => ({
    x: year,
    y: slope * year + intercept,
  }));

  return {
    slope,
    intercept,
    rSquared,
    pValue,
    isSignificant,
    regressionLine,
    trend: slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable",
    changePerYear: Math.abs(slope).toFixed(1),
  };
}

export default AOISummaryChart;
