import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { AppProvider } from '../lib/store';
import { WhatsAppSheet } from '../components/WhatsAppSheet';

describe('WhatsAppSheet (cobrança / avisos)', () => {
  let opened: string[] = [];

  beforeEach(() => {
    cleanup();
    opened = [];
    localStorage.clear();
    vi.spyOn(window, 'open').mockImplementation(((url: string) => {
      opened.push(String(url));
      return null;
    }) as unknown as typeof window.open);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const renderSheet = () =>
    render(
      <AppProvider>
        <WhatsAppSheet
          open
          onClose={() => {}}
          title="Cobrar disponibilidade"
          recipients={[{ id: 'vol_1', name: 'Ana Souza', phone: '(81) 99999-8888' }]}
          message="Olá, {nome}! Ainda não recebemos sua disponibilidade."
          actionLabel="Cobrar"
        />
      </AppProvider>,
    );

  it('sem o serviço configurado abre o WhatsApp com a mensagem pronta', async () => {
    renderSheet();
    // o Modal é renderizado em portal, fora do container do componente
    await waitFor(() => expect(document.body.textContent).toContain('Ana Souza'));

    const cobrar = Array.from(document.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Cobrar'),
    ) as HTMLButtonElement;
    expect(cobrar).toBeTruthy();
    fireEvent.click(cobrar);

    await waitFor(() => expect(opened.length).toBe(1));
    expect(opened[0]).toContain('https://wa.me/5581999998888');
    expect(decodeURIComponent(opened[0])).toContain('Ainda não recebemos sua disponibilidade');
  });

  it('mostra o aviso de que o envio é por link quando a integração não está na build', async () => {
    renderSheet();
    await waitFor(() => expect(document.body.textContent).toContain('envio gratuito por link'));
    expect(document.body.textContent).toContain('Sem o serviço de WhatsApp configurado');
  });
});
