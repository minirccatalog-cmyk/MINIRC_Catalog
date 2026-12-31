import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './styles.css';
import './obsidian.css';
import './liquidglass.css';
import './catalog-performance.css';
import './app-controls.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);