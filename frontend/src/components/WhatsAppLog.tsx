import React, { useCallback, useEffect, useState } from 'react';
import { CheckCheck, RefreshCw, TriangleAlert } from 'lucide-react';
import { Btn, Card, Chip, SectionTitle } from './ui';
import { useApp } from '../lib/store';
import { supabase } from '../lib/supabase';
import { formatPhone } from '../lib/whatsapp';
import { relativeTime } from '../lib/utils';

interface LogRow {
  id: string;
  phone: string;
  body: string;
  status: 'prepared' | 'sent' | 'delivered' | 'failed';
  created_at: string;
  volunteer_id: string | null;
}

/**
 * Histórico das últimas mensagens que saíram pelo número conectado
 * (tabela `message_log`). Serve para conferir se o lembrete/cobrança saiu.
 */
export const WhatsAppLog: React.FC = () => {
  const { db } = useApp();
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) {
      setRows([]);
      return;
    }
    setBusy(true);
    try {
      const { data, error: err } = await supabase
        .from('message_log')
        .select('id, phone, body, status, created_at, volunteer_id')
        .order('created_at', { ascending: false })
        .limit(8);
      if (err) throw err;
      setRows((data ?? []) as LogRow[]);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar o histórico.');
      setRows([]);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const nameOf = (row: LogRow) =>
    db.volunteers.find((v) => v.id === row.volunteer_id)?.name.split(' ').slice(0, 2).join(' ') ?? '';

  return (
    <Card pad>
      <SectionTitle
        title="Últimas mensagens"
        sub="O que saiu pelo número da igreja"
        action={
          <Btn size="xs" variant="ghost" icon={<RefreshCw size={13} />} disabled={busy} onClick={() => void load()}>
            Atualizar
          </Btn>
        }
      />

      {error && (
        <div className="tiny" style={{ color: 'var(--muted)', fontWeight: 500, lineHeight: 1.6 }}>
          {error}
        </div>
      )}

      {!error && rows && rows.length === 0 && (
        <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6 }}>
          Nenhuma mensagem registrada ainda. Os lembretes aparecem aqui assim que começarem a sair.
        </div>
      )}

      <div className="col gap-8">
        {(rows ?? []).map((row) => (
          <div key={row.id} style={{ borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
            <div className="row between gap-8">
              <span className="tiny strong" style={{ fontSize: 11.5 }}>
                {nameOf(row) ? `${nameOf(row)} · ` : ''}
                {formatPhone(row.phone)}
              </span>
              <span className="row gap-6">
                {row.status === 'failed' ? (
                  <Chip size="sm" style={{ background: 'var(--danger-soft, #fdecec)', color: 'var(--danger)' }}>
                    <TriangleAlert size={11} /> falhou
                  </Chip>
                ) : (
                  <Chip size="sm" tone="mint">
                    <CheckCheck size={11} /> enviada
                  </Chip>
                )}
                <span className="tiny" style={{ fontWeight: 500 }}>
                  {relativeTime(row.created_at)}
                </span>
              </span>
            </div>
            <div
              className="tiny"
              style={{ fontWeight: 500, lineHeight: 1.5, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title={row.body}
            >
              {row.body.replace(/\n+/g, ' · ').slice(0, 90)}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};
