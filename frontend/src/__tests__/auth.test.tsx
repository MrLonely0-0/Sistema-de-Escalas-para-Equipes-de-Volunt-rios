import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, waitFor, cleanup, fireEvent, screen } from '@testing-library/react';
import App from '../App';

const seedSession = (role = 'admin', volunteerId = 'vol_1') =>
  localStorage.setItem('mepb.session.v1', JSON.stringify({ role, volunteerId }));

describe('tela de acesso', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('mostra login, cadastro e solicitar acesso', async () => {
    window.history.pushState({}, '', '/');
    const { container } = render(<App />);
    await waitFor(() => expect(screen.getByText('Bem-vindo de volta')).toBeTruthy());
    expect(screen.getByText('Solicitar acesso')).toBeTruthy();
    expect(screen.getByText('Esqueci minha senha')).toBeTruthy();
    expect(container.textContent).toContain('Servir é dom');
  });

  it('entra com e-mail e senha cadastrados', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    await waitFor(() => expect(screen.getByText('Bem-vindo de volta')).toBeTruthy());
    const [email, password] = Array.from(document.querySelectorAll('input')) as HTMLInputElement[];
    fireEvent.change(email, { target: { value: 'ana.clara@mepb.org.br' } });
    fireEvent.change(password, { target: { value: 'mepb2027' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
    await waitFor(() => expect(localStorage.getItem('mepb.session.v1')).toContain('vol_1'));
  });

  it('registra pedido de senha com protocolo', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    await waitFor(() => expect(screen.getByText('Bem-vindo de volta')).toBeTruthy());
    fireEvent.click(screen.getByText('Esqueci minha senha'));
    await waitFor(() => expect(screen.getByText('Solicitar nova senha')).toBeTruthy());
    const input = document.querySelector('input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'ana.clara@mepb.org.br' } });
    fireEvent.click(screen.getByText('Solicitar nova senha'));
    await waitFor(() => expect(screen.getByText(/Pedido registrado/)).toBeTruthy());
    expect(document.body.textContent).toMatch(/Protocolo RST-\d{4}/);
  });

  it('cria solicitação de acesso e aprova na liderança', async () => {
    window.history.pushState({}, '', '/');
    const first = render(<App />);
    await waitFor(() => expect(screen.getByText('Bem-vindo de volta')).toBeTruthy());
    fireEvent.click(screen.getByText('Solicitar acesso'));
    await waitFor(() => expect(screen.getByText('Enviar solicitação')).toBeTruthy());
    const inputs = Array.from(document.querySelectorAll('input')) as HTMLInputElement[];
    fireEvent.change(inputs[0], { target: { value: 'Novo Voluntário' } });
    fireEvent.change(inputs[1], { target: { value: 'novo@mepb.org.br' } });
    fireEvent.change(inputs[2], { target: { value: '(81) 98888-7777' } });
    fireEvent.click(screen.getByText('Enviar solicitação'));
    await waitFor(() => expect(screen.getByText(/Cadastro enviado/)).toBeTruthy());
    await new Promise((r) => setTimeout(r, 350)); // aguarda a gravação no localStorage
    first.unmount();

    seedSession();
    window.history.pushState({}, '', '/app/configuracoes');
    render(<App />);
    const tab = await screen.findByText(/^Acessos/);
    expect(tab.textContent).toMatch(/Acessos \(4\)/);
    fireEvent.click(tab);
    await waitFor(() => expect(screen.getAllByText('Novo Voluntário').length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByText('Aprovar acesso')[0]);
    await waitFor(() => expect(document.body.textContent).toMatch(/mepb\d{4}/));
  });
});

describe('tema', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('aplica modo escuro quando salvo', async () => {
    localStorage.setItem('mepb.theme', 'dark');
    window.history.pushState({}, '', '/');
    render(<App />);
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('dark'));
  });
});
