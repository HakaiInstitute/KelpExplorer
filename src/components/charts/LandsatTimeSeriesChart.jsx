import { Box } from '@mui/material';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { useContainerWidth } from '../../hooks/useContainerWidth';
import { useDevice } from '../../hooks/useDevice';
import { bindTooltip, chartMarginLeft, leftAxis } from '../../utils/chartTouch';
import { getKelpColor } from '../../utils/colorScale';
import { yearTicks } from '../../utils/datasetYears';
import { DEFAULT_DATA_YEARS } from '../../utils/dataSources';

/** Bars of one feature's yearly area, with the trend and reference median the panel computed */
const LandsatTimeSeriesChart = ({
  points, // featureSeries points: [{ year, value }], null = not surveyed
  trend = null, // trendOf result to draw; null for none
  selectedYear,
  dataType = 'landsat',
  layerMaxKelp = null,
  yearCoverage = null,
  trendRange = null, // [start, end] the trend was fitted over; other years fade. null = every year
  referenceMedian = null, // m²; drawn as a dashed line in status mode
}) => {
  const svgRef = useRef(null);
  const observedWidth = useContainerWidth(svgRef);
  const { isMobile } = useDevice();
  // Primitives, so a new array with the same years doesn't redraw the chart
  const [trendStart, trendEnd] = trendRange ?? [-Infinity, Infinity];

  useEffect(() => {
    if (!points) return;

    // Clear previous chart
    d3.select(svgRef.current).selectAll('*').remove();

    // Year axis comes from the dataset's derived coverage; the static fallback
    // only covers a render before the GeoJSON has loaded
    const coverage = yearCoverage?.years?.length
      ? yearCoverage
      : (DEFAULT_DATA_YEARS[dataType] ?? DEFAULT_DATA_YEARS.landsat);
    const years = points.map((point) => point.year);
    const values = points.map((point) => point.value);
    const hasData = values.map((value) => value !== null);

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

    const inTrendRange = (year) => year >= trendStart && year <= trendEnd;

    // Set dimensions and margins to align with TimeSlider
    // TimeSlider now has: stacked play button + year (~60px) + gap (8px) + slider padding (16px) = ~84px left
    // TimeSlider has: slider padding (16px) = 16px right
    // Adjusted margins to use freed up space on the left by extending the chart more to the right
    const margin = { top: 20, right: 16, bottom: 25, left: chartMarginLeft(isMobile) };
    const containerWidth = observedWidth || svgRef.current?.parentElement?.offsetWidth || 700;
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
    svg.append('g').call(leftAxis(yScale, isMobile));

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
    const bars = svg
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
      .attr('opacity', (d, i) => barOpacity(i));

    const unbindTooltip = bindTooltip(bars, {
      show(event, d) {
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
      },
      hide() {
        bars.attr('opacity', (d, i) => barOpacity(i));
        d3.selectAll('.d3-tooltip').remove();
      },
    });

    // Add the regression line only if statistically significant
    if (trend?.isSignificant && trend.regressionLine.length > 1) {
      const lineGenerator = d3
        .line()
        .x((d) => xScale(d.x) + xScale.bandwidth() / 2)
        .y((d) => yScale(d.y));

      svg
        .append('path')
        .datum(trend.regressionLine)
        .attr('fill', 'none')
        .style('stroke', trend.slope > 0 ? 'var(--trend-up)' : 'var(--trend-down)')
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

    return unbindTooltip;
  }, [
    points,
    trend,
    selectedYear,
    dataType,
    layerMaxKelp,
    yearCoverage,
    trendStart,
    trendEnd,
    referenceMedian,
    observedWidth,
    isMobile,
  ]);

  return (
    <Box>
      {/* Chart */}
      <svg ref={svgRef} style={{ width: '100%', display: 'block' }}></svg>
    </Box>
  );
};

LandsatTimeSeriesChart.propTypes = {
  points: PropTypes.arrayOf(PropTypes.shape({ year: PropTypes.number, value: PropTypes.number })),
  trend: PropTypes.shape({
    isSignificant: PropTypes.bool,
    slope: PropTypes.number,
    regressionLine: PropTypes.arrayOf(PropTypes.object),
  }),
  selectedYear: PropTypes.number,
  dataType: PropTypes.string,
  layerMaxKelp: PropTypes.number,
  yearCoverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
  trendRange: PropTypes.arrayOf(PropTypes.number),
  referenceMedian: PropTypes.number,
};

export default LandsatTimeSeriesChart;
