import './polyfills.js';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Gate from './components/Gate.jsx';
import './styles.css';
import './insights.css';
import './motion.css';
import './report.css';
import './mobile.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Gate><App /></Gate>
  </React.StrictMode>,
);
