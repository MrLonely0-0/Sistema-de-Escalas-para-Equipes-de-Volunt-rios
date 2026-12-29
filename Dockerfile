# =============================================================================
# MEPB · Voluntários — Dockerfile da RAIZ do repositório
# -----------------------------------------------------------------------------
# Existe para o caso de o Render criar um **Web Service com Language Docker e
# Root Directory vazio** (o padrão da tela). Sem este arquivo o build falha com:
#   error: failed to read dockerfile: open Dockerfile: no such file or directory
#
# Ele builda o app do `frontend/` e serve com nginx (SPA + /env.js em runtime).
# O caminho recomendado continua sendo **Static Site** (root `frontend`);
# ver docs/passo-a-passo-render-supabase.md.
# =============================================================================
FROM node:22-alpine AS build
WORKDIR /app

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/docker-entrypoint.d/40-runtime-env.sh /docker-entrypoint.d/40-runtime-env.sh
RUN chmod +x /docker-entrypoint.d/40-runtime-env.sh

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
