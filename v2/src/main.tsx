import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './styles/index.css';

// Apply the saved theme before first paint to avoid a flash.
try { document.documentElement.dataset.theme = localStorage.getItem('evenfold.theme') || 'dark'; } catch { /* default dark */ }

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
