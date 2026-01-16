import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Box, Typography, Chip } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";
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
  const [species, setSpecies] = useState([]);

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
      setSpecies([]);
      return;
    }

    // Clear previous chart
    d3.select(svgRef.current).selectAll("*").remove();

    // Get species list from data
    const speciesList = [...new Set(data.map((d) => d.species))].sort();
    setSpecies(speciesList);

    // Dynamic year range based on data source (matches timeline slider)
    const minYear = dataSource === "aco" ? 2020 : 2015;
    const maxYear = dataSource === "aco" ? 2024 : 2025;
    const years = [];
    for (let year = minYear; year <= maxYear; year++) {
      years.push(year);
    }

    // Restructure data for stacking with complete year range
    const dataByYear = years.map((year) => {
      const yearData = { year };
      let total = 0;
      speciesList.forEach((sp) => {
        const record = data.find((d) => d.year === year && d.species === sp);
        yearData[sp] = record ? record.avg_area : 0;
        total += yearData[sp];
      });
      yearData.total = total;
      return yearData;
    });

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
        0
      );
      const sumX2 = trendYears.reduce((acc, x) => acc + x * x, 0);
      const sumY2 = trendTotals.reduce((acc, y) => acc + y * y, 0);

      slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      intercept = (sumY - slope * sumX) / n;

      // Calculate R-squared
      const meanY = sumY / n;
      const ssTotal = trendTotals.reduce(
        (acc, y) => acc + Math.pow(y - meanY, 2),
        0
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
    const hasMissingData = dataByYear.some((d) => d.total === 0);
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

    // Call callback if provided
    if (onTrendInfoChange) {
      onTrendInfoChange(newTrendInfo);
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

    // Species colors - use consistent colors for species identification
    // The bar HEIGHT encodes magnitude, color encodes species identity
    const speciesColors =
      dataSource === "aco"
        ? {
            Nereo: "#3b82f6", // Blue - Nereocystis (bull kelp)
            Macro: "#f59e0b", // Amber/Orange - Macrocystis (giant kelp)
            Mixed: "#ec4899", // Pink
            Unknown: "#10b981", // Green
          }
        : {
            Nereo: "#3b82f6", // Blue - Nereocystis (bull kelp)
            Macro: "#f59e0b", // Amber/Orange - Macrocystis (giant kelp)
            Mixed: "#10b981", // Green
          };

    // Color function for species bars
    const getSpeciesBarColor = (species) => {
      return speciesColors[species] || "#6b7280";
    };

    // Stack the data
    const stack = d3
      .stack()
      .keys(speciesList)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetNone);

    const stackedData = stack(dataByYear);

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

    // Create groups for each species
    const groups = svg
      .selectAll(".species-group")
      .data(stackedData)
      .enter()
      .append("g")
      .attr("class", "species-group");

    // Add bars with consistent species colors
    groups
      .selectAll("rect")
      .data((d) => d)
      .enter()
      .append("rect")
      .attr("x", (d) => xScale(d.data.year))
      .attr("y", (d) => yScale(d[1]))
      .attr("height", (d) => yScale(d[0]) - yScale(d[1]))
      .attr("width", xScale.bandwidth())
      .attr("fill", function (d) {
        const species = d3.select(this.parentNode).datum().key;
        return getSpeciesBarColor(species);
      })
      .on("mouseover", function (event, d) {
        // Remove any existing tooltips first
        d3.selectAll(".d3-tooltip").remove();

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
            }<br/>Species: ${speciesName}<br/>Area: ${Math.round(
              value
            ).toLocaleString()} m²`
          )
          .style("left", event.pageX + 10 + "px")
          .style("top", event.pageY - 28 + "px");
      })
      .on("mouseout", function () {
        d3.selectAll(".d3-tooltip").remove();
      });

    // Add empty bars with black outline for years with no data
    svg
      .selectAll(".no-data-bar")
      .data(dataByYear.filter((d) => d.total === 0))
      .enter()
      .append("rect")
      .attr("class", "no-data-bar")
      .attr("x", (d) => xScale(d.year))
      .attr("y", 0)
      .attr("width", xScale.bandwidth())
      .attr("height", height)
      .attr("fill", "none")
      .attr("stroke", "black")
      .attr("stroke-width", 1)
      .attr("stroke-opacity", 0.1)
      .on("mouseover", function (event, d) {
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
  }, [data, selectedYear, dataSource, noDataMessage, onTrendInfoChange]);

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

  // Color scale for species legend
  const getSpeciesColor = (sp) => {
    const speciesColors =
      dataSource === "aco"
        ? {
            Nereo: "#3b82f6", // Blue - Nereocystis (bull kelp)
            Macro: "#f59e0b", // Amber/Orange - Macrocystis (giant kelp)
            Mixed: "#ec4899", // Pink
            Unknown: "#10b981", // Green
          }
        : {
            Nereo: "#3b82f6", // Blue - Nereocystis (bull kelp)
            Macro: "#f59e0b", // Amber/Orange - Macrocystis (giant kelp)
            Mixed: "#10b981", // Green
          };

    return speciesColors[sp] || "#6b7280";
  };

  return (
    <Box>
      {/* Trend Info and Species Legend */}
      {(trendInfo || species.length > 0) && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap",
            mb: 1,
          }}
        >
          {/* Trend Info - only show if significant */}
          {trendInfo && trendInfo.isSignificant && (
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
          )}

          {/* Species Legend */}
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {species.map((sp) => (
              <Box
                key={sp}
                sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
              >
                <Box
                  sx={{
                    width: 12,
                    height: 12,
                    bgcolor: getSpeciesColor(sp),
                    borderRadius: 0.5,
                  }}
                />
                <Typography variant="caption">{sp}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Chart */}
      <svg ref={svgRef} style={{ width: "100%", display: "block" }}></svg>
    </Box>
  );
};

export default SpeciesTimeSeriesChart;
