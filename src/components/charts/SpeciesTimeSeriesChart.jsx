import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box, Typography } from "@mui/material";
import { getKelpColor, getSpeciesColor, getSpeciesDisplayName } from "../../utils/colorScale";

const SpeciesTimeSeriesChart = ({
  data, // Filtered data array for the selected site/region
  selectedYear,
  dataSource = "drone", // "drone" or "aco"
  noDataMessage = "No data available",
  layerMaxKelp = null,
  onTrendInfoChange,
  minYearsForTrend = 5, // Minimum years of data required to show trend line
}) => {
  const svgRef = useRef(null);
  const [trendInfo, setTrendInfo] = useState(null);
  const [tableData, setTableData] = useState({
    years: [],
    dataByYear: [],
    speciesList: [],
  });

  // Store callback in ref to avoid infinite re-renders
  const onTrendInfoChangeRef = useRef(onTrendInfoChange);
  useEffect(() => {
    onTrendInfoChangeRef.current = onTrendInfoChange;
  }, [onTrendInfoChange]);

  useEffect(() => {
    if (!data || data.length === 0) {
      d3.select(svgRef.current).selectAll("*").remove();
      d3.select(svgRef.current)
        .append("text")
        .attr("x", 300)
        .attr("y", 100)
        .style("text-anchor", "middle")
        .style("fill", "#6b7280")
        .text(noDataMessage);
      setTrendInfo(null);
      setTableData({ years: [], dataByYear: [], speciesList: [] });
      return;
    }

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    // Get species list from data
    const speciesList = [...new Set(data.map((d) => d.species))].sort();

    // Dynamic year range based on data source (matches timeline slider)
    const minYear = dataSource === "aco" ? 2020 : 2015;
    const maxYear = dataSource === "aco" ? 2024 : 2025;
    const years = [];
    for (let year = minYear; year <= maxYear; year++) {
      years.push(year);
    }

    // Restructure data for stacking with complete year range
    // Track whether data exists for each year (to distinguish "surveyed with 0" from "not surveyed")
    const dataByYear = years.map((year) => {
      const yearData = { year };
      let total = 0;
      let hasDataForYear = false;
      speciesList.forEach((sp) => {
        const record = data.find((d) => d.year === year && d.species === sp);
        if (record) {
          hasDataForYear = true;
          yearData[sp] = record.avg_area;
        } else {
          yearData[sp] = 0;
        }
        total += yearData[sp];
      });
      yearData.total = total;
      yearData.hasData = hasDataForYear;
      return yearData;
    });

    // Debug: log dataByYear for ACO to check hasData flag
    if (dataSource === "aco") {
      console.log(
        "ACO dataByYear:",
        dataByYear.map((d) => ({
          year: d.year,
          total: d.total,
          hasData: d.hasData,
        })),
      );
    }

    // Update table data state
    setTableData({ years, dataByYear, speciesList });

    // t-critical values for common df at p=0.05 (two-tailed)
    const tCritical = {
      1: 12.706,
      2: 4.303,
      3: 3.182,
      4: 2.776,
      5: 2.571,
      6: 2.447,
      7: 2.365,
      8: 2.306,
      9: 2.262,
      10: 2.228,
      15: 2.131,
      20: 2.086,
      30: 2.042,
      40: 2.021,
      60: 2.0,
      120: 1.98,
    };

    // Helper function to calculate trend for a given set of values
    const calculateTrend = (trendYears, trendValues) => {
      const n = trendYears.length;
      if (n < 5) {
        return { slope: 0, intercept: 0, rSquared: 0, pValue: 1, isSignificant: false };
      }

      const sumX = trendYears.reduce((a, b) => a + b, 0);
      const sumY = trendValues.reduce((a, b) => a + b, 0);
      const sumXY = trendYears.reduce((acc, x, i) => acc + x * trendValues[i], 0);
      const sumX2 = trendYears.reduce((acc, x) => acc + x * x, 0);

      const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      const intercept = (sumY - slope * sumX) / n;

      // Calculate R-squared
      const meanY = sumY / n;
      const ssTotal = trendValues.reduce((acc, y) => acc + Math.pow(y - meanY, 2), 0);
      const ssResidual = trendValues.reduce((acc, y, i) => {
        const predicted = slope * trendYears[i] + intercept;
        return acc + Math.pow(y - predicted, 2);
      }, 0);
      const rSquared = ssTotal > 0 ? 1 - ssResidual / ssTotal : 0;

      // Calculate p-value for the slope
      const df = n - 2;
      let pValue = 1;
      let isSignificant = false;

      if (df > 0) {
        const se = Math.sqrt(ssResidual / df) / Math.sqrt(sumX2 - (sumX * sumX) / n);
        const tStat = Math.abs(slope / se);

        // Find closest df for critical value
        let criticalValue = 1.96;
        if (df <= 10) {
          criticalValue = tCritical[df];
        } else if (df <= 15) {
          criticalValue = tCritical[15];
        } else if (df <= 20) {
          criticalValue = tCritical[20];
        } else if (df <= 30) {
          criticalValue = tCritical[30];
        } else if (df <= 40) {
          criticalValue = tCritical[40];
        }

        isSignificant = tStat > criticalValue;

        // Rough p-value approximation
        if (tStat > 4) pValue = 0.001;
        else if (tStat > 3) pValue = 0.01;
        else if (tStat > 2.5) pValue = 0.02;
        else if (tStat > criticalValue) pValue = 0.04;
        else pValue = 0.1;
      }

      return { slope, intercept, rSquared, pValue, isSignificant };
    };

    // Calculate trend for each species separately
    const speciesTrends = {};
    speciesList.forEach((species) => {
      // Get data points where this species has data (value > 0)
      const speciesDataPoints = dataByYear.filter((d) => d.hasData && d[species] > 0);
      const trendYears = speciesDataPoints.map((d) => d.year);
      const trendValues = speciesDataPoints.map((d) => d[species]);

      const trendResult = calculateTrend(trendYears, trendValues);
      const trendText = trendResult.slope > 0 ? "Increasing" : trendResult.slope < 0 ? "Decreasing" : "Stable";

      speciesTrends[species] = {
        species,
        trend: trendText,
        slope: trendResult.slope,
        intercept: trendResult.intercept,
        changePerYear: Math.abs(trendResult.slope).toFixed(1),
        rSquared: trendResult.rSquared,
        pValue: trendResult.pValue,
        isSignificant: trendResult.isSignificant,
        yearsWithData: speciesDataPoints.length,
        dataPoints: speciesDataPoints,
      };
    });

    // Set trend info with per-species data
    const hasMissingData = dataByYear.some((d) => !d.hasData);
    const significantTrends = Object.values(speciesTrends).filter(
      (t) => t.isSignificant && t.yearsWithData >= minYearsForTrend
    );

    const newTrendInfo = {
      speciesTrends,
      significantTrends,
      hasMissingData,
      hasAnySignificantTrend: significantTrends.length > 0,
    };
    setTrendInfo(newTrendInfo);

    // Call callback if provided (using ref to avoid infinite re-renders)
    if (onTrendInfoChangeRef.current) {
      onTrendInfoChangeRef.current(newTrendInfo);
    }

    // Set dimensions and margins to align with TimeSlider (similar to LandsatTimeSeriesChart)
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
      .domain([0, d3.max(dataByYear, (d) => d.total) * 1.1])
      .nice()
      .range([height, 0]);

    // Use the layer-wide max kelp value for color scaling (matches how map colors hexagons)
    // If layerMaxKelp isn't available yet (0 or null), use the local chart max as fallback
    const localMax = d3.max(dataByYear, (d) => d.total) || 1;
    const maxKelpForColor = layerMaxKelp > 0 ? layerMaxKelp : localMax;

    // Add X axis - use same tick values as TimeSlider for alignment
    const getTickValues = () => {
      if (dataSource === "aco") {
        return [2020, 2021, 2022, 2023, 2024];
      } else {
        return [2015, 2017, 2019, 2021, 2023, 2025];
      }
    };

    const tickValues = getTickValues();
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(tickValues))
      .selectAll("text")
      .style("text-anchor", "middle");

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

    // Species color scale - use consistent colors from colorScale.js
    const speciesColorScale = (species) => getSpeciesColor(species);

    // Add bars - grouped by species for drone/aco, single colored for others
    // hasData=true means the area was surveyed (show data, even if 0)
    // hasData=false means no survey data exists (show "no data" bar)
    const zeroBarHeight = 1; // Small indicator bar for 0 values

    // Grouped bars for drone and aco (showing species breakdown)
    if (speciesList.length > 1) {
      // Create sub-scale for grouping bars within each year
      const subScale = d3
        .scaleBand()
        .domain(speciesList)
        .range([0, xScale.bandwidth()])
        .padding(0.05);

      // Create groups for each year
      const yearGroups = svg
        .selectAll(".year-group")
        .data(dataByYear)
        .enter()
        .append("g")
        .attr("class", "year-group")
        .attr("transform", (d) => `translate(${xScale(d.year)},0)`);

      // Add "no data" background bar for years without data
      yearGroups
        .filter((d) => !d.hasData)
        .append("rect")
        .attr("class", "no-data-bar")
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", xScale.bandwidth())
        .attr("height", height)
        .attr("fill", "none")
        .attr("stroke", "black")
        .attr("stroke-width", 1)
        .attr("opacity", 0.1)
        .on("mouseover", function (event, d) {
          d3.selectAll(".d3-tooltip").remove();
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
            .html(`Year: ${d.year}<br/>No data available`)
            .style("left", event.pageX + 10 + "px")
            .style("top", event.pageY - 28 + "px");
        })
        .on("mouseout", function () {
          d3.selectAll(".d3-tooltip").remove();
        });

      // Add species bars for years with data
      yearGroups
        .filter((d) => d.hasData)
        .each(function (yearData) {
          const group = d3.select(this);

          speciesList.forEach((species) => {
            const value = yearData[species];

            group
              .append("rect")
              .attr("class", "species-bar")
              .attr("x", subScale(species))
              .attr("y", value > 0 ? yScale(value) : height - zeroBarHeight)
              .attr("width", subScale.bandwidth())
              .attr(
                "height",
                value > 0 ? height - yScale(value) : zeroBarHeight,
              )
              .attr("fill", value > 0 ? speciesColorScale(species) : "#e0e0e0")
              .attr("stroke", value === 0 ? "#999" : "none")
              .attr("stroke-width", value === 0 ? 1 : 0)
              .attr("opacity", 0.8)
              .on("mouseover", function (event) {
                d3.select(this).attr("opacity", 1);
                d3.selectAll(".d3-tooltip").remove();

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

                const totalText = `Total: ${Math.round(yearData.total).toLocaleString()} m²`;
                const speciesText = species !== "Mixed"
                  ? `<i>${getSpeciesDisplayName(species)}</i>: ${Math.round(value).toLocaleString()} m²`
                  : `${getSpeciesDisplayName(species)}: ${Math.round(value).toLocaleString()} m²`;

                tooltip
                  .html(
                    `Year: ${yearData.year}<br/>${totalText}<br/>${speciesText}`,
                  )
                  .style("left", event.pageX + 10 + "px")
                  .style("top", event.pageY - 28 + "px");
              })
              .on("mouseout", function () {
                d3.select(this).attr("opacity", 0.8);
                d3.selectAll(".d3-tooltip").remove();
              });
          });
        });
    } else {
      // Single bars colored by value (for satellite data or single species)
      svg
        .selectAll(".bar")
        .data(dataByYear)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", (d) => xScale(d.year))
        .attr("y", (d) => {
          if (!d.hasData) return 0; // No data - full height empty bar
          if (d.total === 0) return height - zeroBarHeight; // Zero value - small bar at bottom
          return yScale(d.total); // Normal bar
        })
        .attr("width", xScale.bandwidth())
        .attr("height", (d) => {
          if (!d.hasData) return height; // No data - full height
          if (d.total === 0) return zeroBarHeight; // Zero value - small indicator
          return height - yScale(d.total); // Normal bar
        })
        .attr("fill", (d) => {
          if (!d.hasData) return "none"; // No survey data - empty bar
          if (d.total === 0) return "#e0e0e0"; // Surveyed but 0 kelp - light gray bar
          // Color based on total value, matching hexagon colors
          return getKelpColor(d.total, maxKelpForColor, dataSource);
        })
        .attr("stroke", (d) =>
          !d.hasData ? "black" : d.total === 0 ? "#999" : "none",
        )
        .attr("stroke-width", (d) => (!d.hasData ? 1 : d.total === 0 ? 1 : 0))
        .attr("opacity", (d) => (d.hasData ? 0.8 : 0.1))
        .on("mouseover", function (event, d) {
          // Remove any existing tooltips first
          d3.selectAll(".d3-tooltip").remove();

          if (d.hasData) {
            d3.select(this).attr("opacity", 1);
          }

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

          if (d.hasData) {
            // Build species breakdown for tooltip
            const speciesBreakdown = speciesList
              .filter((sp) => d[sp] > 0)
              .map((sp) => sp !== "Mixed"
                ? `<i>${getSpeciesDisplayName(sp)}</i>: ${Math.round(d[sp]).toLocaleString()} m²`
                : `${getSpeciesDisplayName(sp)}: ${Math.round(d[sp]).toLocaleString()} m²`)
              .join("<br/>");

            tooltip
              .html(
                `Year: ${d.year}<br/>Total: ${Math.round(
                  d.total,
                ).toLocaleString()} m²${speciesBreakdown ? "<br/>" + speciesBreakdown : ""}`,
              )
              .style("left", event.pageX + 10 + "px")
              .style("top", event.pageY - 28 + "px");
          } else {
            tooltip
              .html(`Year: ${d.year}<br/>No data available`)
              .style("left", event.pageX + 10 + "px")
              .style("top", event.pageY - 28 + "px");
          }
        })
        .on("mouseout", function (event, d) {
          d3.select(this).attr("opacity", d.hasData ? 0.8 : 0.1);
          d3.selectAll(".d3-tooltip").remove();
        });
    }

    // Draw regression lines for each species with significant trends
    const lineGenerator = d3
      .line()
      .x((d) => xScale(d.x) + xScale.bandwidth() / 2)
      .y((d) => yScale(d.y));

    speciesList.forEach((species) => {
      const speciesTrend = speciesTrends[species];

      // Only draw if significant AND has enough years of data
      if (
        speciesTrend.isSignificant &&
        speciesTrend.yearsWithData >= minYearsForTrend &&
        speciesTrend.dataPoints.length >= 2
      ) {
        const regressionLine = speciesTrend.dataPoints.map((d) => ({
          x: d.year,
          y: speciesTrend.slope * d.year + speciesTrend.intercept,
        }));

        svg
          .append("path")
          .datum(regressionLine)
          .attr("fill", "none")
          .attr("stroke", speciesColorScale(species))
          .attr("stroke-width", 2)
          .attr("stroke-dasharray", "5,5")
          .attr("d", lineGenerator)
          .attr("opacity", 0.7);
      }
    });

    // Add vertical line for selected year
    if (selectedYear && selectedYear >= minYear && selectedYear <= maxYear) {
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

      // Add label for the selected year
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
  }, [
    data,
    selectedYear,
    dataSource,
    noDataMessage,
    layerMaxKelp,
    minYearsForTrend,
  ]);

  // Species color scale for legend - use consistent colors from colorScale.js
  const speciesColorScale = (species) => getSpeciesColor(species);

  return (
    <Box>
      {/* Chart */}
      <svg ref={svgRef} style={{ width: "100%", display: "block" }}></svg>

      {/* Species Color Legend - only show for multi-species data (drone/aco) */}
      {tableData.speciesList.length > 1 && (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 2,
            mt: 1,
            mb: 0.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.7rem",
              color: "#6b7280",
              fontWeight: 600,
            }}
          >
            Species:
          </Typography>
          {tableData.speciesList.map((species) => (
            <Box
              key={species}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
              }}
            >
              <Box
                sx={{
                  width: 16,
                  height: 12,
                  bgcolor: speciesColorScale(species),
                  borderRadius: 0.5,
                }}
              />
              <Typography
                variant="caption"
                sx={{
                  fontSize: "0.7rem",
                  color: "#374151",
                  fontStyle: species !== "Mixed" ? "italic" : "normal",
                }}
              >
                {getSpeciesDisplayName(species)}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default SpeciesTimeSeriesChart;
