import { createTheme } from '@mui/material/styles';

// Neutral dark surfaces, matching the basemap, with the brand seafoam as the one
// accent. Keep in step with the [data-theme='dark'] tokens in index.css.
const DARK_PALETTE = {
  mode: 'dark',
  primary: { main: '#5eead4', contrastText: '#04302c' },
  background: { default: '#1a1a1a', paper: '#2c2c2c' },
  text: {
    primary: '#f0f0f0',
    secondary: '#a3a3a3',
    disabled: '#7a7a7a',
  },
  divider: 'rgba(255, 255, 255, 0.12)',
};

export const createAppTheme = (mode = 'light') =>
  createTheme({
    palette: mode === 'dark' ? DARK_PALETTE : { mode: 'light' },
    typography: {
      fontFamily: 'Roboto, Helvetica, Arial, sans-serif',
    },
    components: {
      // MUI lightens dark Paper with an elevation overlay; keep the palette exact
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      // A tap shows a hint at once and holds it long enough to read; mouse hover ignores these
      MuiTooltip: { defaultProps: { enterTouchDelay: 0, leaveTouchDelay: 3000 } },
    },
  });
