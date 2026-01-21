import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box, Typography } from "@mui/material";
import { getKelpColor } from "../../utils/colorScale";

const SpeciesTimeSeriesChart = ({
  data, // Filtered data array for the selected site/region
  selectedYear,
  dataSource = "drone", // "drone" or "aco"
  noDataMessage = "No data available",
  layerMaxKelp = null,
  onTrendInfoChange,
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

    // Calculate trend using only years with data (non-zero totals)
    const dataPointsForTrend = dataByYear.filter((d) => d.total > 0);

    let slope = 0;
    let intercept = 0;
    let rSquared = 0;
    let pValue = 1;
    let isSignificant = false;

    if (dataPointsForTrend.length >= 2) {
      const trendYears = dataPointsForTrend.map((d) => d.year);
      const trendTotals = dataPointsForTrend.map((d) => d.total);
      const n = dataPointsForTrend.length;
      const sumX = trendYears.reduce((a, b) => a + b, 0);
      const sumY = trendTotals.reduce((a, b) => a + b, 0);
      const sumXY = trendYears.reduce(
        (acc, x, i) => acc + x * trendTotals[i],
        0,
      );
      const sumX2 = trendYears.reduce((acc, x) => acc + x * x, 0);

      slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      intercept = (sumY - slope * sumX) / n;

      // Calculate R-squared
      const meanY = sumY / n;
      const ssTotal = trendTotals.reduce(
        (acc, y) => acc + Math.pow(y - meanY, 2),
        0,
      );
      const ssResidual = trendTotals.reduce((acc, y, i) => {
        const predicted = slope * trendYears[i] + intercept;
        return acc + Math.pow(y - predicted, 2);
      }, 0);
      rSquared = 1 - ssResidual / ssTotal;

      // Calculate p-value for the slope
      // Standard error of the slope
      const se =
        Math.sqrt(ssResidual / (n - 2)) / Math.sqrt(sumX2 - (sumX * sumX) / n);
      // t-statistic
      const tStat = Math.abs(slope / se);
      // degrees of freedom
      const df = n - 2;

      // Approximate p-value using t-distribution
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

      // Find closest df for critical value
      let criticalValue = 1.96; // default for large samples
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

      // Rough p-value approximation based on t-statistic
      if (tStat > 4) pValue = 0.001;
      else if (tStat > 3) pValue = 0.01;
      else if (tStat > 2.5) pValue = 0.02;
      else if (tStat > criticalValue) pValue = 0.04;
      else pValue = 0.1;
    }

    // Set trend info
    const trendText =
      slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable";
    const changePerYear = Math.abs(slope).toFixed(1);
    const hasMissingData = dataByYear.some((d) => !d.hasData);
    const newTrendInfo = {
      trend: trendText,
      slope: slope,
      changePerYear: changePerYear,
      rSquared: rSquared,
      pValue: pValue,
      isSignificant: isSignificant,
      hasMissingData: hasMissingData,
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

    // Add bars colored by value (matching hexagon colors on map)
    // hasData=true means the area was surveyed (show data, even if 0)
    // hasData=false means no survey data exists (show "no data" bar)
    // For 0 values with data, show a small bar at the bottom with "0" label
    const zeroBarHeight = 1; // Small indicator bar for 0 values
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
            .map((sp) => `${sp}: ${Math.round(d[sp]).toLocaleString()} m²`)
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

    // Generate regression line points for years with data
    const regressionLine =
      dataPointsForTrend.length >= 2
        ? dataPointsForTrend.map((d) => ({
            x: d.year,
            y: slope * d.year + intercept,
          }))
        : [];

    // Add regression line only if statistically significant
    if (regressionLine.length > 1 && isSignificant) {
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

    // Add vertical line for selected year
    if (selectedYear && selectedYear >= minYear && selectedYear <= maxYear) {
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
  }, [data, selectedYear, dataSource, noDataMessage, layerMaxKelp]);

  return (
    <Box>
      {/* Species Breakdown Table */}
      {tableData.speciesList.length > 0 && tableData.dataByYear.length > 0 && (
        <Box
          sx={{
            display: "flex",
            fontSize: "10px",
            py: 0.5,
            my: 0.5,
            borderTop: "1px solid",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          {/* Row headers on the right side (to match legend position) */}
          <Box
            sx={{
              width: 84, // Match left margin of chart
              flexShrink: 0,
              display: "flex",
              flexDirection: "column",
              pr: 1,
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontSize: "10px",
                lineHeight: 1,
                fontWeight: 600,
                textAlign: "right",
                mb: 0.5,
                color: "text.secondary",
              }}
            >
              Species
            </Typography>
            {tableData.speciesList.map((sp) => (
              <Box
                key={sp}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  height: 16,
                  gap: 0.5,
                }}
              >
                <Typography
                  variant="caption"
                  sx={{ fontSize: "10px", lineHeight: 1 }}
                >
                  {sp}
                </Typography>
              </Box>
            ))}
          </Box>

          {/* Values grid aligned with bars */}
          <Box
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              pr: 2, // Match right margin of chart (16px)
            }}
          >
            {/* Header row for alignment with "Species" label */}
            <Typography
              variant="caption"
              sx={{
                fontSize: "10px",
                lineHeight: 1,
                fontWeight: 600,
                textAlign: "center",
                mb: 0.5,
                color: "text.secondary",
              }}
            >
              Area (m²)
            </Typography>
            {/* Year columns */}
            <Box sx={{ display: "flex", flex: 1 }}>
              {tableData.years.map((year) => {
                const yearData = tableData.dataByYear.find(
                  (d) => d.year === year,
                );
                return (
                  <Box
                    key={year}
                    sx={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      px: 0.25,
                    }}
                  >
                    {tableData.speciesList.map((sp) => {
                      const value = yearData ? yearData[sp] : 0;
                      return (
                        <Box
                          key={sp}
                          sx={{
                            height: 16,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: value > 0 ? "text.primary" : "text.disabled",
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{
                              fontSize: "9px",
                              lineHeight: 1,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {value > 0
                              ? Math.round(value).toLocaleString()
                              : "-"}
                          </Typography>
                        </Box>
                      );
                    })}
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      )}

      {/* Chart */}
      <svg ref={svgRef} style={{ width: "100%", display: "block" }}></svg>
    </Box>
  );
};

export default SpeciesTimeSeriesChart;
