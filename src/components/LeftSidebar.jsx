import CloseIcon from '@mui/icons-material/esm/Close';
import DownloadIcon from '@mui/icons-material/esm/Download';
import FileUploadOutlinedIcon from '@mui/icons-material/esm/FileUploadOutlined';
import PolylineIcon from '@mui/icons-material/esm/Polyline';
import {
  Box,
  Button,
  IconButton,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import PropTypes from 'prop-types';
import { useRef, useState } from 'react';

import { useDevice } from '../hooks/useDevice';
import { dataSectionPath, DATASETS } from '../utils/dataSources';
import { hasFootprint } from '../utils/extentTilesets';
import { DEFAULT_MAP_MODE, MAP_MODE_IDS, MAP_MODES, supportsMapMode } from '../utils/mapModes';
import DataTypeToggle from './DataTypeToggle';
import Legend, { MapLayers } from './Legend';
import { METHODS, MethodsLink } from './MethodsInfo';
import MobileMapControls from './MobileMapControls';
import SidebarLink from './SidebarLink';

const AOI_BUTTON_SX = {
  fontSize: '0.75rem',
  textTransform: 'none',
  borderColor: 'var(--line-control)',
  color: 'var(--ink-2)',
  py: 0.5,
  '& .MuiButton-startIcon > *:nth-of-type(1)': { fontSize: '1rem' },
  '&:hover': {
    borderColor: 'var(--action)',
    backgroundColor: 'rgba(var(--action-rgb), 0.04)',
  },
};

/** One block of the panel; blocks after the first are split by a hairline */
const Section = ({ label, children }) => (
  <Box
    component="section"
    sx={{ px: 1.75, py: 1.5, '& + &': { borderTop: '1px solid var(--line-2)' } }}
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

Section.propTypes = { label: PropTypes.string, children: PropTypes.node };

const LeftSidebar = ({
  selectedYear,
  maxKelp,
  selectedDataSource,
  onDataSourceChange,
  extentVisible,
  onExtentVisibilityChange,
  aoiGeojson,
  setAoiGeojson,
  onStartDraw,
  yearCoverage,
  mapMode = DEFAULT_MAP_MODE,
  onMapModeChange,
  trendMax,
  trendRange,
  referencePeriod,
  hasSearched = false,
  searchedVisible = false,
  onSearchedVisibilityChange,
}) => {
  const { isMobile } = useDevice();
  const modeAvailable = (mode) => supportsMapMode(mode, selectedDataSource, yearCoverage);

  const [aoiError, setAoiError] = useState(null);
  const [aoiFileName, setAoiFileName] = useState(null);
  const fileInputRef = useRef(null);

  const handleAoiUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setAoiError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const geojson = JSON.parse(e.target.result);

        // Validate: must be a FeatureCollection or Feature with Polygon/MultiPolygon
        let featureCollection;
        if (geojson.type === 'FeatureCollection' && geojson.features?.length > 0) {
          if (geojson.features.length > 1) {
            setAoiError('File must contain a single feature only');
            return;
          }
          featureCollection = geojson;
        } else if (geojson.type === 'Feature' && geojson.geometry) {
          featureCollection = { type: 'FeatureCollection', features: [geojson] };
        } else {
          setAoiError('File must contain a GeoJSON Polygon or FeatureCollection');
          return;
        }

        const geomType = featureCollection.features[0]?.geometry?.type;
        if (geomType !== 'Polygon' && geomType !== 'MultiPolygon') {
          setAoiError('Geometry must be a Polygon or MultiPolygon');
          return;
        }

        setAoiFileName(file.name);
        setAoiGeojson(featureCollection);
      } catch {
        setAoiError('Invalid JSON file');
      }
    };
    reader.readAsText(file);
    // Reset input so the same file can be re-uploaded
    event.target.value = '';
  };

  const handleAoiClear = () => {
    setAoiGeojson(null);
    setAoiFileName(null);
    setAoiError(null);
  };

  const handleDownloadAoi = () => {
    const dataStr = JSON.stringify(aoiGeojson, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aoi-polygon.geojson';
    link.click();
    URL.revokeObjectURL(url);
  };

  const modeToggle = (
    <ToggleButtonGroup
      value={mapMode}
      exclusive
      fullWidth
      size="small"
      aria-label="Map mode"
      sx={{
        '& .MuiToggleButton-root': {
          flex: '1 1 0',
          py: 0.375,
          px: 0.5,
          whiteSpace: 'nowrap',
          fontSize: '0.75rem',
          textTransform: 'none',
        },
      }}
    >
      {MAP_MODE_IDS.map((mode, i) => (
        <Tooltip
          key={mode}
          title={MAP_MODES[mode].tooltip[modeAvailable(mode) ? 'available' : 'unavailable']}
          placement="top"
        >
          {/* Span keeps the tooltip working on a disabled button */}
          <Box component="span" sx={{ flex: '1 1 0', display: 'flex' }}>
            <ToggleButton
              value={mode}
              disabled={!modeAvailable(mode)}
              selected={mapMode === mode}
              onChange={() => onMapModeChange?.(mode)}
              sx={{
                // Only the end buttons keep the group's rounded outer edges
                ...(i > 0 && { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }),
                ...(i < MAP_MODE_IDS.length - 1 && {
                  borderTopRightRadius: 0,
                  borderBottomRightRadius: 0,
                }),
              }}
            >
              {MAP_MODES[mode].label}
            </ToggleButton>
          </Box>
        </Tooltip>
      ))}
    </ToggleButtonGroup>
  );
  const links = (
    <Box sx={{ mt: 1 }}>
      <SidebarLink to={dataSectionPath(selectedDataSource)}>
        About {DATASETS[selectedDataSource].name} data
      </SidebarLink>
      {METHODS[mapMode] && <MethodsLink method={mapMode} />}
    </Box>
  );
  const legend = (
    <Legend
      compact={isMobile}
      mapMode={mapMode}
      trendMax={trendMax}
      trendRange={trendRange}
      referencePeriod={referencePeriod}
      maxKelp={maxKelp}
      selectedDataSource={selectedDataSource}
      selectedYear={selectedYear}
    />
  );
  const hasLayers = hasFootprint(selectedDataSource) || hasSearched;
  const layers = (
    <MapLayers
      selectedDataSource={selectedDataSource}
      extentVisible={extentVisible}
      onExtentVisibilityChange={onExtentVisibilityChange}
      yearCoverage={yearCoverage}
      hasSearched={hasSearched}
      searchedVisible={searchedVisible}
      onSearchedVisibilityChange={onSearchedVisibilityChange}
    />
  );
  const aoiControls = (
    <>
      <input
        type="file"
        accept=".geojson,.json"
        ref={fileInputRef}
        onChange={handleAoiUpload}
        style={{ display: 'none' }}
      />
      {aoiFileName || aoiGeojson ? (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 0.5,
            backgroundColor: 'rgba(var(--action-rgb), 0.08)',
            borderRadius: 1,
            pl: 1,
            pr: 0.5,
            py: 0.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.75rem',
              color: 'var(--action)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {aoiFileName || 'Drawn polygon'}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            {!aoiFileName && (
              <Tooltip title="Download GeoJSON" placement="top">
                <IconButton size="small" onClick={handleDownloadAoi} sx={{ p: 0.25 }}>
                  <DownloadIcon sx={{ fontSize: '0.9rem', color: 'var(--ink-3)' }} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Remove area" placement="top">
              <IconButton size="small" onClick={handleAoiClear} sx={{ p: 0.25 }}>
                <CloseIcon sx={{ fontSize: '0.9rem', color: 'var(--ink-3)' }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      ) : (
        <Stack spacing={0.75}>
          {!isMobile && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<PolylineIcon />}
              onClick={onStartDraw}
              sx={AOI_BUTTON_SX}
            >
              Draw on map
            </Button>
          )}
          <Button
            variant="outlined"
            size="small"
            startIcon={<FileUploadOutlinedIcon />}
            onClick={() => fileInputRef.current?.click()}
            sx={AOI_BUTTON_SX}
          >
            Upload file
          </Button>
        </Stack>
      )}
      {aoiError && (
        <Typography
          variant="caption"
          sx={{ fontSize: '0.75rem', color: 'var(--danger)', mt: 0.5, display: 'block' }}
        >
          {aoiError}
        </Typography>
      )}
    </>
  );

  if (isMobile) {
    return (
      <MobileMapControls
        datasetSelect={<DataTypeToggle value={selectedDataSource} onChange={onDataSourceChange} />}
        modeToggle={modeToggle}
        modeHint={MAP_MODES[mapMode].tooltip.available}
        links={links}
        legend={legend}
        layers={hasLayers ? layers : null}
        aoiControls={aoiControls}
      />
    );
  }

  return (
    <Paper
      component="aside"
      aria-label="Map controls"
      elevation={3}
      sx={{
        position: 'absolute',
        top: 'calc(var(--header-height) + 10px)',
        left: 10,
        zIndex: 1000,
        width: 272,
        maxHeight: 'calc(var(--viewport-height) - var(--header-height) - 20px)',
        overflowY: 'auto',
        borderRadius: 3,
        backgroundColor: 'var(--surface-glass)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <Section label="Dataset">
        <Stack spacing={1}>
          <DataTypeToggle value={selectedDataSource} onChange={onDataSourceChange} />

          {modeToggle}
        </Stack>

        {links}
      </Section>

      <Section>{legend}</Section>

      {hasLayers && <Section label="Show on map">{layers}</Section>}

      <Section label="Area of interest">{aoiControls}</Section>
    </Paper>
  );
};

LeftSidebar.propTypes = {
  selectedYear: PropTypes.number,
  maxKelp: PropTypes.number,
  selectedDataSource: PropTypes.string,
  onDataSourceChange: PropTypes.func.isRequired,
  extentVisible: PropTypes.bool,
  onExtentVisibilityChange: PropTypes.func,
  aoiGeojson: PropTypes.object,
  setAoiGeojson: PropTypes.func.isRequired,
  onStartDraw: PropTypes.func,
  yearCoverage: PropTypes.shape({
    firstYear: PropTypes.number,
    lastYear: PropTypes.number,
  }),
  mapMode: PropTypes.oneOf(MAP_MODE_IDS),
  onMapModeChange: PropTypes.func,
  trendMax: PropTypes.number,
  trendRange: PropTypes.arrayOf(PropTypes.number),
  referencePeriod: PropTypes.shape({ firstYear: PropTypes.number, lastYear: PropTypes.number }),
  hasSearched: PropTypes.bool, // The source has hexagons searched without stats
  searchedVisible: PropTypes.bool,
  onSearchedVisibilityChange: PropTypes.func,
};

export default LeftSidebar;
