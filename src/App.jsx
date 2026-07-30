import './App.css';

import { Route, Routes } from 'react-router-dom';

import Header from './components/Header';
import AboutPage from './pages/AboutPage';
import DataPage from './pages/DataPage';
import HomePage from './pages/HomePage';
import MapPage from './pages/MapPage';

function App() {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/data" element={<DataPage />} />
        <Route path="/about" element={<AboutPage />} />
      </Routes>
    </>
  );
}

export default App;
