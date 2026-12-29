import { describe, it, expect } from 'vitest';
import { keyLooksSecret } from '../lib/supabase';

/** monta um JWT falso só com o payload que interessa */
const fakeJwt = (payload: Record<string, unknown>) =>
  [
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
    Buffer.from(JSON.stringify(payload)).toString('base64url'),
    'assinatura',
  ].join('.');

describe('chave do Supabase no navegador', () => {
  it('recusa a secret key nova (sb_secret_)', () => {
    expect(keyLooksSecret('sb_secret_UbhV6xyz')).toBe(true);
  });

  it('recusa a legacy service_role', () => {
    expect(keyLooksSecret(fakeJwt({ role: 'service_role' }))).toBe(true);
  });

  it('aceita a publishable key', () => {
    expect(keyLooksSecret('sb_publishable_D0gG66T1e')).toBe(false);
  });

  it('aceita a legacy anon', () => {
    expect(keyLooksSecret(fakeJwt({ role: 'anon' }))).toBe(false);
  });

  it('não quebra com valor vazio ou lixo', () => {
    expect(keyLooksSecret('')).toBe(false);
    expect(keyLooksSecret('qualquer-coisa')).toBe(false);
  });
});
