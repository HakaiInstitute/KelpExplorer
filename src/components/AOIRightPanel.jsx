import CloseIcon from '@mui/icons-material/esm/Close';
import DownloadIcon from '@mui/icons-material/esm/Download';
import { Box, CircularProgress, Divider, IconButton, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useCallback, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';

import { DeviceOverride, useDevice } from '../hooks/useDevice';
import { formatYearRange } from '../utils/datasetYears';
import {
  aoiTitle,
  DATASET_SERIES,
  DATASETS,
  DEFAULT_DATA_YEARS,
  LOADED_DATASETS,
} from '../utils/dataSources';
import { fetchDataUrl } from '../utils/fetchDataUrl';
import { addResponsibleUsePage } from '../utils/responsibleUse';
import AOIDataSection from './AOIDataSection';
import BottomSheet from './BottomSheet';
import AOIComparisonChart from './charts/AOIComparisonChart';
import AOIPercentCoverChart from './charts/AOIPercentCoverChart';

// The PDF is laid out at the desktop panel's width on every device
const EXPORT_WIDTH = 600;
// The PDF is the same desktop report whatever the screen
const EXPORT_DEVICE = { isMobile: false, isTouch: false };

// Every series shown until its legend entry is tapped
const allSeriesVisible = () => Object.fromEntries(DATASET_SERIES.map((s) => [s.key, true]));

/** Shown series for one chart, kept here so the PDF copy matches the panel */
const useSeriesVisibility = () => {
  const [visible, setVisible] = useState(allSeriesVisible);
  const toggle = useCallback((key) => setVisible((prev) => ({ ...prev, [key]: !prev[key] })), []);
  return [visible, toggle];
};

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

// Charts draw after mount; mini-map basemaps arrive later still
const reportReady = async (node, timeout = 10000) => {
  const start = performance.now();
  await nextFrame();
  await nextFrame();
  while (
    [...node.querySelectorAll('image')].some((image) => !image.getAttribute('href')) &&
    performance.now() - start < timeout
  ) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

const ZoomHint = () => {
  const { isTouch } = useDevice();
  return (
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
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ flexShrink: 0 }}>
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
      {isTouch ? 'pinch to zoom · charts linked' : 'scroll to zoom · drag to pan · charts linked'}
    </Typography>
  );
};

/** The report body: shown in the panel and drawn again off-screen for the PDF. */
const AOIReport = ({
  aoiAnalysis,
  aoiLoading,
  aoiGeojson,
  selectedYear,
  dataYears,
  zoom,
  onZoomChange,
  comparisonSeries,
  coverSeries,
  stacked = false,
}) => {
  const titleRowSx = {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    mb: 0.5,
    ...(stacked && { flexWrap: 'wrap', columnGap: 1 }),
  };

  if (aoiLoading) {
    return (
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
    );
  }

  if (!aoiAnalysis) {
    return (
      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary',
          textAlign: 'center',
          py: 3,
        }}
      >
        {stacked ? 'Upload a polygon' : 'Upload or draw a polygon'} to analyze kelp data in the
        area.
      </Typography>
    );
  }

  return (
    <>
      <Box sx={{ py: 0.5 }}>
        <Box sx={titleRowSx}>
          <Typography
            variant="subtitle2"
            sx={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--ink-2)' }}
          >
            All Sources Comparison
          </Typography>
          <ZoomHint />
        </Box>
        <AOIComparisonChart
          aoiAnalysis={aoiAnalysis}
          dataYears={dataYears}
          visible={comparisonSeries[0]}
          onToggleSource={comparisonSeries[1]}
          zoomTransform={zoom}
          onZoomChange={onZoomChange}
        />
      </Box>

      <Divider sx={{ my: 1.5 }} />

      <Box sx={{ py: 0.5 }}>
        <Box sx={titleRowSx}>
          <Typography
            variant="subtitle2"
            sx={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--ink-2)' }}
          >
            Normalized % Cover
          </Typography>
          <ZoomHint />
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
          visible={coverSeries[0]}
          onToggleSource={coverSeries[1]}
          zoomTransform={zoom}
          onZoomChange={onZoomChange}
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
            stacked={stacked}
          />
        </Box>
      ))}
    </>
  );
};

AOIReport.propTypes = {
  aoiAnalysis: PropTypes.objectOf(PropTypes.object),
  aoiLoading: PropTypes.bool,
  aoiGeojson: PropTypes.object,
  selectedYear: PropTypes.number,
  dataYears: PropTypes.object.isRequired,
  zoom: PropTypes.object,
  onZoomChange: PropTypes.func,
  /** [visible, toggle] from useSeriesVisibility, one per chart */
  comparisonSeries: PropTypes.array.isRequired,
  coverSeries: PropTypes.array.isRequired,
  stacked: PropTypes.bool,
};

const AOIRightPanel = ({
  isOpen,
  onClose,
  aoiAnalysis,
  aoiLoading,
  aoiGeojson,
  selectedYear,
  dataYears = DEFAULT_DATA_YEARS,
}) => {
  const { isMobile } = useDevice();
  const [downloading, setDownloading] = useState(false);
  // Shared zoom transform synced between the two comparison charts
  const [syncedZoom, setSyncedZoom] = useState(null);
  const comparisonSeries = useSeriesVisibility();
  const coverSeries = useSeriesVisibility();
  const exportRef = useRef(null);

  const handleDownloadPdf = useCallback(async () => {
    if (downloading) return;
    // Mounts the off-screen copy below before we read it
    flushSync(() => setDownloading(true));
    const copy = exportRef.current;

    try {
      // Loaded on demand — together these are ~1.1 MB and only the PDF export needs them,
      // so keeping them out of the entry chunk saves that weight on every initial page load.
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
        reportReady(copy),
      ]);
      // Mini-maps drawn in dark mode carry their light basemap's URL
      await Promise.all(
        [...copy.querySelectorAll('image[data-light-basemap]')].map(async (image) =>
          image.setAttribute('href', await fetchDataUrl(image.dataset.lightBasemap))
        )
      );

      const canvas = await html2canvas(copy, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        windowWidth: Math.max(window.innerWidth, EXPORT_WIDTH),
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
      setDownloading(false);
    }
  }, [downloading]);

  const reportProps = {
    aoiAnalysis,
    aoiLoading,
    aoiGeojson,
    selectedYear,
    dataYears,
    comparisonSeries,
    coverSeries,
  };

  const header = (
    <Box
      sx={{
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid var(--line)',
        flexShrink: 0,
        ...(isMobile && {
          position: 'sticky',
          top: 0,
          zIndex: 1,
          background: 'var(--surface)',
          pt: 0,
        }),
      }}
    >
      <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--ink-1)' }}>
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
            {downloading ? <CircularProgress size={14} /> : <DownloadIcon sx={{ fontSize: 14 }} />}
            <Typography
              variant="caption"
              sx={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--ink-2)' }}
            >
              {downloading ? 'Generating...' : 'Download PDF'}
            </Typography>
          </Box>
        )}
        <IconButton size="small" onClick={onClose} aria-label="Close">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
    </Box>
  );

  // Light, desktop-width copy for html2canvas, kept behind the page. html2canvas
  // copies computed styles, so the light theme carries into the PDF
  const exportCopy =
    downloading &&
    aoiAnalysis &&
    createPortal(
      <Box
        ref={exportRef}
        data-theme="light"
        aria-hidden
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex: -1,
          width: EXPORT_WIDTH,
          boxSizing: 'border-box',
          padding: 1.5,
          pointerEvents: 'none',
          background: 'var(--surface)',
          // Outside MUI's Paper, which bakes its text colour from the palette;
          // chart axes inherit it via currentColor
          color: 'var(--ink-1)',
        }}
      >
        <DeviceOverride value={EXPORT_DEVICE}>
          <AOIReport {...reportProps} zoom={syncedZoom} />
        </DeviceOverride>
      </Box>,
      document.body
    );

  if (isMobile) {
    return (
      <>
        <BottomSheet
          open={!!isOpen}
          snap="full"
          onSnapChange={(snap) => snap === 'peek' && onClose()}
          onClose={onClose}
          fill
          fullHeight="calc(var(--viewport-height) - var(--header-height))"
          label="Area of Interest"
        >
          {header}
          <Box sx={{ padding: 1.5 }}>
            <AOIReport {...reportProps} zoom={syncedZoom} onZoomChange={setSyncedZoom} stacked />
          </Box>
        </BottomSheet>
        {exportCopy}
      </>
    );
  }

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
        {header}

        {/* Scrollable content */}
        <Box sx={{ flex: 1, overflowY: 'auto', padding: 1.5 }}>
          <AOIReport {...reportProps} zoom={syncedZoom} onZoomChange={setSyncedZoom} />
        </Box>
      </Paper>
      {exportCopy}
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
