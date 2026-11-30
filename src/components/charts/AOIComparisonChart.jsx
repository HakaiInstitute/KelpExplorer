import { Box, Typography } from '@mui/material';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useContainerWidth } from '../../hooks/useContainerWidth';
import { useDevice } from '../../hooks/useDevice';
import { yearlyTotals } from '../../utils/aoiAnalysis';
import {
  bindTooltip,
  callZoom,
  chartMarginLeft,
  IDENTITY_ZOOM,
  leftAxis,
  plotZoom,
  sameZoom,
  sharedZoom,
  tooltipLeft,
  zoomFilter,
} from '../../utils/chartTouch';
import { mergeCoverage } from '../../utils/datasetYears';
import { DATASET_SERIES, DEFAULT_DATA_YEARS } from '../../utils/dataSources';

const CLIP_ID = 'clip-aoi-comparison';

/** Returns ~8 evenly-spaced integer tick values for the current x scale domain. */
function getXTicks(scale) {
  const [min, max] = scale.domain();
  const span = max - min;
  const step = span <= 8 ? 1 : span <= 16 ? 2 : span <= 40 ? 5 : 10;
  const first = Math.ceil(min / step) * step;
  return d3.range(first, Math.ceil(max), step);
}

const SOURCES = DATASET_SERIES;

const hasValue = (d) => d.sum !== null;

const AOIComparisonChart = ({
  aoiAnalysis,
  dataYears = DEFAULT_DATA_YEARS,
  visible,
  onToggleSource,
  zoomTransform,
  onZoomChange,
}) => {
  const svgRef = useRef(null);
  const observedWidth = useContainerWidth(svgRef);
  const { isMobile } = useDevice();
  // Shared form (sharedZoom), so a resize keeps the years in view
  const zoomStateRef = useRef(IDENTITY_ZOOM);
  const plotWidthRef = useRef(1);
  const zoomBehaviorRef = useRef(null);
  const overlayRectRef = useRef(null);
  const suppressZoomSync = useRef(false);
  const [isZoomed, setIsZoomed] = useState(false);

  // Determine which sources have data — memoized so the chart-building effect
  // below can depend on it without rebuilding on every render
  const availableSources = useMemo(
    () => SOURCES.filter((s) => aoiAnalysis?.[s.key] && aoiAnalysis[s.key].hexCount > 0),
    [aoiAnalysis]
  );

  // Spans every source the chart can draw — AOIPercentCoverChart derives the
  // same domain so the two stay in step under the shared zoom
  const xDomain = useMemo(() => {
    const { firstYear, lastYear } = mergeCoverage(SOURCES.map((s) => dataYears?.[s.key]));
    return Number.isFinite(firstYear) && Number.isFinite(lastYear) ? [firstYear, lastYear] : null;
  }, [dataYears]);

  const hasPartialYears = availableSources.some(
    (s) =>
      visible[s.key] &&
      yearlyTotals(aoiAnalysis[s.key]).some(
        (p) => hasValue(p) && p.hexes < aoiAnalysis[s.key].hexCount
      )
  );

  const handleResetZoom = () => {
    if (zoomBehaviorRef.current && overlayRectRef.current) {
      overlayRectRef.current.call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
    }
  };

  useEffect(() => {
    if (!aoiAnalysis || !xDomain) return;

    d3.select(svgRef.current).selectAll('*').remove();

    // Build series for each visible source that has data
    const seriesMap = {};
    availableSources.forEach((s) => {
      if (visible[s.key]) {
        const { hexCount } = aoiAnalysis[s.key];
        seriesMap[s.key] = yearlyTotals(aoiAnalysis[s.key]).map((p) => ({
          ...p,
          hexCount,
          partial: p.hexes < hexCount,
        }));
      }
    });

    const allPoints = Object.values(seriesMap).flat().filter(hasValue);
    if (allPoints.length === 0) return;

    const margin = { top: 10, right: 16, bottom: 25, left: chartMarginLeft(isMobile) };
    const containerWidth = observedWidth || svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    plotWidthRef.current = width;
    const height = 220 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Clip path to prevent lines/dots from overflowing chart area
    svg
      .append('defs')
      .append('clipPath')
      .attr('id', CLIP_ID)
      .append('rect')
      .attr('width', width)
      .attr('height', height);

    // X: every year any source covers
    const xScale = d3.scaleLinear().domain(xDomain).range([0, width]);
    // Mutable reference to current (possibly zoomed) x scale for tooltip
    let currentXScale = xScale;

    const maxSum = d3.max(allPoints, (d) => d.sum) || 1;
    const yScale = d3
      .scaleLinear()
      .domain([0, maxSum * 1.1])
      .nice()
      .range([height, 0]);

    // Axes
    const xAxisGroup = svg
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(getXTicks(xScale)).tickFormat(d3.format('d')));

    svg.append('g').call(leftAxis(yScale, isMobile));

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

    // Clipped group for lines and dots
    const chartArea = svg.append('g').attr('clip-path', `url(#${CLIP_ID})`);

    // Draw each visible source
    availableSources.forEach((source) => {
      if (!visible[source.key]) return;
      const points = seriesMap[source.key];
      if (!points || points.length === 0) return;

      const lineGen = d3
        .line()
        .defined(hasValue)
        .x((d) => xScale(d.year))
        .y((d) => yScale(d.sum))
        .curve(d3.curveMonotoneX);

      chartArea
        .append('path')
        .datum(points)
        .attr('class', `line-${source.key}`)
        .attr('fill', 'none')
        .attr('stroke', source.color)
        .attr('stroke-width', 1.5)
        .attr('d', lineGen);

      chartArea
        .selectAll(`.dot-${source.key}`)
        .data(points.filter(hasValue))
        .enter()
        .append('circle')
        .attr('class', `dot-${source.key}`)
        .attr('cx', (d) => xScale(d.year))
        .attr('cy', (d) => yScale(d.sum))
        .attr('r', 3)
        // Hollow where only some hexagons have data that year
        .style('fill', (d) => (d.partial ? 'var(--chart-gap)' : source.color))
        .style('stroke', (d) => (d.partial ? source.color : 'var(--chart-gap)'))
        .attr('stroke-width', (d) => (d.partial ? 1.5 : 1));
    });

    // Interactive tooltip overlay
    const focusLine = svg
      .append('line')
      .attr('y1', 0)
      .attr('y2', height)
      .style('stroke', 'var(--ink-4)')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('display', 'none');

    // Collect all visible data indexed by year for tooltip
    const allByYear = new Map();
    availableSources.forEach((source) => {
      if (!visible[source.key]) return;
      const points = seriesMap[source.key];
      if (!points) return;
      points.filter(hasValue).forEach((p) => {
        if (!allByYear.has(p.year)) allByYear.set(p.year, {});
        allByYear.get(p.year)[source.key] = p;
      });
    });
    const allYears = Array.from(allByYear.keys()).sort((a, b) => a - b);
    const bisector = d3.bisector((d) => d).left;

    const overlayRect = svg
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'none')
      .attr('pointer-events', 'all')
      .style('cursor', 'crosshair');

    const unbindTooltip = bindTooltip(overlayRect, {
      follow: true,
      show(event) {
        const [mx] = d3.pointer(event);
        const x0 = currentXScale.invert(mx);
        const idx = bisector(allYears, x0, 1);
        const y0 = allYears[idx - 1];
        const y1 = allYears[idx];
        if (y0 === undefined && y1 === undefined) return;
        const year =
          y1 === undefined || (y0 !== undefined && Math.abs(x0 - y0) <= Math.abs(y1 - x0))
            ? y0
            : y1;

        focusLine
          .attr('x1', currentXScale(year))
          .attr('x2', currentXScale(year))
          .style('display', null);

        d3.selectAll('.d3-tooltip').remove();

        const yearData = allByYear.get(year);
        if (!yearData) return;

        const lines = availableSources
          .filter((s) => visible[s.key] && yearData[s.key] !== undefined)
          .map((s) => {
            const p = yearData[s.key];
            const partial = p.partial ? ` (${p.hexes} of ${p.hexCount} hexagons)` : '';
            return `<span style="color:${s.color}">${p.partial ? '○' : '●'}</span> ${s.label}: ${Math.round(p.sum).toLocaleString()} m²${partial}`;
          })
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
          .html(`<strong>${year}</strong><br/>` + lines);

        const tooltipNode = d3.select('.d3-tooltip').node();
        const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
        d3.select('.d3-tooltip')
          .style(
            'left',
            tooltipLeft(event.pageX, tooltipWidth, { gap: 12, preferLeft: true }) + 'px'
          )
          .style('top', event.pageY - 28 + 'px');
      },
      hide() {
        focusLine.style('display', 'none');
        d3.selectAll('.d3-tooltip').remove();
      },
    });

    // Zoom behavior (x-axis only)
    const zoom = d3
      .zoom()
      .filter(zoomFilter)
      .scaleExtent([1, 20])
      .translateExtent([
        [0, 0],
        [width, height],
      ])
      .extent([
        [0, 0],
        [width, height],
      ])
      .on('zoom', (event) => {
        const t = event.transform;
        zoomStateRef.current = sharedZoom(t, width);
        currentXScale = t.rescaleX(xScale);
        setIsZoomed(t.k !== 1 || t.x !== 0);

        if (!suppressZoomSync.current && onZoomChange) onZoomChange(zoomStateRef.current);

        xAxisGroup.call(
          d3
            .axisBottom(currentXScale)
            .tickValues(getXTicks(currentXScale))
            .tickFormat(d3.format('d'))
        );

        // Update lines and dots
        availableSources.forEach((source) => {
          if (!visible[source.key]) return;
          const points = seriesMap[source.key];
          if (!points || points.length === 0) return;

          const newLineGen = d3
            .line()
            .defined(hasValue)
            .x((d) => currentXScale(d.year))
            .y((d) => yScale(d.sum))
            .curve(d3.curveMonotoneX);

          chartArea.select(`.line-${source.key}`).attr('d', newLineGen);
          chartArea.selectAll(`.dot-${source.key}`).attr('cx', (d) => currentXScale(d.year));
        });
      });

    callZoom(overlayRect, zoom);
    // Restore zoom state across re-renders (e.g. toggling series visibility)
    overlayRect.call(zoom.transform, plotZoom(zoomStateRef.current, width));
    zoomBehaviorRef.current = zoom;
    overlayRectRef.current = overlayRect;

    return unbindTooltip;
  }, [aoiAnalysis, visible, availableSources, xDomain, onZoomChange, observedWidth, isMobile]);

  // Apply externally-driven zoom (from the sibling chart) without echoing back
  useEffect(() => {
    if (!zoomTransform || !zoomBehaviorRef.current || !overlayRectRef.current) return;
    if (sameZoom(zoomStateRef.current, zoomTransform)) return;
    suppressZoomSync.current = true;
    overlayRectRef.current.call(
      zoomBehaviorRef.current.transform,
      plotZoom(zoomTransform, plotWidthRef.current)
    );
    suppressZoomSync.current = false;
  }, [zoomTransform]);

  if (!aoiAnalysis) return null;

  return (
    <Box>
      {/* Legend row + zoom reset */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          mb: 0.5,
          px: 0.5,
          gap: 0.5,
        }}
      >
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          {SOURCES.map((source) => {
            const hasData = aoiAnalysis[source.key] && aoiAnalysis[source.key].hexCount > 0;
            if (!hasData) return null;

            const isActive = visible[source.key];

            return (
              <Box
                key={source.key}
                onClick={() => onToggleSource(source.key)}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                  cursor: 'pointer',
                  userSelect: 'none',
                  opacity: isActive ? 1 : 0.5,
                  transition: 'opacity 0.15s',
                  '&:hover': { opacity: isActive ? 0.85 : 0.65 },
                }}
              >
                <Box
                  sx={{
                    width: 12,
                    height: 12,
                    borderRadius: '2px',
                    border: `1.5px solid ${source.color}`,
                    backgroundColor: isActive ? source.color : 'transparent',
                    transition: 'background-color 0.15s',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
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
                    fontSize: '0.7rem',
                    color: isActive ? 'var(--ink-2)' : 'var(--ink-4)',
                    fontWeight: isActive ? 600 : 400,
                  }}
                >
                  {source.label}
                </Typography>
              </Box>
            );
          })}
        </Box>
        {isZoomed && (
          <Typography
            onClick={handleResetZoom}
            variant="caption"
            sx={{
              fontSize: '0.65rem',
              color: 'var(--ink-3)',
              cursor: 'pointer',
              userSelect: 'none',
              '&:hover': { color: 'var(--ink-2)' },
            }}
          >
            Reset zoom
          </Typography>
        )}
      </Box>

      <svg ref={svgRef} style={{ width: '100%', display: 'block' }} />
      {hasPartialYears && (
        <Typography
          variant="caption"
          sx={{ display: 'block', px: 0.5, fontSize: '0.65rem', color: 'var(--ink-3)' }}
        >
          ○ Only some hexagons have data that year; the total is a lower bound.
        </Typography>
      )}
    </Box>
  );
};

AOIComparisonChart.propTypes = {
  aoiAnalysis: PropTypes.objectOf(PropTypes.object),
  dataYears: PropTypes.object,
  /** Shown state per DATASET_SERIES key */
  visible: PropTypes.objectOf(PropTypes.bool).isRequired,
  onToggleSource: PropTypes.func.isRequired,
  /** A sharedZoom() value */
  zoomTransform: PropTypes.object,
  onZoomChange: PropTypes.func,
};

export default AOIComparisonChart;
