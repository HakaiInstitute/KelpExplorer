import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import PolylineIcon from '@mui/icons-material/Polyline';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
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

import { formatYearRange } from '../utils/datasetYears';
import { DATASETS } from '../utils/dataSources';
import { DEFAULT_MAP_MODE, MAP_MODE_IDS, MAP_MODES, supportsMapMode } from '../utils/mapModes';
import DataTypeToggle from './DataTypeToggle';
import Legend from './Legend';

const ABOUT_TEXT_SX = { fontSize: '0.75rem', color: 'text.secondary', lineHeight: 1.4 };

const AboutAccordion = ({ title, children }) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <Accordion
      expanded={expanded}
      onChange={(_event, isExpanded) => setExpanded(isExpanded)}
      disableGutters
      elevation={0}
      sx={{
        backgroundColor: 'transparent',
        '&:before': { display: 'none' },
        '& .MuiAccordionSummary-root': {
          minHeight: 32,
          px: 0.5,
          py: 0,
          cursor: 'pointer',
        },
        '& .MuiAccordionSummary-content': {
          margin: 0,
        },
        '& .MuiAccordionDetails-root': {
          px: 0.5,
          pt: 0,
          pb: 0.5,
        },
      }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ fontSize: '1rem' }} />}>
        <Typography
          variant="body2"
          sx={{
            fontSize: '0.75rem',
            fontWeight: 500,
            color: 'text.secondary',
          }}
        >
          {title}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
};

AboutAccordion.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
};

const LeftSidebar = ({
  selectedYear,
  maxKelp,
  selectedDataSource,
  currentZoom,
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

  return (
    <>
      <Paper
        elevation={3}
        sx={{
          position: 'absolute',
          top: 'calc(var(--header-height) + 10px)',
          left: 10,
          zIndex: 1000,
          width: 260,
          borderRadius: 3,
          backgroundColor: 'var(--surface-glass)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Stack spacing={1.5} sx={{ px: 0.5, py: 1 }}>
          {/* Data Type Toggle (Scale) */}
          <DataTypeToggle value={selectedDataSource} onChange={onDataSourceChange} />

          {/* Map mode: one year's area, the trend over a range, or status vs. the reference */}
          <Box sx={{ px: 0.5 }}>
            <ToggleButtonGroup
              value={mapMode}
              exclusive
              fullWidth
              size="small"
              sx={{
                '& .MuiToggleButton-root': {
                  flex: '1 1 0',
                  py: 0.25,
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
          </Box>

          {/* Legend */}
          <Legend
            mapMode={mapMode}
            trendMax={trendMax}
            trendRange={trendRange}
            referencePeriod={referencePeriod}
            maxKelp={maxKelp}
            selectedDataSource={selectedDataSource}
            selectedYear={selectedYear}
            currentZoom={currentZoom}
            extentVisible={extentVisible}
            onExtentVisibilityChange={onExtentVisibilityChange}
            yearCoverage={yearCoverage}
            hasSearched={hasSearched}
            searchedVisible={searchedVisible}
            onSearchedVisibilityChange={onSearchedVisibilityChange}
          />

          <AboutAccordion title={`About ${DATASETS[selectedDataSource]?.name ?? 'this'} data`}>
            <Typography
              variant="body2"
              sx={{
                fontSize: '0.75rem',
                color: 'text.secondary',
                lineHeight: 1.4,
              }}
            >
              {selectedDataSource === 'landsat' && (
                <>
                  Landsat kelp canopy data derived from 30 m resolution satellite imagery are
                  summarized in 10 km² hexagons. These data inform long-term, regional trends in
                  kelp forest canopy dynamics. Small, sparse and fringing kelp beds may not be
                  detected with these data.
                </>
              )}
              {selectedDataSource === 'sentinel' && (
                <>
                  Sentinel-2 kelp canopy extent data derived from 10 m resolution satellite imagery
                  are summarized within 5 km² hexagons. These data inform recent trends{' '}
                  {formatYearRange(yearCoverage, 'parens')} in kelp forest canopy extent. Small,
                  sparse and fringing kelp beds may not be detected with these data.
                </>
              )}
              {selectedDataSource === 'planet' && (
                <>
                  Planet kelp canopy extent data derived from 3 m resolution satellite imagery are
                  summarized within 1 km² hexagons. These data cover the Central Coast of British
                  Columbia from {yearCoverage?.firstYear} onwards. Small, sparse and fringing kelp
                  beds may not be detected with these data.
                  <br />
                  <br />
                  <em>
                    Planet satellite data are currently undergoing validation and are provided here
                    to inform future decisions about data types and representation within
                    KelpExplorer. These data have not yet been fully validated and should be
                    interpreted with caution. Coverage across British Columbia is incomplete and may
                    not yet be available for all regions and/or years.
                  </em>
                </>
              )}
              {selectedDataSource === 'aco' && (
                <>
                  Aircraft kelp canopy extent data derived from 0.1 m resolution fixed-wing imagery
                  are summarized within 1 km² hexagons. The data show species-level kelp forest
                  distribution between {formatYearRange(yearCoverage)}.
                  <br />
                  <em>Not all regions were surveyed each year.</em>
                </>
              )}
              {selectedDataSource === 'drone' && (
                <>
                  Drone kelp canopy extent data derived from &lt;0.05 m resolution imagery
                  summarized at the site level. The data show annual species-level kelp forest
                  distribution from {yearCoverage?.firstYear}-present.
                  <br />
                  <em>Annual surveys at monitoring sites started in different years.</em>
                </>
              )}
            </Typography>
          </AboutAccordion>

          {mapMode === 'status' && referencePeriod && (
            <AboutAccordion title="About Kelp Status">
              <Typography variant="body2" sx={ABOUT_TEXT_SX}>
                Kelp status is provided as a visual indicator of kelp recovery since the 2014 marine
                heatwave that led to substantial kelp losses. This follows the indicator reporting
                developed by Frieder et al. (2025). Each hexagon&apos;s baseline is its own kelp
                canopy extent in every year from {referencePeriod.firstYear}&ndash;
                {referencePeriod.lastYear}. Each year is ranked against that baseline and reported
                as one of five categories, from far below to far above the hexagon&apos;s typical
                pre-heatwave extent.
              </Typography>
            </AboutAccordion>
          )}

          {/* Upload Area of Interest */}
          <Box sx={{ px: 0.5 }}>
            <Typography
              variant="body2"
              sx={{
                fontSize: '0.75rem',
                fontWeight: 500,
                color: 'text.secondary',
                mb: 0.5,
              }}
            >
              Area of Interest
            </Typography>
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
                  backgroundColor: 'rgba(var(--action-rgb), 0.08)',
                  borderRadius: 1,
                  px: 1,
                  py: 0.5,
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: '0.7rem',
                    color: 'var(--action)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: 180,
                  }}
                >
                  {aoiFileName || 'Drawn polygon'}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  {!aoiFileName && (
                    <Tooltip title="Download GeoJSON" placement="top">
                      <IconButton size="small" onClick={handleDownloadAoi} sx={{ p: 0.25 }}>
                        <DownloadIcon sx={{ fontSize: '0.9rem', color: 'var(--ink-3)' }} />
                      </IconButton>
                    </Tooltip>
                  )}
                  <IconButton size="small" onClick={handleAoiClear} sx={{ p: 0.25 }}>
                    <CloseIcon sx={{ fontSize: '0.9rem', color: 'var(--ink-3)' }} />
                  </IconButton>
                </Box>
              </Box>
            ) : (
              <Button
                variant="outlined"
                size="small"
                startIcon={<FileUploadOutlinedIcon sx={{ fontSize: '1rem' }} />}
                onClick={() => fileInputRef.current?.click()}
                sx={{
                  fontSize: '0.7rem',
                  textTransform: 'none',
                  borderColor: 'var(--line-control)',
                  color: 'var(--ink-2)',
                  py: 0.5,
                  width: '100%',
                  '&:hover': {
                    borderColor: 'var(--action)',
                    backgroundColor: 'rgba(var(--action-rgb), 0.04)',
                  },
                }}
              >
                Upload GeoJSON
              </Button>
            )}
            {!aoiGeojson && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<PolylineIcon sx={{ fontSize: '1rem' }} />}
                onClick={onStartDraw}
                sx={{
                  fontSize: '0.7rem',
                  textTransform: 'none',
                  borderColor: 'var(--line-control)',
                  color: 'var(--ink-2)',
                  py: 0.5,
                  mt: 0.5,
                  width: '100%',
                  '&:hover': {
                    borderColor: 'var(--action)',
                    backgroundColor: 'rgba(var(--action-rgb), 0.04)',
                  },
                }}
              >
                Draw on Map
              </Button>
            )}
            {aoiError && (
              <Typography
                variant="caption"
                sx={{ fontSize: '0.65rem', color: 'var(--danger)', mt: 0.5, display: 'block' }}
              >
                {aoiError}
              </Typography>
            )}
          </Box>
        </Stack>
      </Paper>
    </>
  );
};

LeftSidebar.propTypes = {
  selectedYear: PropTypes.number,
  maxKelp: PropTypes.number,
  selectedDataSource: PropTypes.string,
  currentZoom: PropTypes.number,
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
