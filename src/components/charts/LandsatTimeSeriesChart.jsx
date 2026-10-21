import { Box } from '@mui/material';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { getKelpColor } from '../../utils/colorScale';
import { yearTicks } from '../../utils/datasetYears';
import { DEFAULT_DATA_YEARS } from '../../utils/dataSources';
import { linearTrend, percentPerYear } from '../../utils/trend';

const LandsatTimeSeriesChart = ({
  data,
  selectedYear,
  onTrendInfoChange,
  gradientId = 'landsatGradient',
  dataType = 'landsat',
  layerMaxKelp = null,
  yearCoverage = null,
  trendRange = null, // [start, end] to fit the trend over; null = every year
  referenceMedian = null, // m²; drawn as a dashed line in status mode
  showTrendLine = true,
}) => {
  const svgRef = useRef(null);
  // Primitives, so a new array with the same years doesn't redraw the chart
  const [trendStart, trendEnd] = trendRange ?? [-Infinity, Infinity];

  // Store callback in ref to avoid infinite re-renders
  const onTrendInfoChangeRef = useRef(onTrendInfoChange);
  useEffect(() => {
    onTrendInfoChangeRef.current = onTrendInfoChange;
  }, [onTrendInfoChange]);

  useEffect(() => {
    if (!data) return;

    // Clear previous chart
    d3.select(svgRef.current).selectAll('*').remove();

    // Extract time series data. Every source ships pre-scaled to m².
    const values = [];
    const hasData = []; // Track which years have actual data vs missing

    // Year axis comes from the dataset's derived coverage; the static fallback
    // only covers a render before the GeoJSON has loaded
    const coverage = yearCoverage?.years?.length
      ? yearCoverage
      : (DEFAULT_DATA_YEARS[dataType] ?? DEFAULT_DATA_YEARS.landsat);
    const years = coverage.years;

    // Walk the covered years, tracking missing data
    years.forEach((year) => {
      const key = `nKelp_Sum_${year}`;
      if (data[key] !== undefined) {
        values.push(data[key]);
        hasData.push(true);
      } else {
        values.push(null); // Use null for missing data
        hasData.push(false);
      }
    });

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

    // Null years were not surveyed; zero is a real observation
    const inTrendRange = (year) => year >= trendStart && year <= trendEnd;
    const trendPoints = years
      .map((year, i) => ({ year, value: values[i] }))
      .filter((d) => inTrendRange(d.year));
    const { slope, regressionLine, rSquared, pValue, isSignificant } = linearTrend(trendPoints);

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
      .domain([0, Math.max(d3.max(displayValues), referenceMedian ?? 0) * 1.1]) // Add 10% padding at top for year label
      .nice()
      .range([height, 0]);

    // Add X axis - use same tick values as TimeSlider for alignment
    const tickValues = yearTicks(coverage.firstYear, coverage.lastYear);

    svg
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(tickValues))
      .selectAll('text')
      .style('text-anchor', 'middle');

    // Add Y axis
    svg.append('g').call(d3.axisLeft(yScale));

    // Add vertical line for selected year
    if (selectedYear && years.includes(selectedYear)) {
      svg
        .append('line')
        .attr('x1', xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr('x2', xScale(selectedYear) + xScale.bandwidth() / 2)
        .attr('y1', 0)
        .attr('y2', height)
        .style('stroke', 'var(--chart-mark)')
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
        .style('fill', 'var(--chart-mark)')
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

    // Use the layer-wide max kelp value for color scaling
    // layerMaxKelp is always in m² (Landsat is pre-scaled, others converted in Map.jsx)
    // This matches how the map colors hexagons - using the max across the entire layer
    // If layerMaxKelp isn't available yet (0 or null), use the local chart max as fallback
    const localMax = d3.max(displayValues) || 1;
    const maxKelpForColor = layerMaxKelp > 0 ? layerMaxKelp : localMax;

    // Years outside the trend range fade back
    const barOpacity = (i) => {
      if (!hasData[i]) return 0.1;
      return inTrendRange(years[i]) ? 0.8 : 0.25;
    };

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
        // Values are in m². Use the layer-wide max for color scaling to match
        // map hexagon colors
        return getKelpColor(values[i], maxKelpForColor, dataType);
      })
      .style('stroke', (d, i) => (hasData[i] ? 'none' : 'var(--chart-mark)'))
      .attr('stroke-width', (d, i) => (hasData[i] ? 0 : 1))
      .attr('opacity', (d, i) => barOpacity(i))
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
          .style('background', 'var(--tooltip-bg)')
          .style('color', 'var(--tooltip-ink)')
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
          d3.select(this).attr('opacity', barOpacity(i));
        }
        d3.selectAll('.d3-tooltip').remove();
      });

    // Add the regression line only if statistically significant
    if (showTrendLine && regressionLine.length > 1 && isSignificant) {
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

    if (referenceMedian > 0) {
      svg
        .append('line')
        .attr('x1', 0)
        .attr('x2', width)
        .attr('y1', yScale(referenceMedian))
        .attr('y2', yScale(referenceMedian))
        .style('stroke', 'var(--chart-mark)')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '6,4')
        .attr('opacity', 0.8);
    }

    // Set trend info
    const hasMissingData = hasData.some((d) => !d);
    const trendText = slope > 0 ? 'Increasing' : slope < 0 ? 'Decreasing' : 'Stable';
    const changePerYear = Math.abs(slope).toFixed(1);
    const newTrendInfo = {
      trend: trendText,
      slope: slope,
      pctPerYear: percentPerYear(trendPoints, slope),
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
  }, [
    data,
    selectedYear,
    gradientId,
    dataType,
    layerMaxKelp,
    yearCoverage,
    trendStart,
    trendEnd,
    referenceMedian,
    showTrendLine,
  ]);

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
  yearCoverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
  trendRange: PropTypes.arrayOf(PropTypes.number),
  referenceMedian: PropTypes.number,
  showTrendLine: PropTypes.bool,
};

export default LandsatTimeSeriesChart;
