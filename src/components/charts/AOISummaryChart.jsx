import { Box } from '@mui/material';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { yearlyTotals } from '../../utils/aoiAnalysis';
import { getSpeciesColor } from '../../utils/colorScale';
import { yearTicks } from '../../utils/datasetYears';
import { DATASETS } from '../../utils/dataSources';
import { linearTrend } from '../../utils/trend';

/** Falls back to the years the rows carry when no coverage is supplied. */
function resolveCoverage(coverage, rows) {
  if (Number.isFinite(coverage?.firstYear) && Number.isFinite(coverage?.lastYear)) return coverage;
  const years = [...new Set((rows ?? []).map((d) => d.year))].sort((a, b) => a - b);
  return {
    years,
    firstYear: years.length ? years[0] : null,
    lastYear: years.length ? years[years.length - 1] : null,
  };
}

const hasSum = (d) => d.sum !== null;

/**
 * AOI Summary Chart
 *
 * Single-value datasets: Area chart showing total kelp coverage (sum) over time.
 * Species datasets: Stacked area chart showing total coverage by species over time.
 */
const AOISummaryChart = ({ data, onTrendInfoChange, dataType = 'landsat', coverage }) => {
  const svgRef = useRef(null);
  const onTrendInfoChangeRef = useRef(onTrendInfoChange);

  useEffect(() => {
    onTrendInfoChangeRef.current = onTrendInfoChange;
  }, [onTrendInfoChange]);

  function renderAreaChart(data, dataType, coverage) {
    const { years: axisYears, firstYear, lastYear } = resolveCoverage(coverage, data.years);
    if (!Number.isFinite(firstYear)) return;

    const byYear = new Map();
    data.years.forEach((d) => byYear.set(d.year, d));

    // Every covered year; null sums become gaps in the line
    const series = axisYears.map(
      (year) => byYear.get(year) ?? { year, sum: null, mean: null, count: 0 }
    );
    const chartData = series.filter(hasSum);

    if (chartData.length === 0) return;

    const margin = { top: 20, right: 16, bottom: 25, left: 84 };
    const containerWidth = svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    const height = 200 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([firstYear, lastYear]).range([0, width]);

    const maxSum = d3.max(chartData, (d) => d.sum);
    const yScale = d3
      .scaleLinear()
      .domain([0, maxSum * 1.1])
      .nice()
      .range([height, 0]);

    // Axes
    const tickValues = yearTicks(firstYear, lastYear);

    svg
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(tickValues).tickFormat(d3.format('d')));

    svg.append('g').call(d3.axisLeft(yScale));

    // Y axis label
    svg
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -margin.left)
      .attr('x', -height / 2)
      .attr('dy', '1em')
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .text('Total Kelp Coverage (m²)');

    const color = DATASETS[dataType]?.color ?? '#6b7280';

    // Area fill
    const areaGen = d3
      .area()
      .defined(hasSum)
      .x((d) => xScale(d.year))
      .y0(height)
      .y1((d) => yScale(d.sum))
      .curve(d3.curveMonotoneX);

    svg
      .append('path')
      .datum(series)
      .attr('fill', color)
      .attr('fill-opacity', 0.15)
      .attr('d', areaGen);

    // Line on top
    const lineGen = d3
      .line()
      .defined(hasSum)
      .x((d) => xScale(d.year))
      .y((d) => yScale(d.sum))
      .curve(d3.curveMonotoneX);

    svg
      .append('path')
      .datum(series)
      .attr('fill', 'none')
      .attr('stroke', color)
      .attr('stroke-width', 1.5)
      .attr('d', lineGen);

    // Small dots at data points, hollow where only some hexagons have data
    const isPartial = (d) => d.count < data.hexCount;
    svg
      .selectAll('.data-dot')
      .data(chartData)
      .enter()
      .append('circle')
      .attr('cx', (d) => xScale(d.year))
      .attr('cy', (d) => yScale(d.sum))
      .attr('r', (d) => (isPartial(d) ? 2.5 : 2))
      .style('fill', (d) => (isPartial(d) ? 'var(--chart-gap)' : color))
      .attr('stroke', color)
      .attr('stroke-width', (d) => (isPartial(d) ? 1.2 : 0))
      .attr('opacity', (d) => (isPartial(d) ? 1 : 0.6));

    // Regression on sum values; zero is a real observation, null is not surveyed
    const dataPoints = axisYears.map((year) => ({ year, value: byYear.get(year)?.sum ?? null }));
    const trendInfo = computeRegression(dataPoints);

    if (trendInfo.isSignificant && trendInfo.regressionLine.length > 1) {
      const trendLine = d3
        .line()
        .x((d) => xScale(d.x))
        .y((d) => yScale(d.y));

      svg
        .append('path')
        .datum(trendInfo.regressionLine)
        .attr('fill', 'none')
        .style('stroke', trendInfo.slope > 0 ? 'var(--trend-up)' : 'var(--trend-down)')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5,5')
        .attr('d', trendLine)
        .attr('opacity', 0.7);
    }

    // Interactive tooltip overlay
    const bisector = d3.bisector((d) => d.year).left;

    const focusLine = svg
      .append('line')
      .attr('y1', 0)
      .attr('y2', height)
      .style('stroke', 'var(--ink-4)')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('display', 'none');

    const focusDot = svg
      .append('circle')
      .attr('r', 4)
      .attr('fill', color)
      .style('stroke', 'var(--chart-gap)')
      .attr('stroke-width', 2)
      .style('display', 'none');

    svg
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'none')
      .attr('pointer-events', 'all')
      .on('mousemove', function (event) {
        const [mx] = d3.pointer(event);
        const x0 = xScale.invert(mx);
        const idx = bisector(chartData, x0, 1);
        const d0 = chartData[idx - 1];
        const d1 = chartData[idx];
        if (!d0 && !d1) return;
        const d = !d1 || (d0 && Math.abs(x0 - d0.year) <= Math.abs(d1.year - x0)) ? d0 : d1;
        if (!d) return;

        focusLine.attr('x1', xScale(d.year)).attr('x2', xScale(d.year)).style('display', null);

        focusDot.attr('cx', xScale(d.year)).attr('cy', yScale(d.sum)).style('display', null);

        d3.selectAll('.d3-tooltip').remove();
        d3.select('body')
          .append('div')
          .attr('class', 'd3-tooltip')
          .style('position', 'absolute')
          .style('background', 'var(--tooltip-bg)')
          .style('color', 'var(--tooltip-ink)')
          .style('padding', '8px 10px')
          .style('border-radius', '4px')
          .style('font-size', '12px')
          .style('pointer-events', 'none')
          .style('z-index', '9999')
          .html(
            `<strong>${d.year}</strong><br/>` +
              `Total: ${Math.round(d.sum).toLocaleString()} m²<br/>` +
              `Mean/hex: ${Math.round(d.mean).toLocaleString()} m²<br/>` +
              `Hexagons with data: ${d.count} of ${data.hexCount}`
          );

        const tooltipNode = d3.select('.d3-tooltip').node();
        const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
        const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
        d3.select('.d3-tooltip')
          .style('left', (flipLeft ? event.pageX - tooltipWidth - 12 : event.pageX + 12) + 'px')
          .style('top', event.pageY - 28 + 'px');
      })
      .on('mouseout', function () {
        focusLine.style('display', 'none');
        focusDot.style('display', 'none');
        d3.selectAll('.d3-tooltip').remove();
      });

    if (onTrendInfoChangeRef.current) {
      onTrendInfoChangeRef.current(trendInfo);
    }
  }

  function renderStackedAreaChart(data, coverage) {
    const { firstYear, lastYear } = resolveCoverage(coverage, data.years);
    if (!Number.isFinite(firstYear)) return;

    const speciesList = [...new Set(data.years.map((d) => d.species))].sort();

    // Reshape for d3.stack: { year, Macro: sum, Nereo: sum, ... }. A year with
    // no species data is a gap; a null species beside reported ones stacks as 0
    const series = yearlyTotals(data).map(({ year, sum, hexes }) => ({
      year,
      hasData: sum !== null,
      partial: hexes < data.hexCount,
      hexes,
    }));
    const byYear = new Map(series.map((entry) => [entry.year, entry]));
    speciesList.forEach((s) => series.forEach((entry) => (entry[s] = 0)));
    data.years.forEach((d) => {
      if (d.sum !== null) byYear.get(d.year)[d.species] = d.sum;
    });

    const chartData = series.filter((d) => d.hasData);
    if (chartData.length === 0) return;

    const margin = { top: 20, right: 16, bottom: 40, left: 84 };
    const containerWidth = svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    const height = 200 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([firstYear, lastYear]).range([0, width]);

    // Stack
    const stackGen = d3.stack().keys(speciesList).order(d3.stackOrderNone);
    const stackedData = stackGen(series);

    const maxStacked = d3.max(stackedData, (layer) => d3.max(layer, (d) => d[1])) || 1;
    const yScale = d3
      .scaleLinear()
      .domain([0, maxStacked * 1.1])
      .nice()
      .range([height, 0]);

    // Axes
    svg
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .call(
        d3.axisBottom(xScale).tickValues(yearTicks(firstYear, lastYear)).tickFormat(d3.format('d'))
      )
      .selectAll('text')
      .style('text-anchor', 'middle')
      .style('font-size', '10px');

    svg.append('g').call(d3.axisLeft(yScale));

    // Y axis label
    svg
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -margin.left)
      .attr('x', -height / 2)
      .attr('dy', '1em')
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .text('Total Kelp Coverage (m²)');

    // Stacked area layers
    const areaGen = d3
      .area()
      .defined((d) => d.data.hasData)
      .x((d) => xScale(d.data.year))
      .y0((d) => yScale(d[0]))
      .y1((d) => yScale(d[1]))
      .curve(d3.curveMonotoneX);

    stackedData.forEach((layer, i) => {
      svg
        .append('path')
        .datum(layer)
        .attr('fill', getSpeciesColor(speciesList[i]))
        .attr('fill-opacity', 0.6)
        .attr('d', areaGen);

      // Thin stroke along top edge for definition
      const topLine = d3
        .line()
        .defined((d) => d.data.hasData)
        .x((d) => xScale(d.data.year))
        .y((d) => yScale(d[1]))
        .curve(d3.curveMonotoneX);

      svg
        .append('path')
        .datum(layer)
        .attr('fill', 'none')
        .attr('stroke', getSpeciesColor(speciesList[i]))
        .attr('stroke-width', 1)
        .attr('stroke-opacity', 0.8)
        .attr('d', topLine);
    });

    // Hollow marker on top of the stack where only some hexagons have data
    const stackTop = (d) => speciesList.reduce((acc, s) => acc + d[s], 0);
    svg
      .selectAll('.partial-dot')
      .data(chartData.filter((d) => d.partial))
      .enter()
      .append('circle')
      .attr('cx', (d) => xScale(d.year))
      .attr('cy', (d) => yScale(stackTop(d)))
      .attr('r', 2.5)
      .style('fill', 'var(--chart-gap)')
      .style('stroke', 'var(--chart-mark)')
      .attr('stroke-width', 1.2);

    // Interactive tooltip overlay
    const bisector = d3.bisector((d) => d.year).left;

    const focusLine = svg
      .append('line')
      .attr('y1', 0)
      .attr('y2', height)
      .style('stroke', 'var(--ink-4)')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('display', 'none');

    svg
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'none')
      .attr('pointer-events', 'all')
      .on('mousemove', function (event) {
        const [mx] = d3.pointer(event);
        const x0 = xScale.invert(mx);
        const idx = bisector(chartData, x0, 1);
        const d0 = chartData[idx - 1];
        const d1 = chartData[idx];
        if (!d0 && !d1) return;
        const d = !d1 || (d0 && Math.abs(x0 - d0.year) <= Math.abs(d1.year - x0)) ? d0 : d1;
        if (!d) return;

        focusLine.attr('x1', xScale(d.year)).attr('x2', xScale(d.year)).style('display', null);

        d3.selectAll('.d3-tooltip').remove();

        const total = stackTop(d);
        const speciesHtml = speciesList
          .filter((s) => d[s] > 0)
          .map(
            (s) =>
              `<span style="color:${getSpeciesColor(s)}">●</span> ${s}: ${Math.round(d[s]).toLocaleString()} m²`
          )
          .join('<br/>');

        d3.select('body')
          .append('div')
          .attr('class', 'd3-tooltip')
          .style('position', 'absolute')
          .style('background', 'var(--tooltip-bg)')
          .style('color', 'var(--tooltip-ink)')
          .style('padding', '8px 10px')
          .style('border-radius', '4px')
          .style('font-size', '12px')
          .style('pointer-events', 'none')
          .style('z-index', '9999')
          .html(
            `<strong>${d.year}</strong><br/>` +
              `Total: ${Math.round(total).toLocaleString()} m²<br/>` +
              speciesHtml +
              `<br/>Hexagons with data: ${d.hexes} of ${data.hexCount}`
          );

        const tooltipNode = d3.select('.d3-tooltip').node();
        const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
        const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
        d3.select('.d3-tooltip')
          .style('left', (flipLeft ? event.pageX - tooltipWidth - 12 : event.pageX + 12) + 'px')
          .style('top', event.pageY - 28 + 'px');
      })
      .on('mouseout', function () {
        focusLine.style('display', 'none');
        d3.selectAll('.d3-tooltip').remove();
      });

    // Species legend below chart
    const legendG = svg
      .append('g')
      .attr('transform', `translate(${width / 2 - (speciesList.length * 80) / 2}, ${height + 22})`);

    speciesList.forEach((species, i) => {
      const g = legendG.append('g').attr('transform', `translate(${i * 80}, 0)`);
      g.append('rect')
        .attr('width', 10)
        .attr('height', 10)
        .attr('fill', getSpeciesColor(species))
        .attr('opacity', 0.8);
      g.append('text')
        .attr('x', 14)
        .attr('y', 9)
        .style('font-size', '10px')
        .style('fill', 'var(--ink-2)')
        .text(species);
    });

    // Per-species trends on sum values, with regression lines
    const speciesTrends = {};
    let hasAnySignificant = false;

    speciesList.forEach((species) => {
      const points = data.years
        .filter((d) => d.species === species && d.sum !== null)
        .map((d) => ({ year: d.year, value: d.sum }));

      const trend = computeRegression(points);
      speciesTrends[species] = trend;
      if (trend.isSignificant) hasAnySignificant = true;

      // Draw regression line in the species color
      if (trend.isSignificant && trend.regressionLine.length > 1) {
        const trendLine = d3
          .line()
          .x((d) => xScale(d.x))
          .y((d) => yScale(d.y));

        svg
          .append('path')
          .datum(trend.regressionLine)
          .attr('fill', 'none')
          .attr('stroke', getSpeciesColor(species))
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '5,5')
          .attr('d', trendLine)
          .attr('opacity', 0.7);
      }
    });

    if (onTrendInfoChangeRef.current) {
      onTrendInfoChangeRef.current({
        speciesTrends,
        hasAnySignificantTrend: hasAnySignificant,
      });
    }
  }

  useEffect(() => {
    if (!data?.years?.length) return;

    d3.select(svgRef.current).selectAll('*').remove();

    const isSpeciesData = DATASETS[dataType]?.kind === 'species';

    if (isSpeciesData) {
      renderStackedAreaChart(data, coverage);
    } else {
      renderAreaChart(data, dataType, coverage);
    }
  }, [data, dataType, coverage]);

  return (
    <Box>
      <svg ref={svgRef} style={{ width: '100%', display: 'block' }}></svg>
    </Box>
  );
};

AOISummaryChart.propTypes = {
  data: PropTypes.shape({
    years: PropTypes.array,
    reporting: PropTypes.array,
    hexCount: PropTypes.number,
  }),
  onTrendInfoChange: PropTypes.func,
  dataType: PropTypes.string,
  coverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
};

/**
 * Linear trend plus the display fields the AOI panel reads
 */
function computeRegression(dataPoints) {
  const trend = linearTrend(dataPoints);
  return {
    ...trend,
    trend: trend.slope > 0 ? 'Increasing' : trend.slope < 0 ? 'Decreasing' : 'Stable',
    changePerYear: Math.abs(trend.slope).toFixed(1),
  };
}

export default AOISummaryChart;
