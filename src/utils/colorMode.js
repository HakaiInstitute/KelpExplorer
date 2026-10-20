/**
 * Light/dark preference. With nothing stored the app follows the browser's
 * `prefers-color-scheme`; toggling stores an override. Toggling back to what the
 * browser asks for clears it again, so the app returns to following the system.
 *
 * index.html applies the same rule before first paint — keep the two in step.
 */

export const COLOR_MODES = ['light', 'dark'];
export const COLOR_MODE_STORAGE_KEY = 'kelp-explorer:color-mode';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** The browser's preference, or light where it can't be read. */
export const systemColorMode = () =>
  typeof window !== 'undefined' && window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';

/** The stored override, or null when following the system. */
export const readStoredColorMode = () => {
  try {
    const stored = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    return COLOR_MODES.includes(stored) ? stored : null;
  } catch {
    return null; // Storage blocked (private mode, sandboxed iframe)
  }
};

/** Store `mode` as an override, or clear it when it matches the system. */
export const storeColorMode = (mode, system = systemColorMode()) => {
  try {
    if (mode === system) window.localStorage.removeItem(COLOR_MODE_STORAGE_KEY);
    else window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
  } catch {
    // Toggle still works for this visit
  }
};

/** Watch the browser's preference; returns an unsubscribe function. */
export const watchSystemColorMode = (onChange) => {
  const query = window.matchMedia?.(DARK_QUERY);
  if (!query) return () => {};
  const handler = (e) => onChange(e.matches ? 'dark' : 'light');
  query.addEventListener('change', handler);
  return () => query.removeEventListener('change', handler);
};

/** Mirror the mode onto <html> so CSS tokens and native controls follow it. */
export const applyColorModeToDocument = (mode) => {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
};
