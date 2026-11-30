import CloseIcon from '@mui/icons-material/esm/Close';
import ExpandLessIcon from '@mui/icons-material/esm/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/esm/ExpandMore';
import LayersIcon from '@mui/icons-material/esm/Layers';
import { Box, IconButton, Paper, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';

import BottomSheet from './BottomSheet';

// Collapsed legend height: title, colour bar and tick labels
const LEGEND_COLLAPSED_HEIGHT = 68;

const GLASS_SX = {
  backgroundColor: 'var(--surface-glass)',
  backdropFilter: 'blur(8px)',
};

const SheetSection = ({ label, children }) => (
  <Box
    component="section"
    sx={{ px: 2, py: 1.5, '& + &': { borderTop: '1px solid var(--line-2)' } }}
  >
    {label && (
      <Typography
        component="h2"
        sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--ink-3)', mb: 0.75 }}
      >
        {label}
      </Typography>
    )}
    {children}
  </Box>
);

SheetSection.propTypes = { label: PropTypes.string, children: PropTypes.node };

/**
 * LeftSidebar's contents on mobile: a top bar (dataset, mode, Layers button), the legend
 * as a strip above the TimeSlider, and everything else in a Layers sheet.
 */
const MobileMapControls = ({
  datasetSelect,
  modeToggle,
  modeHint,
  links,
  legend,
  layers,
  aoiControls,
}) => {
  const [layersOpen, setLayersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const legendRef = useRef(null);

  // Pills over the map sit below the legend strip (--mobile-map-top in index.css)
  useEffect(() => {
    const el = legendRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--mobile-legend-height', `${el.offsetHeight}px`);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--mobile-legend-height');
    };
  }, []);

  return (
    <>
      <Paper
        component="nav"
        aria-label="Map controls"
        elevation={2}
        square
        sx={{
          ...GLASS_SX,
          position: 'fixed',
          top: 'var(--header-height)',
          left: 0,
          right: 0,
          height: 'var(--mobile-top-bar-height)',
          // Below the header (1000), so the header's menu opens over it
          zIndex: 999,
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          px: 1,
          '& .MuiSelect-select': { py: 0.5, fontSize: '0.8rem' },
          '& .MuiToggleButton-root': { py: 0.25, fontSize: '0.7rem' },
        }}
      >
        <Box sx={{ width: 112, flexShrink: 0 }}>{datasetSelect}</Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>{modeToggle}</Box>
        <IconButton
          aria-label="Layers and more"
          size="small"
          onClick={() => setLayersOpen(true)}
          sx={{ flexShrink: 0, color: 'var(--ink-2)' }}
        >
          <LayersIcon fontSize="small" />
        </IconButton>
      </Paper>

      <Paper
        ref={legendRef}
        elevation={3}
        aria-label="Legend"
        sx={{
          ...GLASS_SX,
          position: 'fixed',
          left: 8,
          right: 8,
          // Top of the map, where neither sheet covers it
          top: 'calc(var(--header-height) + var(--mobile-top-bar-height) + 6px)',
          zIndex: 998,
          pl: 1.5,
          pr: 4.5,
          py: 1,
          borderRadius: 2,
        }}
      >
        <Box
          sx={{
            maxHeight: legendOpen ? 'none' : LEGEND_COLLAPSED_HEIGHT,
            overflow: 'hidden',
          }}
        >
          {legend}
        </Box>
        <IconButton
          aria-label={legendOpen ? 'Show less of the legend' : 'Show the whole legend'}
          aria-expanded={legendOpen}
          size="small"
          onClick={() => setLegendOpen((v) => !v)}
          sx={{ position: 'absolute', top: 4, right: 4, color: 'var(--ink-3)' }}
        >
          {legendOpen ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
        </IconButton>
      </Paper>

      <BottomSheet
        open={layersOpen}
        snap="full"
        onSnapChange={(snap) => snap === 'peek' && setLayersOpen(false)}
        onClose={() => setLayersOpen(false)}
        // Above the detail sheet, which is also open while a hexagon is selected
        zIndex={1002}
        bottom="var(--mobile-bottom-inset)"
        fullHeight="var(--mobile-sheet-max-height)"
        label="Layers and more"
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            pb: 0.5,
          }}
        >
          <Typography component="h2" sx={{ fontWeight: 600, fontSize: '1rem' }}>
            Layers
          </Typography>
          <IconButton aria-label="Close" size="small" onClick={() => setLayersOpen(false)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        <SheetSection>
          {modeHint && (
            <Typography variant="body2" sx={{ color: 'var(--ink-2)', mb: 1 }}>
              {modeHint}
            </Typography>
          )}
          {links}
        </SheetSection>
        {layers && <SheetSection label="Show on map">{layers}</SheetSection>}
        <SheetSection label="Area of interest">{aoiControls}</SheetSection>
      </BottomSheet>
    </>
  );
};

MobileMapControls.propTypes = {
  datasetSelect: PropTypes.node.isRequired,
  modeToggle: PropTypes.node.isRequired,
  modeHint: PropTypes.string,
  links: PropTypes.node,
  legend: PropTypes.node.isRequired,
  layers: PropTypes.node,
  aoiControls: PropTypes.node.isRequired,
};

export default MobileMapControls;
