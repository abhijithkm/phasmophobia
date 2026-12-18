import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/grenze-gotisch';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { Analytics } from '@vercel/analytics/react';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    {/* Counts visits on Vercel, without cookies. It does nothing until Web Analytics is on for the project. */}
    <Analytics />
  </React.StrictMode>
);
