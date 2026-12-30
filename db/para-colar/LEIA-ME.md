# 📁 SQL para copiar e colar — MEPB · Voluntários

Esta pasta tem **tudo o que você cola no Supabase**, na ordem. Não precisa montar nada.

| Ordem | Arquivo | Onde colar | O que faz |
| :---: | :--- | :--- | :--- |
| **1** | `01-supabase-setup.sql` | Supabase → **SQL Editor** → New query | Cria tabelas, políticas (RLS), funções, views, bucket de fotos e os dados iniciais da igreja `mepb` |
| **2** | `02-primeiro-acesso.sql` | Supabase → **SQL Editor** → New query | Vincula a conta **ve445360@gmail.com** como **ADM Master** |
| 3 | `04-whatsapp-fila.sql` | Supabase → **SQL Editor** → New query | **Só para bancos antigos**: cria a fila de WhatsApp e os links de confirmar/troca. Quem roda o `01` agora já tem isso |
| 4 | `05-conversas-whatsapp.sql` | Supabase → **SQL Editor** → New query | **Só para bancos antigos**: cria `chat_messages`, a tabela das mensagens das **conversas dentro do app** (aba WhatsApp → Conversas). Quem roda o `01` agora já tem isso |
| 5 | `06-espelho-whatsapp.sql` | Supabase → **SQL Editor** → New query | **Só para quem já rodou o `05` antes desta versão**: cria `chat_threads` (lista de conversas, grupos e não lidas) e as colunas de grupo em `chat_messages` |

## Antes do arquivo 2

Crie a conta no Supabase: **Authentication → Users → Add user → Create new user**

- **Email:** `ve445360@gmail.com`
- **Password:** a sua senha (mínimo 8 caracteres). Sugestão: `Mepb#2027`
- Marque **Auto Confirm User** ✅ (sem isso o login não funciona)

Só depois disso rode o `02-primeiro-acesso.sql`.

## Como colar

1. Abra o arquivo (aqui no Drive: **abrir com → Editor de texto**; ou baixe e abra no Bloco de Notas).
2. `Ctrl + A` → `Ctrl + C`.
3. No Supabase, aba **SQL Editor** → **New query** → clique no editor → `Ctrl + V`.
4. Clique em **Run** (ou `Ctrl + Enter`).
5. Espere aparecer **Success. No rows returned** — é o esperado. ✅

> Os dois arquivos podem ser rodados de novo sem duplicar nada (são idempotentes).

## Depois do banco

Siga o **passo a passo do Render** no arquivo `PASSO-A-PASSO-RENDER-E-SUPABASE.md` desta pasta.

## Observações

- Estes arquivos são gerados a partir de `db/schema.sql` + `db/seed.sql` do repositório (`bash db/build-supabase-setup.sh`). Se o schema mudar, a pasta é regenerada — não edite aqui.
- **Nunca** cole a `service_role key` no frontend. Ela só aparece no serviço de WhatsApp do Render.
