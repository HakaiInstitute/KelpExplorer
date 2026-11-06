import './App.css';

import { lazy, Suspense, useState } from 'react';
import { Route, Routes, useMatch } from 'react-router-dom';

import Header from './components/Header';
import { prefetchKelpData } from './hooks/useKelpData';
import AboutPage from './pages/AboutPage';
import DataPage from './pages/DataPage';
import HomePage from './pages/HomePage';

// The map page carries Mapbox, so the other pages load without it. Its data is
// fetched alongside its code rather than after it has rendered.
const MapPage = lazy(() => {
  prefetchKelpData();
  return import('./pages/MapPage');
});

const mapFallback = (
  <div
    style={{
      position: 'fixed',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'var(--surface-end)',
      color: 'var(--ink-2)',
      fontSize: '24px',
    }}
  >
    Loading Kelp Explorer...
  </div>
);

function App() {
  const onMap = Boolean(useMatch('/map'));
  // Once opened, the map page stays mounted and is only hidden, so coming back
  // to it doesn't rebuild the map
  const [mapOpened, setMapOpened] = useState(onMap);
  if (onMap && !mapOpened) setMapOpened(true);

  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/map" element={null} />
        <Route path="/data" element={<DataPage />} />
        <Route path="/about" element={<AboutPage />} />
      </Routes>
      {mapOpened && (
        <div style={{ display: onMap ? undefined : 'none' }}>
          <Suspense fallback={mapFallback}>
            <MapPage active={onMap} />
          </Suspense>
        </div>
      )}
    </>
  );
}

export default App;
