import { createContext, useContext } from 'react';

export const ColorModeContext = createContext({ mode: 'light', toggleColorMode: () => {} });

/** `{ mode, toggleColorMode }` from the nearest ColorModeProvider. */
export const useColorMode = () => useContext(ColorModeContext);
