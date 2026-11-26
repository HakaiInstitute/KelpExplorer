import CloseIcon from '@mui/icons-material/esm/Close';
import DownloadIcon from '@mui/icons-material/esm/Download';
import { Box, CircularProgress, Divider, IconButton, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useCallback, useRef, useState } from 'react';

import { formatYearRange } from '../utils/datasetYears';
import { aoiTitle, DATASETS, DEFAULT_DATA_YEARS, LOADED_DATASETS } from '../utils/dataSources';
import { fetchDataUrl } from '../utils/fetchDataUrl';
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
  const [downloading, setDownloading] = useState(false);
  // Shared zoom transform synced between the two comparison charts
  const [syncedZoom, setSyncedZoom] = useState(null);
  const contentRef = useRef(null);

  const handleDownloadPdf = useCallback(async () => {
    if (!contentRef.current || downloading) return;
    setDownloading(true);

    // The PDF is always light, for printing. html2canvas copies computed styles
    // as it clones, so it draws a light copy of the panel, kept behind the page
    const copy = contentRef.current.cloneNode(true);
    copy.dataset.theme = 'light';
    Object.assign(copy.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      zIndex: '-1',
      width: `${contentRef.current.clientWidth}px`,
      height: 'auto',
      maxHeight: 'none',
      overflow: 'visible',
      background: 'var(--surface)',
      // Outside MUI's Paper, which bakes its text colour from the palette;
      // chart axes inherit it via currentColor
      color: 'var(--ink-1)',
    });
    document.body.appendChild(copy);

    try {
      // Loaded on demand — together these are ~1.1 MB and only the PDF export needs them,
      // so keeping them out of the entry chunk saves that weight on every initial page load.
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
        // Mini-maps drawn in dark mode carry their light basemap's URL
        ...[...copy.querySelectorAll('image[data-light-basemap]')].map(async (image) =>
          image.setAttribute('href', await fetchDataUrl(image.dataset.lightBasemap))
        ),
      ]);

      const canvas = await html2canvas(copy, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });

      // JPEG keeps a chart-heavy report a few MB instead of ~18 MB as PNG
      const imgData = canvas.toDataURL('image/jpeg', 0.9);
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

      pdf.addImage(imgData, 'JPEG', 0, 5, pdfWidth, pdfHeight);
      addResponsibleUsePage(pdf);
      pdf.save('kelpexplorer-aoi-report.pdf');
    } finally {
      copy.remove();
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
        height: 'calc(var(--viewport-height) - 50px)',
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
          background: 'linear-gradient(to bottom, var(--surface), var(--surface-end))',
        }}
      >
        {/* Header */}
        <Box
          sx={{
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--line)',
            flexShrink: 0,
          }}
        >
          <Typography
            variant="h6"
            sx={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--ink-1)' }}
          >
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
                  border: '1px solid var(--line-2)',
                }}
              >
                {downloading ? (
                  <CircularProgress size={14} />
                ) : (
                  <DownloadIcon sx={{ fontSize: 14 }} />
                )}
                <Typography
                  variant="caption"
                  sx={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--ink-2)' }}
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
                    sx={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--ink-2)' }}
                  >
                    All Sources Comparison
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '0.62rem',
                      color: 'var(--ink-4)',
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
                      <circle cx="4" cy="4" r="2.8" stroke="var(--ink-4)" strokeWidth="1.1" />
                      <line
                        x1="6.2"
                        y1="6.2"
                        x2="9"
                        y2="9"
                        stroke="var(--ink-4)"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="4"
                        y1="2.5"
                        x2="4"
                        y2="5.5"
                        stroke="var(--ink-4)"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="2.5"
                        y1="4"
                        x2="5.5"
                        y2="4"
                        stroke="var(--ink-4)"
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
                    sx={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--ink-2)' }}
                  >
                    Normalized % Cover
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '0.62rem',
                      color: 'var(--ink-4)',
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
                      <circle cx="4" cy="4" r="2.8" stroke="var(--ink-4)" strokeWidth="1.1" />
                      <line
                        x1="6.2"
                        y1="6.2"
                        x2="9"
                        y2="9"
                        stroke="var(--ink-4)"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="4"
                        y1="2.5"
                        x2="4"
                        y2="5.5"
                        stroke="var(--ink-4)"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="2.5"
                        y1="4"
                        x2="5.5"
                        y2="4"
                        stroke="var(--ink-4)"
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
                    color: 'var(--ink-3)',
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
                <Box sx={{ flex: 1, height: '1px', backgroundColor: 'var(--line)' }} />
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: '0.6rem',
                    fontWeight: 700,
                    color: 'var(--ink-4)',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Individual Sources
                </Typography>
                <Box sx={{ flex: 1, height: '1px', backgroundColor: 'var(--line)' }} />
              </Box>

              {LOADED_DATASETS.map((dataType) => (
                <Box
                  key={dataType}
                  sx={{
                    borderLeft: `3px solid ${DATASETS[dataType].color}`,
                    backgroundColor: `${DATASETS[dataType].color}0a`,
                    borderRadius: '0 6px 6px 0',
                    px: 1.5,
                    pt: 1,
                    pb: 0.5,
                    mb: 1.5,
                  }}
                >
                  <AOIDataSection
                    title={aoiTitle(dataType)}
                    yearRange={formatYearRange(dataYears[dataType])}
                    data={aoiAnalysis[dataType]}
                    dataType={dataType}
                    selectedYear={selectedYear}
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
  aoiAnalysis: PropTypes.objectOf(PropTypes.object),
  aoiLoading: PropTypes.bool,
  aoiGeojson: PropTypes.object,
  selectedYear: PropTypes.number,
  dataYears: PropTypes.object,
};

export default AOIRightPanel;
