import InfoOutlinedIcon from '@mui/icons-material/esm/InfoOutlined';
import { IconButton, Tooltip, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';

/** Each method's row in the About page Methods, linked from the sidebar and the detail panel */
export const METHODS = {
  trend: { anchor: 'kelp-trend', label: 'How kelp trends work' },
  status: { anchor: 'kelp-status', label: 'How kelp status works' },
};

export const methodsPath = (method) => `/about#${METHODS[method].anchor}`;

/** ⓘ linking to a method's row; opens a new tab so the map and selection stay put */
const MethodsInfo = ({ method }) => (
  <Tooltip title={METHODS[method].label}>
    <IconButton
      component={RouterLink}
      to={methodsPath(method)}
      target="_blank"
      aria-label={METHODS[method].label}
      size="small"
      sx={{ p: 0.25, color: 'var(--ink-3)', '&:hover': { color: 'var(--action)' } }}
    >
      <InfoOutlinedIcon sx={{ fontSize: '0.95rem' }} />
    </IconButton>
  </Tooltip>
);

MethodsInfo.propTypes = { method: PropTypes.oneOf(Object.keys(METHODS)).isRequired };

/** Text link to a method's row, under the sidebar's map mode toggle */
export const MethodsLink = ({ method }) => (
  <Typography
    component={RouterLink}
    to={methodsPath(method)}
    sx={{
      display: 'flex',
      alignItems: 'center',
      width: 'fit-content',
      minHeight: 28, // Same row height as the About data toggle above it
      fontSize: '0.75rem',
      fontWeight: 500,
      color: 'var(--action)',
      textDecoration: 'none',
      '&:hover, &:focus-visible': { textDecoration: 'underline' },
    }}
  >
    {METHODS[method].label}
  </Typography>
);

MethodsLink.propTypes = MethodsInfo.propTypes;

export default MethodsInfo;
