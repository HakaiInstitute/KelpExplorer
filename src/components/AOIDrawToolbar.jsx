import CheckIcon from '@mui/icons-material/Check';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import PolylineIcon from '@mui/icons-material/Polyline';
import { Divider, IconButton, Paper, Tooltip } from '@mui/material';
import PropTypes from 'prop-types';

const AOIDrawToolbar = ({ drawMode, setDrawMode, aoiGeojson, onDelete, onDone }) => {
  const isDrawing = drawMode === 'draw';
  const isEditing = drawMode === 'edit';
  const hasPolygon = !!aoiGeojson;

  if (!hasPolygon && !isDrawing) return null;

  return (
    <Paper
      elevation={4}
      sx={{
        position: 'absolute',
        top: 60,
        right: 16,
        zIndex: 1000,
        borderRadius: 2,
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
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
              color: isDrawing ? '#3b82f6' : '#374151',
              backgroundColor: isDrawing ? 'rgba(59,130,246,0.1)' : 'transparent',
              '&:hover': { backgroundColor: 'rgba(59,130,246,0.08)' },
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
              color: isEditing ? '#3b82f6' : '#374151',
              backgroundColor: isEditing ? 'rgba(59,130,246,0.1)' : 'transparent',
              '&:hover': { backgroundColor: 'rgba(59,130,246,0.08)' },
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
              color: '#ef4444',
              '&:hover': { backgroundColor: 'rgba(239,68,68,0.08)' },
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
