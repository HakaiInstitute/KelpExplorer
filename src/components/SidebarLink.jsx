import { Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';

/** Small text link under the sidebar's map mode toggle, to a Data or About page section */
const SidebarLink = ({ to, children }) => (
  <Typography
    component={RouterLink}
    to={to}
    sx={{
      display: 'flex',
      alignItems: 'center',
      width: 'fit-content',
      minHeight: 28,
      fontSize: '0.75rem',
      fontWeight: 500,
      color: 'var(--action)',
      textDecoration: 'none',
      '&:hover, &:focus-visible': { textDecoration: 'underline' },
    }}
  >
    {children}
  </Typography>
);

SidebarLink.propTypes = { to: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

export default SidebarLink;
