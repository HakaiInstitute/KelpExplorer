import CheckIcon from '@mui/icons-material/esm/Check';
import DeleteIcon from '@mui/icons-material/esm/Delete';
import EditIcon from '@mui/icons-material/esm/Edit';
import PolylineIcon from '@mui/icons-material/esm/Polyline';
import { Divider, IconButton, Paper, Tooltip } from '@mui/material';
import PropTypes from 'prop-types';

import { useDevice } from '../hooks/useDevice';

const AOIDrawToolbar = ({ drawMode, setDrawMode, aoiGeojson, onDelete, onDone }) => {
  const isDrawing = drawMode === 'draw';
  const isEditing = drawMode === 'edit';
  const hasPolygon = !!aoiGeojson;
  const { isMobile } = useDevice();

  // Phones can upload an AOI but not draw one
  if (isMobile || (!hasPolygon && !isDrawing)) return null;

  return (
    <Paper
      elevation={4}
      sx={{
        position: 'absolute',
        top: 60,
        right: 16,
        zIndex: 1000,
        borderRadius: 2,
        backgroundColor: 'var(--surface-glass)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 0.5,
        p: 0.5,
      }}
    >
      {/* Draw button */}
      {(!hasPolygon || isDrawing) && (
        <Tooltip title="Draw polygon" placement="left">
          <IconButton
            size="small"
            onClick={() => setDrawMode(isDrawing ? null : 'draw')}
            sx={{
              color: isDrawing ? 'var(--action)' : 'var(--ink-2)',
              backgroundColor: isDrawing ? 'rgba(var(--action-rgb), 0.1)' : 'transparent',
              '&:hover': { backgroundColor: 'rgba(var(--action-rgb), 0.08)' },
            }}
          >
            <PolylineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}

      {/* Edit button */}
      {hasPolygon && !isDrawing && (
        <Tooltip title="Edit vertices" placement="left">
          <IconButton
            size="small"
            onClick={() => setDrawMode(isEditing ? null : 'edit')}
            sx={{
              color: isEditing ? 'var(--action)' : 'var(--ink-2)',
              backgroundColor: isEditing ? 'rgba(var(--action-rgb), 0.1)' : 'transparent',
              '&:hover': { backgroundColor: 'rgba(var(--action-rgb), 0.08)' },
            }}
          >
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}

      {/* Delete button */}
      {hasPolygon && (
        <Tooltip title="Delete polygon" placement="left">
          <IconButton
            size="small"
            onClick={onDelete}
            sx={{
              color: 'var(--danger)',
              '&:hover': { backgroundColor: 'rgba(var(--danger-rgb), 0.08)' },
            }}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}

      {/* Done button */}
      {(isDrawing || isEditing) && (
        <>
          <Divider />
          <Tooltip title="Done" placement="left">
            <IconButton
              size="small"
              onClick={onDone}
              sx={{
                color: '#10b981',
                '&:hover': { backgroundColor: 'rgba(16,185,129,0.08)' },
              }}
            >
              <CheckIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      )}
    </Paper>
  );
};

AOIDrawToolbar.propTypes = {
  drawMode: PropTypes.oneOf(['draw', 'edit']),
  setDrawMode: PropTypes.func.isRequired,
  aoiGeojson: PropTypes.object,
  onDelete: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default AOIDrawToolbar;
