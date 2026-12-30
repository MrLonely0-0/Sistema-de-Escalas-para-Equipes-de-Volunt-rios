import { describe, it, expect } from 'vitest';
import { MESSAGE_TEMPLATES, renderMessage, templateById } from '../lib/whatsapp';

describe('mensagens da aba WhatsApp', () => {
  it('troca {nome}, {nome_completo}, {igreja} e {link}', () => {
    const text = renderMessage('Oi {nome} ({nome_completo}) — {igreja} — {link}', {
      name: 'Ana Clara Souza',
      churchName: 'Igreja MEPB',
      appUrl: 'https://app.exemplo.com/',
    });
    expect(text).toBe('Oi Ana (Ana Clara Souza) — Igreja MEPB — https://app.exemplo.com');
  });

  it('sem nome usa "amigo(a)"', () => {
    expect(renderMessage('Olá, {nome}!')).toBe('Olá, amigo(a)!');
  });

  it('boas-vindas tem formatação rica, passos e link do app', () => {
    const text = templateById('welcome').text({
      churchName: 'Igreja MEPB',
      appUrl: 'https://app.exemplo.com',
      signature: 'Equipe MEPB',
    });
    expect(text).toContain('*Bem-vindo(a) à equipe, {nome}!*');
    expect(text).toContain('Igreja MEPB');
    expect(text).toContain('https://app.exemplo.com');
    expect(text).toContain('_Equipe MEPB_');
    expect(text).toMatch(/\{nome\}/); // o marcador continua para o serviço trocar por pessoa
  });

  it('pedido de disponibilidade aponta para a tela certa', () => {
    const text = templateById('availability').text({ churchName: 'MEPB', appUrl: 'https://app.exemplo.com' });
    expect(text).toContain('https://app.exemplo.com/app/disponibilidade');
  });

  it('existem três modelos e todos usam {nome}', () => {
    expect(MESSAGE_TEMPLATES.map((t) => t.id)).toEqual(['welcome', 'availability', 'announcement']);
    for (const tpl of MESSAGE_TEMPLATES) {
      const text = tpl.text({ churchName: 'MEPB', appUrl: 'https://app.exemplo.com' });
      expect(text).toContain('{nome}');
    }
  });
});
