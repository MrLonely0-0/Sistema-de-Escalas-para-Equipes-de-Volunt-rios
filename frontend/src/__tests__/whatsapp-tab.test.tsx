import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import App from '../App';

const clickButton = (container: HTMLElement, label: string) => {
  const button = Array.from(container.querySelectorAll('button')).find((b) =>
    (b.textContent ?? '').includes(label),
  ) as HTMLButtonElement | undefined;
  expect(button).toBeTruthy();
  fireEvent.click(button!);
  return button!;
};

describe('aba WhatsApp', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    localStorage.setItem('mepb.session.v1', JSON.stringify({ role: 'admin', volunteerId: 'vol_1' }));
  });

  it('mostra conexão, modelos de mensagem e prévia', async () => {
    window.history.pushState({}, '', '/app/whatsapp');
    const { container } = render(<App />);

    await waitFor(() => expect(container.textContent).toContain('Enviar mensagem'));
    expect(container.textContent).toContain('Boas-vindas');
    expect(container.textContent).toContain('Pedir disponibilidade');
    expect(container.textContent).toContain('Comunicado');
    expect(container.textContent).toContain('Prévia (como chega no celular)');
    expect(container.textContent).toContain('Para quem enviar');
    expect(container.textContent).toContain('Conexão do WhatsApp');
  });

  it('troca o modelo e deixa escolher pessoas', async () => {
    window.history.pushState({}, '', '/app/whatsapp');
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).toContain('Enviar mensagem'));

    const textarea = () => container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea().value).toContain('*Bem-vindo(a) à equipe');

    clickButton(container, 'Comunicado');
    expect(textarea().value).toContain('Escreva aqui o aviso');

    clickButton(container, 'Escolher pessoas');
    await waitFor(() => expect(container.textContent).toContain('Marcar todos'));
    const boxes = container.querySelectorAll('input[type="checkbox"]');
    expect(boxes.length).toBeGreaterThan(0);
    fireEvent.click(boxes[0]);
    await waitFor(() => expect(container.textContent).toContain('Enviar para 1 pessoa'));
  });

  it('sem o serviço configurado o envio fica bloqueado e explica o porquê', async () => {
    window.history.pushState({}, '', '/app/whatsapp');
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).toContain('Enviar mensagem'));

    expect(container.textContent).toContain('Configure o serviço de WhatsApp');
    const send = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').startsWith('Enviar para'),
    ) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
  });
});

describe('Configurações → Minha conta', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    localStorage.setItem('mepb.session.v1', JSON.stringify({ role: 'admin', volunteerId: 'vol_1' }));
    window.history.pushState({}, '', '/app/configuracoes');
  });

  it('salva o WhatsApp do meu perfil de verdade', async () => {
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).toContain('Dados da igreja'));

    clickButton(container, 'Minha conta');
    const input = (await waitFor(() => {
      const el = container.querySelector('input[placeholder="(81) 99841-2233"]') as HTMLInputElement | null;
      expect(el).toBeTruthy();
      return el!;
    })) as HTMLInputElement;

    fireEvent.change(input, { target: { value: '(81) 98888-7777' } });
    expect(input.value).toBe('(81) 98888-7777');

    clickButton(container, 'Salvar perfil');

    await waitFor(
      () => {
        const db = JSON.parse(localStorage.getItem('mepb.db.v4') || '{}');
        const vol = (db.volunteers ?? []).find((v: { id: string }) => v.id === 'vol_1');
        expect(vol?.phone).toBe('(81) 98888-7777');
      },
      { timeout: 3000 },
    );
  });
});

describe('modelos personalizados da aba WhatsApp', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    localStorage.setItem('mepb.session.v1', JSON.stringify({ role: 'admin', volunteerId: 'vol_1' }));
    window.history.pushState({}, '', '/app/whatsapp');
  });

  it('salva o texto atual como modelo e reaproveita depois', async () => {
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).toContain('Enviar mensagem'));

    clickButton(container, 'Salvar texto como modelo');
    // o Modal é renderizado em portal, fora do container da página
    const name = (await waitFor(() => {
      const el = document.querySelector('input[placeholder="Nome do modelo"]') as HTMLInputElement | null;
      expect(el).toBeTruthy();
      return el!;
    })) as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'Convite para o ensaio' } });
    fireEvent.click(
      Array.from(document.querySelectorAll('button')).find((b) => (b.textContent ?? '').includes('Salvar modelo'))!,
    );

    await waitFor(() => expect(document.body.textContent).toContain('Convite para o ensaio'));
    await waitFor(
      () => {
        const db = JSON.parse(localStorage.getItem('mepb.db.v4') || '{}');
        expect((db.whatsAppTemplates ?? []).length).toBe(1);
        expect(db.whatsAppTemplates[0].name).toBe('Convite para o ensaio');
      },
      { timeout: 3000 },
    );
  });
});

describe('aba Conversas', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    localStorage.setItem('mepb.session.v1', JSON.stringify({ role: 'admin', volunteerId: 'vol_1' }));
    window.history.pushState({}, '', '/app/whatsapp');
  });

  it('explica como as conversas aparecem e avisa quando o serviço não está na build', async () => {
    const { container } = render(<App />);
    await waitFor(() => expect(container.textContent).toContain('Conexão e mensagens'));

    clickButton(container, 'Conversas');
    await waitFor(() => expect(container.textContent).toContain('Como as conversas aparecem aqui'));
    expect(container.textContent).toContain('WhatsApp precisa estar');
    expect(container.textContent).toContain('Conversas antigas');
  });
});
