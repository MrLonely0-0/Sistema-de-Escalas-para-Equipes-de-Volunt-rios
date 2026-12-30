#!/usr/bin/env bash
# Junta schema.sql + seed.sql em um único arquivo para colar no SQL Editor.
#   bash db/build-supabase-setup.sh
set -euo pipefail
cd "$(dirname "$0")"

{
  echo "-- ============================================================================"
  echo "-- MEPB · Voluntários — SETUP COMPLETO PARA SUPABASE"
  echo "-- ----------------------------------------------------------------------------"
  echo "-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run."
  echo "-- Ele cria as tabelas, políticas, funções, views e os dados iniciais da igreja."
  echo "-- É idempotente: pode rodar de novo sem duplicar nada."
  echo "--"
  echo "-- GERADO por db/build-supabase-setup.sh a partir de schema.sql + seed.sql."
  echo "-- Edite os originais, não este arquivo."
  echo "-- ============================================================================"
  echo
  cat schema.sql
  echo
  echo "-- ============================================================================"
  echo "-- SEED"
  echo "-- ============================================================================"
  echo
  cat seed.sql
} > supabase-setup.sql

echo "Gerado db/supabase-setup.sql ($(wc -l < supabase-setup.sql) linhas)"

# pasta pronta para copiar e colar (ou enviar para o Drive)
mkdir -p para-colar
cp supabase-setup.sql para-colar/01-supabase-setup.sql
cp primeiro-acesso.sql para-colar/02-primeiro-acesso.sql

# módulo do WhatsApp (fila + links com token) extraído do schema, sem duplicar
awk '/>>> WHATSAPP-QUEUE-START/{flag=1; next} /<<< WHATSAPP-QUEUE-END/{flag=0} flag' schema.sql > /tmp/wa-section.sql
{
  echo "-- ============================================================================"
  echo "-- MEPB · Voluntários — FILA DE WHATSAPP + LINKS COM TOKEN"
  echo "-- ----------------------------------------------------------------------------"
  echo "-- Só precisa deste arquivo quem JÁ rodou o 01-supabase-setup.sql antes de"
  echo "-- 29/12/2025 (quem roda o 01 agora já tem tudo). É idempotente: pode rodar"
  echo "-- quantas vezes quiser. Cole no SQL Editor do Supabase e clique em Run."
  echo "--"
  echo "-- Cria: notification_queue, claim_notifications(), wa_token_info(),"
  echo "--       wa_token_confirm() e wa_token_swap()."
  echo "-- GERADO por db/build-supabase-setup.sh (recorte do schema.sql)."
  echo "-- ============================================================================"
  echo
  cat /tmp/wa-section.sql
} > para-colar/04-whatsapp-fila.sql
# conversas do WhatsApp (histórico lido dentro do app)
awk '/>>> WHATSAPP-CHAT-START/{flag=1; next} /<<< WHATSAPP-CHAT-END/{flag=0} flag' schema.sql > /tmp/wa-chat.sql
{
  echo "-- ============================================================================"
  echo "-- MEPB · Voluntários — CONVERSAS DO WHATSAPP DENTRO DO APP"
  echo "-- ----------------------------------------------------------------------------"
  echo "-- Só precisa deste arquivo quem JÁ rodou o 01-supabase-setup.sql antes desta"
  echo "-- versão (quem roda o 01 agora já tem tudo). É idempotente."
  echo "-- Cole no SQL Editor do Supabase e clique em Run."
  echo "--"
  echo "-- Cria: chat_messages (mensagens que entram e saem do número conectado)"
  echo "--       e a política de leitura para ADM Master/ADM."
  echo "-- GERADO por db/build-supabase-setup.sh (recorte do schema.sql)."
  echo "-- ============================================================================"
  echo
  cat /tmp/wa-chat.sql
} > para-colar/05-conversas-whatsapp.sql

# espelho das conversas (lista de conversas / grupos / não lidas) — só o delta
awk '/>>> WHATSAPP-MIRROR-START/{flag=1; next} /<<< WHATSAPP-MIRROR-END/{flag=0} flag' schema.sql > /tmp/wa-mirror.sql
{
  echo "-- ============================================================================"
  echo "-- MEPB · Voluntários — ESPELHO DAS CONVERSAS DO WHATSAPP"
  echo "-- ----------------------------------------------------------------------------"
  echo "-- Só precisa deste arquivo quem já rodou o 05-conversas-whatsapp.sql antes."
  echo "-- Quem roda o 05 agora (ou o 01) já tem tudo. É idempotente."
  echo "--"
  echo "-- Cria: chat_threads (lista de conversas, grupos e não lidas) e as colunas"
  echo "--       is_group/author em chat_messages."
  echo "-- GERADO por db/build-supabase-setup.sh (recorte do schema.sql)."
  echo "-- ============================================================================"
  echo
  cat /tmp/wa-mirror.sql
} > para-colar/06-espelho-whatsapp.sql

echo "Atualizado db/para-colar/ (01-supabase-setup.sql, 02-primeiro-acesso.sql, 04-whatsapp-fila.sql, 05-conversas-whatsapp.sql, 06-espelho-whatsapp.sql)"
