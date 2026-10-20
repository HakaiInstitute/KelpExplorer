import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App.jsx';
import ColorModeProvider from './components/ColorModeProvider.jsx';

// Get basename from Vite's base config or use root for development
const basename = import.meta.env.BASE_URL || '/';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ColorModeProvider>
      <BrowserRouter basename={basename}>
        <App />
      </BrowserRouter>
    </ColorModeProvider>
  </StrictMode>
);
