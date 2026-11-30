import { createContext, useContext, useSyncExternalStore } from 'react';

// Matches the header's CSS breakpoint (App.css); keep the two in step
export const MOBILE_QUERY = '(max-width: 768px)';
export const NO_HOVER_QUERY = '(hover: none)';

// One subscribe function per query, so React doesn't resubscribe every render
const subscribers = new Map();
const subscribe = (query) => {
  if (!subscribers.has(query)) {
    subscribers.set(query, (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    });
  }
  return subscribers.get(query);
};

const useMediaQuery = (query) =>
  useSyncExternalStore(
    subscribe(query),
    () => window.matchMedia(query).matches,
    () => false
  );

// Fixes fields regardless of the screen, e.g. the PDF copy renders as desktop
const DeviceOverrideContext = createContext(null);
export const DeviceOverride = DeviceOverrideContext.Provider;

/**
 * `isMobile` picks the layout (narrow screen); `isTouch` picks hover behaviour
 * (no hover). Kept apart so a touch laptop keeps the desktop layout.
 */
export const useDevice = () => {
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const isTouch = useMediaQuery(NO_HOVER_QUERY);
  return { isMobile, isTouch, ...useContext(DeviceOverrideContext) };
};
