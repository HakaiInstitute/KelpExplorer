import bbox from '@turf/bbox';
import * as d3 from 'd3';
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { useColorMode } from '../../hooks/useColorMode';
import { fetchDataUrl } from '../../utils/fetchDataUrl';

const MAPBOX_TOKEN =
  'pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg';

/**
 * SVG mini-map with a Mapbox basemap background, hexagon outlines, and AOI polygon.
 * Uses Mapbox Static Images API for the basemap and a manual Web Mercator
 * projection (via d3.geoTransform) for vector overlays so they align exactly.
 */
const AOIMiniMap = ({
  aoiGeojson,
  geometries = [],
  hexColor = '#6b7280',
  width = 180,
  height = 120,
  fluid = false,
}) => {
  const svgRef = useRef(null);
  const { mode } = useColorMode();

  useEffect(() => {
    if (!aoiGeojson || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const aoiFeature = aoiGeojson.features[0];
    if (!aoiFeature) return;

    // Combine AOI + hexagons for bbox calculation
    const allFeatures = [aoiFeature];
    geometries.forEach((g) => {
      allFeatures.push({ type: 'Feature', geometry: g, properties: {} });
    });
    const combined = { type: 'FeatureCollection', features: allFeatures };
    const [w, s, e, n] = bbox(combined);

    // 15% padding so features don't touch the edge
    const padLng = (e - w) * 0.15 || 0.01;
    const padLat = (n - s) * 0.15 || 0.01;
    const pW = w - padLng;
    const pS = s - padLat;
    const pE = e + padLng;
    const pN = n + padLat;

    // --- Manual Web Mercator projection matching Mapbox static image ---
    const toRad = (deg) => (deg * Math.PI) / 180;
    const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + toRad(lat) / 2));

    // Padded bbox in Mercator coordinates
    const mx0 = toRad(pW);
    const mx1 = toRad(pE);
    const my0 = mercY(pS);
    const my1 = mercY(pN);

    // Scale to fit bbox in pixel dimensions, maintaining aspect ratio
    const scaleX = width / (mx1 - mx0);
    const scaleY = height / (my1 - my0);
    const sc = Math.min(scaleX, scaleY);

    // Center offsets (handles aspect ratio mismatch)
    const dx = (width - (mx1 - mx0) * sc) / 2;
    const dy = (height - (my1 - my0) * sc) / 2;

    // Custom projection via geoTransform — exact Web Mercator, no D3 clipping
    const projection = d3.geoTransform({
      point: function (lng, lat) {
        const x = (toRad(lng) - mx0) * sc + dx;
        const y = (my1 - mercY(lat)) * sc + dy;
        this.stream.point(x, y);
      },
    });
    const pathGen = d3.geoPath().projection(projection);

    // Mapbox Static Images API URL with the same padded bbox
    const basemapUrl = (style) =>
      `https://api.mapbox.com/styles/v1/mapbox/${style}-v11/static/[${pW},${pS},${pE},${pN}]/${width}x${height}@2x?access_token=${MAPBOX_TOKEN}&logo=false&attribution=false`;
    const staticUrl = basemapUrl(mode === 'dark' ? 'dark' : 'light');

    // Basemap image — fetched as data URL so html2canvas can capture it for PDF export
    const imageEl = svg
      .append('image')
      .attr('width', width)
      .attr('height', height)
      .attr('preserveAspectRatio', 'xMidYMid slice')
      // The PDF is always light; the export swaps this in (AOIRightPanel)
      .attr('data-light-basemap', mode === 'dark' ? basemapUrl('light') : null);

    fetchDataUrl(staticUrl)
      .then((href) => imageEl.attr('href', href))
      .catch(() => {
        // Fallback: external URL works for display but not PDF
        imageEl.attr('href', staticUrl);
      });

    // Hexagon outlines — no fill, just strokes
    geometries.forEach((geom) => {
      const feature = { type: 'Feature', geometry: geom, properties: {} };
      svg
        .append('path')
        .datum(feature)
        .attr('d', pathGen)
        .attr('fill', 'none')
        .attr('stroke', hexColor)
        .attr('stroke-width', 1.5)
        .attr('stroke-opacity', 0.85);
    });

    // AOI polygon — light fill with dashed blue outline
    svg
      .append('path')
      .datum(aoiFeature)
      .attr('d', pathGen)
      .style('fill', 'rgba(var(--action-rgb), 0.08)')
      .style('stroke', 'var(--action)')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '6,3');

    // Outer border
    svg
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('rx', 4)
      .attr('fill', 'none')
      .style('stroke', 'var(--minimap-hex)')
      .attr('stroke-width', 1);
  }, [aoiGeojson, geometries, hexColor, width, height, mode]);

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        display: 'block',
        flexShrink: 0,
        // Scales down to fit its container
        ...(fluid && { width: '100%', maxWidth: width, height: 'auto' }),
        borderRadius: 4,
        overflow: 'hidden',
        backgroundColor: 'var(--minimap-bg)',
      }}
    />
  );
};

AOIMiniMap.propTypes = {
  aoiGeojson: PropTypes.shape({
    features: PropTypes.array,
  }),
  geometries: PropTypes.arrayOf(PropTypes.object),
  hexColor: PropTypes.string,
  width: PropTypes.number,
  height: PropTypes.number,
  fluid: PropTypes.bool,
};

export default AOIMiniMap;
