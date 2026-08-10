import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import { Box, CircularProgress, Divider, IconButton, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useCallback, useRef, useState } from 'react';

import { formatYearRange } from '../utils/datasetYears';
import { DEFAULT_DATA_YEARS } from '../utils/dataSources';
import { addResponsibleUsePage } from '../utils/responsibleUse';
import AOIDataSection from './AOIDataSection';
import AOIComparisonChart from './charts/AOIComparisonChart';
import AOIPercentCoverChart from './charts/AOIPercentCoverChart';

const AOIRightPanel = ({
  isOpen,
  onClose,
  aoiAnalysis,
  aoiLoading,
  aoiGeojson,
  selectedYear,
  dataYears = DEFAULT_DATA_YEARS,
}) => {
  const [aoiLandsatTrendInfo, setAoiLandsatTrendInfo] = useState(null);
  const [aoiPlanetTrendInfo, setAoiPlanetTrendInfo] = useState(null);
  const [aoiDroneTrendInfo, setAoiDroneTrendInfo] = useState(null);
  const [aoiAcoTrendInfo, setAoiAcoTrendInfo] = useState(null);
  const [downloading, setDownloading] = useState(false);
  // Shared zoom transform synced between the two comparison charts
  const [syncedZoom, setSyncedZoom] = useState(null);
  const contentRef = useRef(null);

  const handleDownloadPdf = useCallback(async () => {
    if (!contentRef.current || downloading) return;
    setDownloading(true);

    const el = contentRef.current;
    const prevOverflow = el.style.overflow;
    const prevHeight = el.style.height;
    const prevMaxHeight = el.style.maxHeight;

    try {
      // Loaded on demand — together these are ~1.1 MB and only the PDF export needs them,
      // so keeping them out of the entry chunk saves that weight on every initial page load.
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      // Expand to full content height so html2canvas captures everything
      el.style.overflow = 'visible';
      el.style.height = 'auto';
      el.style.maxHeight = 'none';

      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/png');
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;

      // A4 width in points, scale image to fit
      const pdfWidth = 210;
      const pdfHeight = (imgHeight * pdfWidth) / imgWidth;

      const pdf = new jsPDF({
        orientation: pdfHeight > 297 ? 'portrait' : 'portrait',
        unit: 'mm',
        format: [pdfWidth, Math.max(pdfHeight + 10, 297)],
      });

      pdf.addImage(imgData, 'PNG', 0, 5, pdfWidth, pdfHeight);
      addResponsibleUsePage(pdf);
      pdf.save('kelpexplorer-aoi-report.pdf');
    } finally {
      // Restore scroll
      el.style.overflow = prevOverflow;
      el.style.height = prevHeight;
      el.style.maxHeight = prevMaxHeight;
      setDownloading(false);
    }
  }, [downloading]);

  return (
    <Box
      sx={{
        position: 'fixed',
        top: 50,
        right: isOpen ? 0 : -620,
        width: 600,
        height: 'calc(100vh - 50px)',
        zIndex: 1001,
        transition: 'right 0.3s ease-in-out',
        pointerEvents: isOpen ? 'auto' : 'none',
      }}
    >
      <Paper
        elevation={8}
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 0,
          borderTopLeftRadius: 8,
          borderBottomLeftRadius: 8,
          overflow: 'hidden',
          background: 'linear-gradient(to bottom, #ffffff, #fafafa)',
        }}
      >
        {/* Header */}
        <Box
          sx={{
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(0, 0, 0, 0.08)',
            flexShrink: 0,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '0.95rem', color: '#1f2937' }}>
            Area of Interest
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {aoiAnalysis && (
              <Box
                onClick={!downloading ? handleDownloadPdf : undefined}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                  cursor: downloading ? 'default' : 'pointer',
                  opacity: downloading ? 0.5 : 0.7,
                  transition: 'opacity 0.15s',
                  '&:hover': { opacity: downloading ? 0.5 : 1 },
                  px: 1,
                  py: 0.5,
                  borderRadius: 1,
                  border: '1px solid rgba(0,0,0,0.12)',
                }}
              >
                {downloading ? (
                  <CircularProgress size={14} />
                ) : (
                  <DownloadIcon sx={{ fontSize: 14 }} />
                )}
                <Typography
                  variant="caption"
                  sx={{ fontSize: '0.7rem', fontWeight: 500, color: '#374151' }}
                >
                  {downloading ? 'Generating...' : 'Download PDF'}
                </Typography>
              </Box>
            )}
            <IconButton size="small" onClick={onClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>

        {/* Scrollable content */}
        <Box ref={contentRef} sx={{ flex: 1, overflowY: 'auto', padding: 1.5 }}>
          {aoiLoading ? (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                py: 4,
              }}
            >
              <CircularProgress size={32} />
              <Typography variant="body2" sx={{ ml: 2, color: 'text.secondary' }}>
                Analyzing hexagons...
              </Typography>
            </Box>
          ) : aoiAnalysis ? (
            <>
              <Box sx={{ py: 0.5 }}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="subtitle2"
                    sx={{ fontWeight: 600, fontSize: '0.8rem', color: '#374151' }}
                  >
                    All Sources Comparison
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '0.62rem',
                      color: '#9ca3af',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.4,
                    }}
                  >
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 10 10"
                      fill="none"
                      style={{ flexShrink: 0 }}
                    >
                      <circle cx="4" cy="4" r="2.8" stroke="#9ca3af" strokeWidth="1.1" />
                      <line
                        x1="6.2"
                        y1="6.2"
                        x2="9"
                        y2="9"
                        stroke="#9ca3af"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="4"
                        y1="2.5"
                        x2="4"
                        y2="5.5"
                        stroke="#9ca3af"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="2.5"
                        y1="4"
                        x2="5.5"
                        y2="4"
                        stroke="#9ca3af"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                    </svg>
                    scroll to zoom · drag to pan · charts linked
                  </Typography>
                </Box>
                <AOIComparisonChart
                  aoiAnalysis={aoiAnalysis}
                  dataYears={dataYears}
                  zoomTransform={syncedZoom}
                  onZoomChange={setSyncedZoom}
                />
              </Box>

              <Divider sx={{ my: 1.5 }} />

              <Box sx={{ py: 0.5 }}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="subtitle2"
                    sx={{ fontWeight: 600, fontSize: '0.8rem', color: '#374151' }}
                  >
                    Normalized % Cover
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '0.62rem',
                      color: '#9ca3af',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.4,
                    }}
                  >
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 10 10"
                      fill="none"
                      style={{ flexShrink: 0 }}
                    >
                      <circle cx="4" cy="4" r="2.8" stroke="#9ca3af" strokeWidth="1.1" />
                      <line
                        x1="6.2"
                        y1="6.2"
                        x2="9"
                        y2="9"
                        stroke="#9ca3af"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="4"
                        y1="2.5"
                        x2="4"
                        y2="5.5"
                        stroke="#9ca3af"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="2.5"
                        y1="4"
                        x2="5.5"
                        y2="4"
                        stroke="#9ca3af"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                    </svg>
                    scroll to zoom · drag to pan · charts linked
                  </Typography>
                </Box>
                <Typography
                  variant="caption"
                  sx={{
                    color: '#6b7280',
                    fontSize: '0.65rem',
                    display: 'block',
                    mb: 0.5,
                  }}
                >
                  Kelp area as % of surveyed hex footprint — comparable across sensors
                </Typography>
                <AOIPercentCoverChart
                  aoiAnalysis={aoiAnalysis}
                  dataYears={dataYears}
                  zoomTransform={syncedZoom}
                  onZoomChange={setSyncedZoom}
                />
              </Box>

              {/* Section break */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2.5, mb: 2 }}>
                <Box sx={{ flex: 1, height: '1px', backgroundColor: 'rgba(0,0,0,0.1)' }} />
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: '0.6rem',
                    fontWeight: 700,
                    color: '#9ca3af',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Individual Sources
                </Typography>
                <Box sx={{ flex: 1, height: '1px', backgroundColor: 'rgba(0,0,0,0.1)' }} />
              </Box>

              {[
                {
                  title: 'Landsat Satellite',
                  data: aoiAnalysis.landsat,
                  dataType: 'landsat',
                  onTrendInfoChange: setAoiLandsatTrendInfo,
                  trendInfo: aoiLandsatTrendInfo,
                  color: '#7c3aed',
                },
                {
                  title: 'Planet Satellite',
                  data: aoiAnalysis.planet,
                  dataType: 'planet',
                  onTrendInfoChange: setAoiPlanetTrendInfo,
                  trendInfo: aoiPlanetTrendInfo,
                  color: '#0891b2',
                },
                {
                  title: 'Drone Survey',
                  data: aoiAnalysis.drone,
                  dataType: 'drone',
                  onTrendInfoChange: setAoiDroneTrendInfo,
                  trendInfo: aoiDroneTrendInfo,
                  color: '#059669',
                },
                {
                  title: 'Aircraft Survey',
                  data: aoiAnalysis.aco,
                  dataType: 'aco',
                  onTrendInfoChange: setAoiAcoTrendInfo,
                  trendInfo: aoiAcoTrendInfo,
                  color: '#d97706',
                },
              ].map(({ title, data, dataType, onTrendInfoChange, trendInfo, color }) => (
                <Box
                  key={dataType}
                  sx={{
                    borderLeft: `3px solid ${color}`,
                    backgroundColor: `${color}0a`,
                    borderRadius: '0 6px 6px 0',
                    px: 1.5,
                    pt: 1,
                    pb: 0.5,
                    mb: 1.5,
                  }}
                >
                  <AOIDataSection
                    title={title}
                    yearRange={formatYearRange(dataYears[dataType])}
                    data={data}
                    dataType={dataType}
                    selectedYear={selectedYear}
                    onTrendInfoChange={onTrendInfoChange}
                    trendInfo={trendInfo}
                    aoiGeojson={aoiGeojson}
                    coverage={dataYears[dataType]}
                  />
                </Box>
              ))}
            </>
          ) : (
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                textAlign: 'center',
                py: 3,
              }}
            >
              Upload or draw a polygon to analyze kelp data in the area.
            </Typography>
          )}
        </Box>
      </Paper>
    </Box>
  );
};

AOIRightPanel.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  aoiAnalysis: PropTypes.shape({
    landsat: PropTypes.object,
    sentinel: PropTypes.object,
    planet: PropTypes.object,
    drone: PropTypes.object,
    aco: PropTypes.object,
  }),
  aoiLoading: PropTypes.bool,
  aoiGeojson: PropTypes.object,
  selectedYear: PropTypes.number,
  dataYears: PropTypes.object,
};

export default AOIRightPanel;
