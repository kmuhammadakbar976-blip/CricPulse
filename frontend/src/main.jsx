import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/tokens.css';
import './styles/base.css';
import App from './App.jsx';
import { ThemeProvider, getInitialTheme } from './theme/ThemeContext.jsx';

// Apply the saved theme before the first paint so the page never flashes the wrong colours.
document.documentElement.dataset.theme = getInitialTheme();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
