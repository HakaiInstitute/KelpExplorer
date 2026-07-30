import { Box } from '@mui/material';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { getKelpColor, getPixelToM2 } from '../../utils/colorScale';

const LandsatTimeSeriesChart = ({
  data,
  selectedYear,
  onTrendInfoChange,
  gradientId = 'landsatGradient',
  dataType = 'landsat',
  layerMaxKelp = null,
}) => {
  const svgRef = useRef(null);

  // Store callback in ref to avoid infinite re-renders
  const onTrendInfoChangeRef = useRef(onTrendInfoChange);
  useEffect(() => {
    onTrendInfoChangeRef.current = onTrendInfoChange;
  }, [onTrendInfoChange]);

  useEffect(() => {
    if (!data) return;

    // Clear previous chart
    d3.select(svgRef.current).selectAll('*').remove();

    // Extract time series data and convert pixels to m²
    const years = [];
    const values = [];
    const hasData = []; // Track which years have actual data vs missing
    // Get conversion factor based on data type (Landsat = 900m²/pixel, Sentinel = 100m²/pixel)
    const PIXEL_TO_M2 = getPixelToM2(dataType);

    // Determine year range based on data type (matches dynamic timeline slider)
    const yearRange =
      dataType === 'sentinel'
        ? { start: 2020, end: 2024 }
        : dataType === 'planet'
          ? { start: 2021, end: 2025 }
          : { start: 1985, end: 2023 };

    // Create complete year range, tracking missing data
    for (let year = yearRange.start; year <= yearRange.end; year++) {
      const key = `nKelp_Sum_${year}`;
      years.push(year);
      if (data[key] !== undefined) {
        values.push(data[key] * PIXEL_TO_M2);
        hasData.push(true);
      } else {
        values.push(null); // Use null for missing data
        hasData.push(false);
      }
    }

    // Fill missing values with the next available value (looking forward)
    const displayValues = values.map((val, i) => {
      if (val === null) {
        // Find next non-null value
        for (let j = i + 1; j < values.length; j++) {
          if (values[j] !== null) {
            return values[j];
          }
        }
        // If no future value, use 0
        return 0;
      }
      return val;
    });

    // Calculate linear regression using only years with data (non-zero, non-null values)
    const dataPoints = years
      .map((year, i) => ({ year, value: values[i] }))
      .filter((d) => d.value !== null && d.value > 0);

    let slope = 0;
    let intercept = 0;
    let regressionLine = [];
    let rSquared = 0;
    let pValue = 1;
    let isSignificant = false;

    if (dataPoints.length >= 5) {
      const dataYears = dataPoints.map((d) => d.year);
      const dataValues = dataPoints.map((d) => d.value);
      const n = dataPoints.length;
      const sumX = dataYears.reduce((a, b) => a + b, 0);
      const sumY = dataValues.reduce((a, b) => a + b, 0);
      const sumXY = dataYears.reduce((acc, x, i) => acc + x * dataValues[i], 0);
      const sumX2 = dataYears.reduce((acc, x) => acc + x * x, 0);

      slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      intercept = (sumY - slope * sumX) / n;

      // Calculate R-squared
      const meanY = sumY / n;
      const ssTotal = dataValues.reduce((acc, y) => acc + Math.pow(y - meanY, 2), 0);
      const ssResidual = dataValues.reduce((acc, y, i) => {
        const predicted = slope * dataYears[i] + intercept;
        return acc + Math.pow(y - predicted, 2);
      }, 0);
      rSquared = 1 - ssResidual / ssTotal;

      // Calculate p-value for the slope
      // Standard error of the slope
      const se = Math.sqrt(ssResidual / (n - 2)) / Math.sqrt(sumX2 - (sumX * sumX) / n);
      // t-statistic
      const tStat = Math.abs(slope / se);
      // degrees of freedom
      const df = n - 2;

      // Approximate p-value using t-distribution
      // For simplicity, using a two-tailed test with critical value approach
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
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Create scales
    const xScale = d3.scaleBand().domain(years).range([0, width]).padding(0.1);

    const yScale = d3
      .scaleLinear()
      .domain([0, d3.max(displayValues) * 1.1]) // Add 10% padding at top for year label
      .nice()
      .range([height, 0]);

    // Add X axis - use same tick values as TimeSlider for alignment
    const tickValues =
      dataType === 'sentinel'
        ? [2020, 2021, 2022, 2023, 2024]
        : dataType === 'planet'
          ? [2021, 2022, 2023, 2024, 2025]
          : [1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2023];

    svg
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(tickValues))
      .selectAll('text')
      .style('text-anchor', 'middle');

    // Add Y axis
    svg.append('g').call(d3.axisLeft(yScale));

    // Add vertical line for selected year
    if (selectedYear && selectedYear >= yearRange.start && selectedYear <= yearRange.end) {
      svg
        .append('line')
        .attr('x1', xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr('x2', xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr('y1', 0)
        .attr('y2', height)
        .attr('stroke', '#000000')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '5,5')
        .attr('opacity', 0.7);

      // Add label for the selected year
      svg
        .append('text')
        .attr('x', xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr('y', -5)
        .attr('text-anchor', 'middle')
        .attr('font-size', '11px')
        .attr('font-weight', '400')
        .attr('fill', '#000000')
        .text(selectedYear);
    }

    // Add axis labels
    svg
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', 0 - margin.left)
      .attr('x', 0 - height / 2)
      .attr('dy', '1em')
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .text('Kelp Coverage (m²)');

    // Determine dataType string for color scale (map component dataType to colorScale dataType)
    const colorDataType =
      dataType === 'sentinel'
        ? 'sentinel'
        : dataType === 'planet'
          ? 'planet'
          : dataType === 'regions'
            ? 'regions'
            : 'satellite'; // landsat or default

    // Use the layer-wide max kelp value for color scaling
    // layerMaxKelp is always in m² (Landsat is pre-scaled, others converted in Map.jsx)
    // This matches how the map colors hexagons - using the max across the entire layer
    // If layerMaxKelp isn't available yet (0 or null), use the local chart max as fallback
    const localMax = d3.max(displayValues) || 1;
    const maxKelpForColor = layerMaxKelp > 0 ? layerMaxKelp : localMax;

    // Add bars
    svg
      .selectAll('.bar')
      .data(displayValues)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('x', (d, i) => xScale(years[i]))
      .attr('y', (d, i) => (hasData[i] ? yScale(d) : 0))
      .attr('width', xScale.bandwidth())
      .attr('height', (d, i) => (hasData[i] ? height - yScale(d) : height))
      .attr('fill', (d, i) => {
        if (!hasData[i]) return 'none';
        // Values are in m² (Landsat is pre-scaled, others converted via PIXEL_TO_M2)
        // Use the layer-wide max for color scaling to match map hexagon colors
        return getKelpColor(values[i], maxKelpForColor, colorDataType);
      })
      .attr('stroke', (d, i) => (hasData[i] ? 'none' : 'black'))
      .attr('stroke-width', (d, i) => (hasData[i] ? 0 : 1))
      .attr('opacity', (d, i) => (hasData[i] ? 0.8 : 0.1))
      .on('mouseover', function (event, d) {
        const i = displayValues.indexOf(d);

        // Only show hover effects for bars with data (not insufficient data bars)
        if (!hasData[i]) return;

        // Highlight bar on hover
        d3.select(this).attr('opacity', 1);

        const tooltip = d3
          .select('body')
          .append('div')
          .attr('class', 'd3-tooltip')
          .style('position', 'absolute')
          .style('background', 'rgba(0, 0, 0, 0.8)')
          .style('color', 'white')
          .style('padding', '8px')
          .style('border-radius', '4px')
          .style('font-size', '12px')
          .style('pointer-events', 'none')
          .style('z-index', '9999')
          .style('opacity', 0);

        tooltip.transition().duration(200).style('opacity', 0.9);

        const actualValue = values[i];
        tooltip.html(`Year: ${years[i]}<br/>Area: ${Math.round(actualValue).toLocaleString()} m²`);

        const tooltipNode = tooltip.node();
        const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
        const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
        tooltip
          .style('left', (flipLeft ? event.pageX - tooltipWidth - 10 : event.pageX + 10) + 'px')
          .style('top', event.pageY - 28 + 'px');
      })
      .on('mouseout', function (event, d) {
        const i = displayValues.indexOf(d);
        // Only reset opacity for bars with data
        if (hasData[i]) {
          d3.select(this).attr('opacity', 0.8);
        }
        d3.selectAll('.d3-tooltip').remove();
      });

    // Add the regression line only if statistically significant
    if (regressionLine.length > 1 && isSignificant) {
      const lineGenerator = d3
        .line()
        .x((d) => xScale(d.x) + xScale.bandwidth() / 2)
        .y((d) => yScale(d.y));

      svg
        .append('path')
        .datum(regressionLine)
        .attr('fill', 'none')
        .attr('stroke', '#ef4444')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5,5')
        .attr('d', lineGenerator)
        .attr('opacity', 0.7);
    }

    // Set trend info
    const hasMissingData = hasData.some((d) => !d);
    const trendText = slope > 0 ? 'Increasing' : slope < 0 ? 'Decreasing' : 'Stable';
    const changePerYear = Math.abs(slope).toFixed(1);
    const newTrendInfo = {
      trend: trendText,
      slope: slope,
      changePerYear: changePerYear,
      rSquared: rSquared,
      pValue: pValue,
      isSignificant: isSignificant,
      hasMissingData: hasMissingData,
    };
    // Call callback if provided (using ref to avoid infinite re-renders)
    if (onTrendInfoChangeRef.current) {
      onTrendInfoChangeRef.current(newTrendInfo);
    }
  }, [data, selectedYear, gradientId, dataType, layerMaxKelp]);

  return (
    <Box>
      {/* Chart */}
      <svg ref={svgRef} style={{ width: '100%', display: 'block' }}></svg>
    </Box>
  );
};

// data holds dynamic `nKelp_Sum_<year>` keys, so it can't be a fixed shape
LandsatTimeSeriesChart.propTypes = {
  data: PropTypes.object,
  selectedYear: PropTypes.number,
  onTrendInfoChange: PropTypes.func,
  gradientId: PropTypes.string,
  dataType: PropTypes.string,
  layerMaxKelp: PropTypes.number,
};

export default LandsatTimeSeriesChart;
