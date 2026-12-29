import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, waitFor, cleanup } from '@testing-library/react';
import App from '../App';

const routes = [
  '/',
  '/login',
  '/cadastro',
  '/app',
  '/app/escalas',
  '/app/eventos',
  '/app/modelos',
  '/app/disponibilidade',
  '/app/trocas',
  '/app/voluntarios',
  '/app/triagem',
  '/app/formulario',
  '/app/equipes',
  '/app/departamentos',
  '/app/repertorio',
  '/app/engajamento',
  '/app/cuidado',
  '/app/relatorios',
  '/app/aniversariantes',
  '/app/configuracoes',
  '/app/notificacoes',
  '/app/minha-agenda',
];

describe('rotas renderizam', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    localStorage.setItem('voluntar.session.v1', JSON.stringify({ role: 'admin', volunteerId: 'vol_1' }));
  });

  routes.forEach((route) => {
    it(`rota ${route}`, async () => {
      window.history.pushState({}, '', route);
      const { container } = render(<App />);
      await waitFor(() => expect(container.textContent!.length).toBeGreaterThan(20));
      expect(container.querySelector('body')).toBeDefined();
    });
  });

  it('renderiza detalhe de evento e perfil', async () => {
    const db = JSON.parse(localStorage.getItem('voluntar.db.v3') || 'null');
    render(<App />);
    await waitFor(() => expect(localStorage.getItem('voluntar.db.v3')).toBeTruthy());
    const seeded = JSON.parse(localStorage.getItem('voluntar.db.v3')!);
    const eventId = seeded.events[0].id;
    cleanup();
    window.history.pushState({}, '', `/app/eventos/${eventId}`);
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).toContain('Escalação'));
    cleanup();
    window.history.pushState({}, '', `/app/voluntarios/${seeded.volunteers[0].id}`);
    const r2 = render(<App />);
    await waitFor(() => expect(r2.container.textContent).toContain(seeded.volunteers[0].name));
    void db;
  });

  it('painel do voluntário', async () => {
    localStorage.setItem('voluntar.session.v1', JSON.stringify({ role: 'volunteer', volunteerId: 'vol_5' }));
    window.history.pushState({}, '', '/app');
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).toContain('Minha próxima escala'));
    cleanup();
    window.history.pushState({}, '', '/app/minha-agenda');
    const r2 = render(<App />);
    await waitFor(() => expect(r2.container.textContent!.length).toBeGreaterThan(50));
    cleanup();
    window.history.pushState({}, '', '/app/disponibilidade');
    const r3 = render(<App />);
    await waitFor(() => expect(r3.container.textContent!.length).toBeGreaterThan(50));
  });
});
