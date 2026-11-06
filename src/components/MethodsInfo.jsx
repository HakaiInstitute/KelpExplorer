import InfoOutlinedIcon from '@mui/icons-material/esm/InfoOutlined';
import { IconButton, Tooltip } from '@mui/material';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';

import SidebarLink from './SidebarLink';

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
  <SidebarLink to={methodsPath(method)}>{METHODS[method].label}</SidebarLink>
);

MethodsLink.propTypes = MethodsInfo.propTypes;

export default MethodsInfo;
