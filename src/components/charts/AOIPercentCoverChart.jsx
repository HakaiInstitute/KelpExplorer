import { Box, Typography } from '@mui/material';
import area from '@turf/area';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';

import { mergeCoverage } from '../../utils/datasetYears';
import { DEFAULT_DATA_YEARS } from '../../utils/dataSources';

const CLIP_ID = 'clip-aoi-percent';

/** Returns ~8 evenly-spaced integer tick values for the current x scale domain. */
function getXTicks(scale) {
  const [min, max] = scale.domain();
  const span = max - min;
  const step = span <= 8 ? 1 : span <= 16 ? 2 : span <= 40 ? 5 : 10;
  const first = Math.ceil(min / step) * step;
  return d3.range(first, Math.ceil(max), step);
}

const SOURCES = [
  { key: 'landsat', label: 'Landsat', color: '#7c3aed' },
  { key: 'planet', label: 'Planet', color: '#0891b2' },
  { key: 'drone', label: 'Drone', color: '#059669' },
  { key: 'aco', label: 'Aircraft', color: '#d97706' },
];

/**
 * Compute total geographic area (m²) of hex geometries using turf/area.
 */
function computeTotalHexArea(geometries) {
  if (!geometries?.length) return 0;
  return geometries.reduce((sum, geom) => sum + area(geom), 0);
}

/**
 * Extracts { year, pct } array from an aoiAnalysis data source.
 * pct = (kelp area / total hex footprint area) × 100
 */
function extractPercentSeries(sourceData, totalHexArea) {
  if (!sourceData?.years?.length || totalHexArea <= 0) return [];

  const hasSpecies = sourceData.years.some((d) => d.species);

  if (!hasSpecies) {
    return sourceData.years
      .filter((d) => d.sum !== null && d.sum > 0)
      .map((d) => ({ year: d.year, pct: (d.sum / totalHexArea) * 100 }));
  }

  // Aggregate species sums per year first
  const byYear = new Map();
  sourceData.years.forEach((d) => {
    if (d.sum !== null && d.sum > 0) {
      byYear.set(d.year, (byYear.get(d.year) || 0) + d.sum);
    }
  });

  return Array.from(byYear.entries())
    .map(([year, sum]) => ({ year, pct: (sum / totalHexArea) * 100 }))
    .sort((a, b) => a.year - b.year);
}

const AOIPercentCoverChart = ({
  aoiAnalysis,
  dataYears = DEFAULT_DATA_YEARS,
  zoomTransform,
  onZoomChange,
}) => {
  const svgRef = useRef(null);
  const zoomStateRef = useRef(d3.zoomIdentity);
  const zoomBehaviorRef = useRef(null);
  const overlayRectRef = useRef(null);
  const suppressZoomSync = useRef(false);
  const [isZoomed, setIsZoomed] = useState(false);

  // Pre-compute hex areas per source (expensive, memoize)
  const hexAreas = useMemo(() => {
    if (!aoiAnalysis) return {};
    const areas = {};
    SOURCES.forEach((s) => {
      if (aoiAnalysis[s.key]?.geometries) {
        areas[s.key] = computeTotalHexArea(aoiAnalysis[s.key].geometries);
      }
    });
    return areas;
  }, [aoiAnalysis]);

  // Memoized so the chart-building effect below can depend on it without
  // rebuilding on every render
  const availableSources = useMemo(
    () =>
      SOURCES.filter(
        (s) => aoiAnalysis?.[s.key] && aoiAnalysis[s.key].hexCount > 0 && hexAreas[s.key] > 0
      ),
    [aoiAnalysis, hexAreas]
  );

  // Derived exactly as in AOIComparisonChart — the shared zoom needs one domain
  const xDomain = useMemo(() => {
    const { firstYear, lastYear } = mergeCoverage(SOURCES.map((s) => dataYears?.[s.key]));
    return Number.isFinite(firstYear) && Number.isFinite(lastYear) ? [firstYear, lastYear] : null;
  }, [dataYears]);

  const [visible, setVisible] = useState(() => {
    const init = {};
    SOURCES.forEach((s) => (init[s.key] = true));
    return init;
  });

  const toggleSource = (key) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleResetZoom = () => {
    if (zoomBehaviorRef.current && overlayRectRef.current) {
      overlayRectRef.current.call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
    }
  };

  useEffect(() => {
    if (!aoiAnalysis || !xDomain) return;

    d3.select(svgRef.current).selectAll('*').remove();

    const seriesMap = {};
    availableSources.forEach((s) => {
      if (visible[s.key]) {
        seriesMap[s.key] = extractPercentSeries(aoiAnalysis[s.key], hexAreas[s.key]);
      }
    });

    const allPoints = Object.values(seriesMap).flat();
    if (allPoints.length === 0) return;

    const margin = { top: 10, right: 16, bottom: 25, left: 84 };
    const containerWidth = svgRef.current?.parentElement?.offsetWidth || 700;
    const width = containerWidth - margin.left - margin.right;
    const height = 220 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Clip path
    svg
      .append('defs')
      .append('clipPath')
      .attr('id', CLIP_ID)
      .append('rect')
      .attr('width', width)
      .attr('height', height);

    const xScale = d3.scaleLinear().domain(xDomain).range([0, width]);
    let currentXScale = xScale;

    const maxPct = d3.max(allPoints, (d) => d.pct) || 1;
    const yScale = d3
      .scaleLinear()
      .domain([0, Math.min(maxPct * 1.1, 100)])
      .nice()
      .range([height, 0]);

    // Axes
    const xAxisGroup = svg
      .append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickValues(getXTicks(xScale)).tickFormat(d3.format('d')));

    svg.append('g').call(d3.axisLeft(yScale).tickFormat((d) => `${d}%`));

    // Y axis label
    svg
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -margin.left)
      .attr('x', -height / 2)
      .attr('dy', '1em')
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .text('Kelp Cover (% of surveyed area)');

    // Clipped group for lines and dots
    const chartArea = svg.append('g').attr('clip-path', `url(#${CLIP_ID})`);

    availableSources.forEach((source) => {
      if (!visible[source.key]) return;
      const points = seriesMap[source.key];
      if (!points || points.length === 0) return;

      const lineGen = d3
        .line()
        .x((d) => xScale(d.year))
        .y((d) => yScale(d.pct))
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
        .data(points)
        .enter()
        .append('circle')
        .attr('class', `dot-${source.key}`)
        .attr('cx', (d) => xScale(d.year))
        .attr('cy', (d) => yScale(d.pct))
        .attr('r', 3)
        .attr('fill', source.color)
        .attr('stroke', 'white')
        .attr('stroke-width', 1);
    });

    // Tooltip
    const focusLine = svg
      .append('line')
      .attr('y1', 0)
      .attr('y2', height)
      .attr('stroke', '#9ca3af')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('display', 'none');

    const allByYear = new Map();
    availableSources.forEach((source) => {
      if (!visible[source.key]) return;
      const points = seriesMap[source.key];
      if (!points) return;
      points.forEach((p) => {
        if (!allByYear.has(p.year)) allByYear.set(p.year, {});
        allByYear.get(p.year)[source.key] = p.pct;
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
      .style('cursor', 'crosshair')
      .on('mousemove', function (event) {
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

        d3.selectAll('.d3-tooltip-pct').remove();

        const yearData = allByYear.get(year);
        if (!yearData) return;

        const lines = availableSources
          .filter((s) => visible[s.key] && yearData[s.key] !== undefined)
          .map(
            (s) =>
              `<span style="color:${s.color}">●</span> ${s.label}: ${yearData[s.key].toFixed(1)}%`
          )
          .join('<br/>');

        d3.select('body')
          .append('div')
          .attr('class', 'd3-tooltip-pct')
          .style('position', 'absolute')
          .style('background', 'rgba(0, 0, 0, 0.85)')
          .style('color', 'white')
          .style('padding', '8px 10px')
          .style('border-radius', '4px')
          .style('font-size', '12px')
          .style('pointer-events', 'none')
          .style('z-index', '9999')
          .html(`<strong>${year}</strong><br/>` + lines);

        const tooltipNode = d3.select('.d3-tooltip-pct').node();
        const tooltipWidth = tooltipNode ? tooltipNode.offsetWidth : 120;
        const flipLeft = event.pageX + tooltipWidth + 20 > window.innerWidth;
        d3.select('.d3-tooltip-pct')
          .style('left', (flipLeft ? event.pageX - tooltipWidth - 12 : event.pageX + 12) + 'px')
          .style('top', event.pageY - 28 + 'px');
      })
      .on('mouseout', function () {
        focusLine.style('display', 'none');
        d3.selectAll('.d3-tooltip-pct').remove();
      });

    // Zoom behavior (x-axis only)
    const zoom = d3
      .zoom()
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
        zoomStateRef.current = t;
        currentXScale = t.rescaleX(xScale);
        setIsZoomed(t.k !== 1 || t.x !== 0);

        if (!suppressZoomSync.current && onZoomChange) onZoomChange(t);

        xAxisGroup.call(
          d3
            .axisBottom(currentXScale)
            .tickValues(getXTicks(currentXScale))
            .tickFormat(d3.format('d'))
        );

        availableSources.forEach((source) => {
          if (!visible[source.key]) return;
          const points = seriesMap[source.key];
          if (!points || points.length === 0) return;

          const newLineGen = d3
            .line()
            .x((d) => currentXScale(d.year))
            .y((d) => yScale(d.pct))
            .curve(d3.curveMonotoneX);

          chartArea.select(`.line-${source.key}`).attr('d', newLineGen);
          chartArea.selectAll(`.dot-${source.key}`).attr('cx', (d) => currentXScale(d.year));
        });
      });

    overlayRect.call(zoom);
    overlayRect.call(zoom.transform, zoomStateRef.current);
    zoomBehaviorRef.current = zoom;
    overlayRectRef.current = overlayRect;
  }, [aoiAnalysis, visible, hexAreas, availableSources, xDomain, onZoomChange]);

  // Apply externally-driven zoom (from the sibling chart) without echoing back
  useEffect(() => {
    if (!zoomTransform || !zoomBehaviorRef.current || !overlayRectRef.current) return;
    const cur = zoomStateRef.current;
    if (cur.k === zoomTransform.k && cur.x === zoomTransform.x && cur.y === zoomTransform.y) return;
    suppressZoomSync.current = true;
    overlayRectRef.current.call(zoomBehaviorRef.current.transform, zoomTransform);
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
            const hasData =
              aoiAnalysis[source.key] &&
              aoiAnalysis[source.key].hexCount > 0 &&
              hexAreas[source.key] > 0;
            if (!hasData) return null;

            const isActive = visible[source.key];

            return (
              <Box
                key={source.key}
                onClick={() => toggleSource(source.key)}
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
                    color: isActive ? '#374151' : '#9ca3af',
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
              color: '#6b7280',
              cursor: 'pointer',
              userSelect: 'none',
              '&:hover': { color: '#374151' },
            }}
          >
            Reset zoom
          </Typography>
        )}
      </Box>

      <svg ref={svgRef} style={{ width: '100%', display: 'block' }} />
    </Box>
  );
};

AOIPercentCoverChart.propTypes = {
  aoiAnalysis: PropTypes.shape({
    landsat: PropTypes.object,
    planet: PropTypes.object,
    drone: PropTypes.object,
    aco: PropTypes.object,
  }),
  dataYears: PropTypes.object,
  zoomTransform: PropTypes.object,
  onZoomChange: PropTypes.func,
};

export default AOIPercentCoverChart;
