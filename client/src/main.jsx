import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css';
import './app.css';
import './design.css';

const root = document.getElementById('root');
const app = (
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);

// Сторінка пререндерена під час збірки для цієї ж адреси: «оживляємо» готовий HTML (hydration).
// Інакше (адмінка, 404, сервер віддав HTML іншої сторінки, режим розробки): рендеримо з нуля.
const path = location.pathname.replace(/\/+$/, '') || '/';
if (root.hasChildNodes() && window.__AUTOM_ROUTE__ === path) {
  ReactDOM.hydrateRoot(root, app);
} else {
  root.textContent = '';
  ReactDOM.createRoot(root).render(app);
}

// Реєстрація service worker (PWA) тільки в production-збірці
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
}
