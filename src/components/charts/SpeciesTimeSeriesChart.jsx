import { Box } from '@mui/material';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { getKelpColor, getSpeciesColor, getSpeciesDisplayName } from '../../utils/colorScale';
import { yearTicks } from '../../utils/datasetYears';
import { DEFAULT_DATA_YEARS } from '../../utils/dataSources';
import { linearTrend, MIN_TREND_YEARS } from '../../utils/trend';

const SpeciesTimeSeriesChart = ({
  data, // Filtered data array for the selected site/region
  selectedYear,
  dataSource = 'drone', // "drone" or "aco"
  noDataMessage = 'No data available',
  layerMaxKelp = null,
  onTrendInfoChange,
  minYearsForTrend = MIN_TREND_YEARS, // Minimum years of data required to show trend line
  yearCoverage = null,
}) => {
  const svgRef = useRef(null);

  // Store callback in ref to avoid infinite re-renders
  const onTrendInfoChangeRef = useRef(onTrendInfoChange);
  useEffect(() => {
    onTrendInfoChangeRef.current = onTrendInfoChange;
  }, [onTrendInfoChange]);

  useEffect(() => {
    if (!data || data.length === 0) {
      d3.select(svgRef.current).selectAll('*').remove();
      d3.select(svgRef.current)
        .append('text')
        .attr('x', 300)
        .attr('y', 100)
        .style('text-anchor', 'middle')
        .style('fill', 'var(--ink-3)')
        .text(noDataMessage);
      return;
    }

    // Clear previous chart
    d3.select(svgRef.current).selectAll('*').remove();

    // Get species list from data
    const speciesList = [...new Set(data.map((d) => d.species))].sort();

    // Year axis comes from the dataset's derived coverage; the static fallback
    // only covers a render before the GeoJSON has loaded
    const coverage = yearCoverage?.years?.length
      ? yearCoverage
      : (DEFAULT_DATA_YEARS[dataSource] ?? DEFAULT_DATA_YEARS.drone);
    const years = coverage.years;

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

    // Calculate trend for each species separately
    const speciesTrends = {};
    speciesList.forEach((species) => {
      // A record means the species was surveyed that year; zero is a real observation
      const speciesDataPoints = dataByYear.filter((d) =>
        data.some((r) => r.year === d.year && r.species === species)
      );
      const trendResult = linearTrend(
        speciesDataPoints.map((d) => ({ year: d.year, value: d[species] }))
      );
      const trendText =
        trendResult.slope > 0 ? 'Increasing' : trendResult.slope < 0 ? 'Decreasing' : 'Stable';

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

    // Check if any species has enough years to even assess a trend
    const maxYearsWithData = Math.max(
      ...Object.values(speciesTrends).map((t) => t.yearsWithData),
      0
    );
    const insufficientData = maxYearsWithData < minYearsForTrend;

    const newTrendInfo = {
      speciesTrends,
      significantTrends,
      hasMissingData,
      hasAnySignificantTrend: significantTrends.length > 0,
      insufficientData,
    };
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
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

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
    const tickValues = yearTicks(coverage.firstYear, coverage.lastYear);
    svg
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(tickValues))
      .selectAll('text')
      .style('text-anchor', 'middle');

    // Add Y axis
    svg.append('g').call(d3.axisLeft(yScale));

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
        .selectAll('.year-group')
        .data(dataByYear)
        .enter()
        .append('g')
        .attr('class', 'year-group')
        .attr('transform', (d) => `translate(${xScale(d.year)},0)`);

      // Add "no data" background bar for years without data
      yearGroups
        .filter((d) => !d.hasData)
        .append('rect')
        .attr('class', 'no-data-bar')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', xScale.bandwidth())
        .attr('height', height)
        .attr('fill', 'none')
        .style('stroke', 'var(--chart-mark)')
        .attr('stroke-width', 1)
        .attr('opacity', 0.1)
        .on('mouseover', function (event, d) {
          d3.selectAll('.d3-tooltip').remove();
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
          tooltip.html(`Year: ${d.year}<br/>No data available`);

          const tooltipNode = tooltip.node();
          const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
          const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
          tooltip
            .style('left', (flipLeft ? event.pageX - tooltipWidth - 10 : event.pageX + 10) + 'px')
            .style('top', event.pageY - 28 + 'px');
        })
        .on('mouseout', function () {
          d3.selectAll('.d3-tooltip').remove();
        });

      // Add species bars for years with data
      yearGroups
        .filter((d) => d.hasData)
        .each(function (yearData) {
          const group = d3.select(this);

          speciesList.forEach((species) => {
            const value = yearData[species];

            group
              .append('rect')
              .attr('class', 'species-bar')
              .attr('x', subScale(species))
              .attr('y', value > 0 ? yScale(value) : height - zeroBarHeight)
              .attr('width', subScale.bandwidth())
              .attr('height', value > 0 ? height - yScale(value) : zeroBarHeight)
              .style('fill', value > 0 ? speciesColorScale(species) : 'var(--chart-zero)')
              .style('stroke', value === 0 ? 'var(--chart-zero-stroke)' : 'none')
              .attr('stroke-width', value === 0 ? 1 : 0)
              .attr('opacity', 0.8)
              .on('mouseover', function (event) {
                d3.select(this).attr('opacity', 1);
                d3.selectAll('.d3-tooltip').remove();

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

                const totalText = `Total: ${Math.round(yearData.total).toLocaleString()} m²`;
                const speciesText =
                  species !== 'Mixed'
                    ? `<i>${getSpeciesDisplayName(species)}</i>: ${Math.round(value).toLocaleString()} m²`
                    : `${getSpeciesDisplayName(species)}: ${Math.round(value).toLocaleString()} m²`;

                tooltip.html(`Year: ${yearData.year}<br/>${totalText}<br/>${speciesText}`);

                const tooltipNode = tooltip.node();
                const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
                const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
                tooltip
                  .style(
                    'left',
                    (flipLeft ? event.pageX - tooltipWidth - 10 : event.pageX + 10) + 'px'
                  )
                  .style('top', event.pageY - 28 + 'px');
              })
              .on('mouseout', function () {
                d3.select(this).attr('opacity', 0.8);
                d3.selectAll('.d3-tooltip').remove();
              });
          });
        });
    } else {
      // Single bars colored by value (for satellite data or single species)
      svg
        .selectAll('.bar')
        .data(dataByYear)
        .enter()
        .append('rect')
        .attr('class', 'bar')
        .attr('x', (d) => xScale(d.year))
        .attr('y', (d) => {
          if (!d.hasData) return 0; // No data - full height empty bar
          if (d.total === 0) return height - zeroBarHeight; // Zero value - small bar at bottom
          return yScale(d.total); // Normal bar
        })
        .attr('width', xScale.bandwidth())
        .attr('height', (d) => {
          if (!d.hasData) return height; // No data - full height
          if (d.total === 0) return zeroBarHeight; // Zero value - small indicator
          return height - yScale(d.total); // Normal bar
        })
        .attr('fill', (d) => {
          if (!d.hasData) return 'none'; // No survey data - empty bar
          if (d.total === 0) return 'var(--chart-zero)'; // Surveyed but 0 kelp - light gray bar
          // Color based on total value, matching hexagon colors
          return getKelpColor(d.total, maxKelpForColor, dataSource);
        })
        .style('stroke', (d) =>
          !d.hasData ? 'var(--chart-mark)' : d.total === 0 ? 'var(--chart-zero-stroke)' : 'none'
        )
        .attr('stroke-width', (d) => (!d.hasData ? 1 : d.total === 0 ? 1 : 0))
        .attr('opacity', (d) => (d.hasData ? 0.8 : 0.1))
        .on('mouseover', function (event, d) {
          // Remove any existing tooltips first
          d3.selectAll('.d3-tooltip').remove();

          if (d.hasData) {
            d3.select(this).attr('opacity', 1);
          }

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

          if (d.hasData) {
            // Build species breakdown for tooltip
            const speciesBreakdown = speciesList
              .filter((sp) => d[sp] > 0)
              .map((sp) =>
                sp !== 'Mixed'
                  ? `<i>${getSpeciesDisplayName(sp)}</i>: ${Math.round(d[sp]).toLocaleString()} m²`
                  : `${getSpeciesDisplayName(sp)}: ${Math.round(d[sp]).toLocaleString()} m²`
              )
              .join('<br/>');

            tooltip.html(
              `Year: ${d.year}<br/>Total: ${Math.round(
                d.total
              ).toLocaleString()} m²${speciesBreakdown ? '<br/>' + speciesBreakdown : ''}`
            );
          } else {
            tooltip.html(`Year: ${d.year}<br/>No data available`);
          }

          {
            const tooltipNode = tooltip.node();
            const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
            const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
            tooltip
              .style('left', (flipLeft ? event.pageX - tooltipWidth - 10 : event.pageX + 10) + 'px')
              .style('top', event.pageY - 28 + 'px');
          }
        })
        .on('mouseout', function (event, d) {
          d3.select(this).attr('opacity', d.hasData ? 0.8 : 0.1);
          d3.selectAll('.d3-tooltip').remove();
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
          .append('path')
          .datum(regressionLine)
          .attr('fill', 'none')
          .attr('stroke', speciesColorScale(species))
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '5,5')
          .attr('d', lineGenerator)
          .attr('opacity', 0.7);
      }
    });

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
  }, [data, selectedYear, dataSource, noDataMessage, layerMaxKelp, minYearsForTrend, yearCoverage]);

  return (
    <Box>
      {/* Chart */}
      <svg ref={svgRef} style={{ width: '100%', display: 'block' }}></svg>
    </Box>
  );
};

SpeciesTimeSeriesChart.propTypes = {
  data: PropTypes.arrayOf(PropTypes.object),
  selectedYear: PropTypes.number,
  dataSource: PropTypes.string,
  noDataMessage: PropTypes.string,
  layerMaxKelp: PropTypes.number,
  onTrendInfoChange: PropTypes.func,
  minYearsForTrend: PropTypes.number,
  yearCoverage: PropTypes.shape({
    years: PropTypes.arrayOf(PropTypes.number),
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
};

export default SpeciesTimeSeriesChart;
