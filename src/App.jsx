import './App.css';

import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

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
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/map"
          element={
            <Suspense fallback={mapFallback}>
              <MapPage />
            </Suspense>
          }
        />
        <Route path="/data" element={<DataPage />} />
        <Route path="/about" element={<AboutPage />} />
      </Routes>
    </>
  );
}

export default App;
