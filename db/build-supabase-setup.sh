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
