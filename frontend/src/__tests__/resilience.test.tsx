import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import App from '../App';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { buildSeed } from '../lib/seed';

describe('tela em branco nunca mais', () => {
  it('mostra um cartão com recarregar quando uma tela quebra', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Boom: React.FC = () => {
      throw new Error('quebrou de propósito');
    };
    const { container } = render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(container.textContent).toContain('Esta tela não carregou');
    expect(container.textContent).toContain('Recarregar');
    expect(container.textContent).toContain('quebrou de propósito');
    spy.mockRestore();
  });
});

describe('páginas com banco vazio não quebram', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    // estado válido, porém sem ministérios/voluntários — era o que deixava a
    // página de Voluntários em branco (db.departments[0].id)
    const db = buildSeed();
    db.departments = [];
    db.roles = [];
    db.volunteers = [];
    db.events = [];
    db.templates = [];
    db.availability = [];
    db.swaps = [];
    db.teams = [];
    db.tags = [];
    db.songs = [];
    db.users = [];
    localStorage.setItem('mepb.db.v4', JSON.stringify(db));
    localStorage.setItem('mepb.session.v1', JSON.stringify({ role: 'admin', volunteerId: 'vol_1' }));
  });

  it('Voluntários renderiza sem ministérios cadastrados', async () => {
    window.history.pushState({}, '', '/app/voluntarios');
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent!.length).toBeGreaterThan(20));
    expect(container.textContent).not.toContain('Esta tela não carregou');
    expect(container.textContent).toContain('Voluntários');
  });

  it('Equipes e Eventos abrem com o banco vazio', async () => {
    window.history.pushState({}, '', '/app/equipes');
    const first = render(<App />);
    await waitFor(() => expect(first.container.textContent!.length).toBeGreaterThan(20));
    expect(first.container.textContent).not.toContain('Esta tela não carregou');
    cleanup();

    window.history.pushState({}, '', '/app/eventos');
    const second = render(<App />);
    await waitFor(() => expect(second.container.textContent!.length).toBeGreaterThan(20));
    expect(second.container.textContent).not.toContain('Esta tela não carregou');
  });
});
