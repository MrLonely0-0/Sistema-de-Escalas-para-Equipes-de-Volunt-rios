# =============================================================================
# App MEPB · Voluntários — imagem do site (build Vite + nginx)
# -----------------------------------------------------------------------------
# Usada quando o Render é configurado como **Web Service / Docker**.
# Se puder, prefira **Static Site** (não dorme, build mais rápido, sem imagem).
#
# As variáveis do Supabase podem ser definidas no painel do Render e são
# injetadas em tempo de execução em /env.js — não precisa rebuildar a imagem.
# =============================================================================
FROM node:22-alpine AS build
WORKDIR /app

# dependências (usa o lockfile para builds reproduzíveis)
COPY package.json package-lock.json ./
RUN npm ci

# código e build
COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine

# site
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

# ambiente em tempo de execução
COPY docker-entrypoint.d/40-runtime-env.sh /docker-entrypoint.d/40-runtime-env.sh
RUN chmod +x /docker-entrypoint.d/40-runtime-env.sh

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
