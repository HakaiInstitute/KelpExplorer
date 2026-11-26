import { Box, Paper } from '@mui/material';
import PropTypes from 'prop-types';
import { useRef, useState } from 'react';

// Drag distance (px) that commits a snap change; less than TAP_SLOP counts as a tap
const DRAG_THRESHOLD = 40;
const TAP_SLOP = 5;

/**
 * Non-modal sheet pinned to the bottom of the screen with two heights: `peek`
 * and `full` (the content's height, at most `fullHeight`). Drag or tap the handle to switch; dragging down from peek closes.
 * `fill` makes `full` always `fullHeight`.
 */
const BottomSheet = ({
  open,
  snap,
  onSnapChange,
  onClose,
  peekHeight = 148,
  fullHeight = 'calc(var(--viewport-height) * 0.85)',
  bottom = 0,
  zIndex = 1001,
  fill = false,
  label,
  children,
}) => {
  const paperRef = useRef(null);
  const dragRef = useRef(null);
  const [dragHeight, setDragHeight] = useState(null);

  const onPointerDown = (e) => {
    dragRef.current = { y: e.clientY, height: paperRef.current.offsetHeight };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    const dy = e.clientY - dragRef.current.y;
    if (Math.abs(dy) > TAP_SLOP) setDragHeight(Math.max(0, dragRef.current.height - dy));
  };

  const onPointerUp = (e) => {
    if (!dragRef.current) return;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current = null;
    setDragHeight(null);
    if (Math.abs(dy) <= TAP_SLOP) onSnapChange(snap === 'full' ? 'peek' : 'full');
    else if (dy < -DRAG_THRESHOLD) onSnapChange('full');
    else if (dy > DRAG_THRESHOLD) {
      if (snap === 'full') onSnapChange('peek');
      else onClose();
    }
  };

  const onPointerCancel = () => {
    dragRef.current = null;
    setDragHeight(null);
  };

  // Full fits the content, up to fullHeight
  const height = dragHeight ?? (snap === 'full' ? (fill ? fullHeight : 'auto') : peekHeight);

  return (
    <Paper
      ref={paperRef}
      elevation={8}
      role="dialog"
      aria-label={label}
      aria-hidden={!open}
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom,
        zIndex,
        height,
        maxHeight: fullHeight,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '12px 12px 0 0',
        // Shadow upward only; elevation's falls onto the TimeSlider below
        boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.3)',
        overflow: 'hidden',
        background: 'linear-gradient(to bottom, var(--surface), var(--surface-end))',
        transform: open ? 'none' : 'translateY(110%)',
        // Hidden once it has slid away, so it can't show over what sits below it
        visibility: open ? 'visible' : 'hidden',
        transition:
          dragHeight === null
            ? `height 0.25s ease, transform 0.3s ease, visibility 0s linear ${open ? '0s' : '0.3s'}`
            : 'none',
        pointerEvents: open ? 'auto' : 'none',
      }}
    >
      <Box
        role="button"
        aria-label={snap === 'full' ? 'Collapse panel' : 'Expand panel'}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSnapChange(snap === 'full' ? 'peek' : 'full');
          }
        }}
        sx={{
          flexShrink: 0,
          display: 'flex',
          justifyContent: 'center',
          py: 1,
          cursor: 'grab',
          touchAction: 'none',
        }}
      >
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'var(--ink-4)' }} />
      </Box>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: snap === 'full' && dragHeight === null ? 'auto' : 'hidden',
          overscrollBehavior: 'contain',
          // At the screen's edge, clear the home indicator
          pb: bottom === 0 ? 'env(safe-area-inset-bottom)' : 0,
        }}
      >
        {children}
      </Box>
    </Paper>
  );
};

BottomSheet.propTypes = {
  open: PropTypes.bool.isRequired,
  snap: PropTypes.oneOf(['peek', 'full']).isRequired,
  onSnapChange: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  peekHeight: PropTypes.number,
  fullHeight: PropTypes.string,
  bottom: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  zIndex: PropTypes.number,
  fill: PropTypes.bool,
  label: PropTypes.string.isRequired,
  children: PropTypes.node,
};

export default BottomSheet;
