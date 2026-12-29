#!/bin/sh
# Gera /env.js com as variáveis do container (Render → Environment Variables).
# Assim o site lê a configuração do Supabase sem precisar de rebuild.
set -e

envjs=/usr/share/nginx/html/env.js

cat > "$envjs" <<ENVEOF
window.__ENV__ = {
  "VITE_SUPABASE_URL": "${VITE_SUPABASE_URL:-}",
  "VITE_SUPABASE_ANON_KEY": "${VITE_SUPABASE_ANON_KEY:-}",
  "VITE_CHURCH_SLUG": "${VITE_CHURCH_SLUG:-mepb}",
  "VITE_WHATSAPP_SERVICE_URL": "${VITE_WHATSAPP_SERVICE_URL:-}"
};
ENVEOF

echo "[env] /env.js gerado (supabase: ${VITE_SUPABASE_URL:-não definido})"
