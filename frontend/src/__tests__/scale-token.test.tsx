import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import App from '../App';

/**
 * Rotas públicas abertas pelos links do WhatsApp.
 * Sem Supabase configurado (ambiente de teste) a página tem que abrir SEM pedir
 * login e explicar que o modo é demonstração — nada de redirecionar para "/".
 */
describe('Link com token do WhatsApp', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('abre /escala/confirmar/:token sem exigir login', async () => {
    window.history.pushState({}, '', '/escala/confirmar/abc123');
    const view = render(<App />);
    await waitFor(() => expect(view.container.textContent).toContain('Banco não configurado'));
    expect(view.container.textContent).not.toContain('Bem-vindo de volta');
  });

  it('abre /escala/indisponibilidade/:token no mesmo fluxo', async () => {
    window.history.pushState({}, '', '/escala/indisponibilidade/xyz789');
    const view = render(<App />);
    await waitFor(() => expect(view.container.textContent).toContain('Banco não configurado'));
  });
});
