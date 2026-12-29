import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import App from '../App';

describe('Configurações → Dados', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    localStorage.setItem('mepb.session.v1', JSON.stringify({ role: 'admin', volunteerId: 'vol_1' }));
    window.history.pushState({}, '', '/app/configuracoes');
  });

  const openDataTab = async () => {
    const view = render(<App />);
    await waitFor(() => expect(view.container.textContent).toContain('Dados da igreja'));
    const tab = Array.from(view.container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').trim().startsWith('Dados'),
    ) as HTMLButtonElement;
    expect(tab).toBeTruthy();
    fireEvent.click(tab);
    await waitFor(() => expect(view.container.textContent).toContain('Onde os dados ficam hoje'));
    return view;
  };

  it('mostra o estado do banco e exporta backup JSON', async () => {
    const blobs: Blob[] = [];
    (URL as any).createObjectURL = (b: Blob) => {
      blobs.push(b);
      return 'blob:mock';
    };
    (URL as any).revokeObjectURL = () => {};
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { container, getByText } = await openDataTab();
    expect(container.textContent).toContain('Este navegador (local)');

    fireEvent.click(getByText('Baixar backup completo (JSON)'));
    await waitFor(() => expect(blobs.length).toBeGreaterThan(0));
    expect(blobs[0].type).toContain('application/json');
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it('mostra a aba de integrações do WhatsApp', async () => {
    const view = render(<App />);
    await waitFor(() => expect(view.container.textContent).toContain('Dados da igreja'));
    const tab = Array.from(view.container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Integrações'),
    ) as HTMLButtonElement;
    expect(tab).toBeTruthy();
    fireEvent.click(tab);
    await waitFor(() =>
      expect(view.container.textContent).toContain('serviço de WhatsApp ainda não está configurado'),
    );
    expect(view.container.textContent).toContain('Lembretes automáticos');
  });

  it('exporta planilhas CSV de pessoas e escalas', async () => {
    const names: string[] = [];
    (URL as any).createObjectURL = () => 'blob:mock';
    (URL as any).revokeObjectURL = () => {};
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    } as unknown as () => void);

    const { getByText } = await openDataTab();
    fireEvent.click(getByText('Pessoas e ministérios').parentElement!.querySelector('button') as HTMLButtonElement);
    fireEvent.click(getByText('Escalas (todas as vagas)').parentElement!.querySelector('button') as HTMLButtonElement);

    await waitFor(() => expect(names.some((n) => n.startsWith('voluntarios-'))).toBe(true));
    expect(names.some((n) => n.startsWith('escalas-'))).toBe(true);
    click.mockRestore();
  });
});
