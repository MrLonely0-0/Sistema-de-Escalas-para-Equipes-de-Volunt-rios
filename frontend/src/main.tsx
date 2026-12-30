import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/global.css';

/**
 * Depois de um deploy novo, o `index.html` em cache pode apontar para arquivos
 * antigos: o Vite avisa com `vite:preloadError`. Recarregar resolve a tela
 * branca em vez de deixar a página quebrada.
 */
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
