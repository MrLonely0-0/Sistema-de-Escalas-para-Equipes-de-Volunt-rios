import React from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** tela compacta (dentro do painel, sem ocupar a página toda) */
  compact?: boolean;
}

interface State {
  error: Error | null;
}

/**
 * Evita a "tela branca": se um componente quebrar, aparece um cartão com o
 * motivo e um botão para recarregar. No painel ele é usado por rota (com `key`
 * no pathname), então um erro numa tela não derruba o menu nem as outras.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // fica no console para o suporte (e para o log do navegador do usuário)
    console.error('[MEPB] tela com erro:', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const reload = () => window.location.reload();

    return (
      <div
        className={this.props.compact ? 'card pad' : ''}
        style={
          this.props.compact
            ? { margin: 24 }
            : { minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }
        }
      >
        <div style={{ maxWidth: 520, textAlign: 'center' }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              margin: '0 auto 12px',
              display: 'grid',
              placeItems: 'center',
              background: 'var(--gold-050, #fbf4e4)',
              color: 'var(--gold-ink, #6b5320)',
            }}
          >
            <TriangleAlert size={22} />
          </div>
          <div className="strong" style={{ fontSize: 16 }}>
            Esta tela não carregou
          </div>
          <p className="sub" style={{ fontSize: 12.5, lineHeight: 1.65, marginTop: 6 }}>
            Costuma acontecer depois de uma atualização do app (o navegador guardou uma versão antiga). Recarregue para
            continuar — seus dados estão salvos no banco.
          </p>
          <div className="row gap-8 mt-12" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={reload}>
              <RefreshCw size={15} /> Recarregar
            </button>
            <button
              className="btn btn-outline"
              onClick={async () => {
                try {
                  if ('caches' in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  }
                } catch {
                  /* sem cache para limpar */
                }
                window.location.reload();
              }}
            >
              Limpar cache e recarregar
            </button>
          </div>
          <div className="tiny mt-12" style={{ fontWeight: 500, color: 'var(--muted)' }}>
            Detalhe técnico: {error.message || String(error)}
          </div>
        </div>
      </div>
    );
  }
}
