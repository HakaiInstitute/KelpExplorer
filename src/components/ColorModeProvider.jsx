import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ColorModeContext } from '../hooks/useColorMode';
import { createAppTheme } from '../theme';
import {
  applyColorModeToDocument,
  readStoredColorMode,
  storeColorMode,
  systemColorMode,
  watchSystemColorMode,
} from '../utils/colorMode';

/** Owns the light/dark mode and the MUI theme built from it. */
function ColorModeProvider({ children }) {
  const [systemMode, setSystemMode] = useState(systemColorMode);
  const [override, setOverride] = useState(readStoredColorMode);
  const mode = override ?? systemMode;

  useEffect(() => watchSystemColorMode(setSystemMode), []);

  useEffect(() => {
    applyColorModeToDocument(mode);
  }, [mode]);

  const toggleColorMode = useCallback(() => {
    const next = mode === 'dark' ? 'light' : 'dark';
    storeColorMode(next, systemMode);
    setOverride(next === systemMode ? null : next);
  }, [mode, systemMode]);

  const theme = useMemo(() => createAppTheme(mode), [mode]);
  const value = useMemo(() => ({ mode, toggleColorMode }), [mode, toggleColorMode]);

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

ColorModeProvider.propTypes = {
  children: PropTypes.node,
};

export default ColorModeProvider;
