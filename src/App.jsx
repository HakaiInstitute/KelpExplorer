import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import MapPage from "./pages/MapPage";
import MethodsPage from "./pages/MethodsPage";
import DataPage from "./pages/DataPage";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/map" element={<MapPage />} />
      <Route path="/data" element={<DataPage />} />
      <Route path="/methods" element={<MethodsPage />} />
    </Routes>
  );
}

export default App;
