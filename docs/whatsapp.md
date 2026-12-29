# WhatsApp — como funciona hoje, como automatizar e quanto custa

Existem **dois caminhos** e eles convivem: o app começa no **modo link** (grátis, zero servidor) e pode
evoluir para a **Cloud API oficial da Meta** quando a igreja quiser disparo automático.

| | **Modo link (`wa.me`)** | **Modo WhatsApp Web (QR Code)** | **Modo Cloud API (oficial)** |
| --- | --- | --- |
| Custo | **R$ 0**, para sempre | **R$ 0** (usa o número pareado) | tarifa por mensagem entregue (tabela abaixo) |
| Como envia | abre o WhatsApp do líder com o texto pronto; ele aperta enviar | o serviço `whatsapp/` envia sozinho, 24h antes e no dia | o servidor dispara sozinho |
| Risco | nenhum | **médio** (não oficial — use número secundário) | baixo (número oficial verificado) |
| Precisa de servidor | não | sim (serviço Node, grátis no Render) | sim (Edge Functions no Supabase) |
| Bom para | avisos pontuais | **lembretes automáticos com custo zero** | volume alto e garantia de entrega |

**Recomendação:** ligue a igreja no modo link agora e migre para a Cloud API só quando o volume de avisos
passar de ~20–30 por dia ou quando quiser lembrete automático sem ninguém apertar botão.

---

## 1. Modo link — já está pronto e funcionando

O app monta a mensagem com nome, culto, data, hora, função e assinatura, normaliza o número
(`(81) 99841-2233` → `5581998412233`) e abre `https://wa.me/<numero>?text=...`.

| Tela | Ação |
| --- | --- |
| Escalas / Detalhe do evento | “Avisar no WhatsApp” — lista os escalados com função e horário |
| Disponibilidade | “Cobrar N pendentes” — um clique por pessoa |
| Perfil do voluntário | “Mensagem” |
| Triagem / Acessos | primeiro contato, aprovação, senha temporária |
| Configurações → Automações | número oficial, assinatura, modo (link/cloud) e **teste de envio** |

Código: [`frontend/src/lib/whatsapp.ts`](../frontend/src/lib/whatsapp.ts) e
[`frontend/src/components/WhatsAppSheet.tsx`](../frontend/src/components/WhatsAppSheet.tsx).
Cada envio pode ser registrado em `message_log` com `channel = 'wa_link'` (o modo link também entra no
histórico quando o banco estiver ligado).

---

## 2. WhatsApp Web por QR Code (modo gratuito e automático)

É o modelo escolhido para começar: o ADM Master entra em **Configurações → Integrações → WhatsApp**, lê o
QR Code com o celular da igreja (WhatsApp → Aparelhos conectados) e o app passa a enviar sozinho:

- lembrete **um dia antes** do culto (a partir do horário configurado);
- lembrete **no dia** do culto (opcional);
- aviso de **cancelamento** quando o culto é cancelado.

Como funciona: um serviço Node (`whatsapp/`, biblioteca Baileys) mantém a sessão do WhatsApp Web, lê o estado
do app (`church_state`) e envia as mensagens. A sessão fica no Supabase (`whatsapp_session`), então reiniciar
o serviço não pede QR de novo; cada envio vai para `message_log` e é deduplicado — ninguém recebe duas vezes.

Deploy e variáveis: [`whatsapp/README.md`](../whatsapp/README.md).

> ⚠️ **Risco real:** Baileys não é a API oficial. Se o número for usado para disparos em massa, a Meta pode
> bloquear. Use um **chip secundário** da igreja e mantenha o uso humano (1 lembrete por culto). O número
> principal de atendimento continua no WhatsApp normal.

---

## 3. Cloud API oficial — o que é preciso

1. **Meta Business** (grátis) em <https://business.facebook.com> com o CNPJ ou documento da igreja.
2. **App no Meta for Developers** → produto *WhatsApp* → uma **conta WhatsApp Business (WABA)**.
3. **Número exclusivo** para o app. Pode ser um chip novo (R$ 20) ou um número fixo virtual. Se o número já
   estiver no WhatsApp comum, ele precisa ser migrado — o histórico do celular não vai junto.
4. **Verificação do negócio** (documento da igreja) — libera limites maiores e o nome verificado.
5. **Templates aprovados** (pt-BR, categoria **utility**) para tudo que sai fora da janela de 24h.
6. **Token permanente** de System User (não use o token temporário de 24h em produção).

### Templates sugeridos

```
escala_publicada     Olá, {{1}}! Você está na escala de {{2}} em {{3}} às {{4}}.
                     Função: {{5}}. Confirme sua presença no app.

lembrete_24h         Olá, {{1}}! Amanhã você serve em {{2}} às {{3}}.
                     Função: {{4}}. Chegue 40 minutos antes. 🙏

disponibilidade      Olá, {{1}}! Já abriu a disponibilidade de {{2}}.
                     Leva 2 minutos no app: {{3}}

troca_pendente       Olá, {{1}}! {{2}} pediu troca no culto de {{3}}.
                     Veja no app e responda quando puder.
```

> Regra prática da Meta: fora da janela de 24h desde a última mensagem do voluntário, **só template
> aprovado**. Dentro da janela, texto livre funciona.

---

## 4. Código pronto neste repositório

| Arquivo | O que faz |
| --- | --- |
| [`supabase/functions/whatsapp-send/index.ts`](../supabase/functions/whatsapp-send/index.ts) | envia texto/template, valida se quem chamou é líder+ da igreja, grava em `message_log` |
| [`supabase/functions/whatsapp-webhook/index.ts`](../supabase/functions/whatsapp-webhook/index.ts) | status (sent/delivered/failed), mensagens recebidas e verificação `hub.challenge` |
| [`supabase/functions/reminders/index.ts`](../supabase/functions/reminders/index.ts) | cron diário: lembrete 24h para quem está escalado, sem duplicar |
| [`supabase/README.md`](../supabase/README.md) | deploy, secrets, cron e testes com `curl` |

Deploy em três comandos:

```bash
supabase functions deploy whatsapp-send
supabase functions deploy whatsapp-webhook --no-verify-jwt
supabase functions deploy reminders --no-verify-jwt
```

O token da Meta fica **só** nos secrets do Supabase — nunca no frontend.

No app, o líder continua usando a mesma bandeja de envio: se `whatsapp_mode = 'cloud'`, o botão “enviar”
chama a função; se for `link`, abre o `wa.me`. Nada muda na operação da equipe.

---

## 5. Quanto custa (tarifa Brasil, vigente desde 01/10/2026)

A Meta cobra **por mensagem entregue**, por categoria e por país do destinatário:

| Categoria | Preço (BRL) | Observação |
| --- | --- | --- |
| **Utility** (lembrete de escala, confirmação) | **R$ 0,0350** | dentro ou fora da janela de 24h |
| **Marketing** (convite, divulgação) | R$ 0,3217 | sem desconto por volume |
| **Authentication** (código de login) | R$ 0,0350 | — |
| **Service** (resposta a quem escreveu) | R$ 0,0350 | **1.000 grátis por número/mês**, depois cobra |
| Reação/emoji e janela de anúncio “clique para WhatsApp” | R$ 0 | — |

Contas são cobradas em BRL se o país de faturamento for o Brasil. Só mensagens **entregues** contam.

**Na prática, para a MEPB** (≈ 150 voluntários, 1 lembrete por culto, 3 cultos/semana):

```
3 cultos × ~25 escalados × 4 semanas ≈ 300 mensagens utility/mês
300 × R$ 0,035 ≈ R$ 10,50 por mês
```

Continua barato — mas **não é zero**. Por isso o modo link existe: em avisos manuais o custo real é R$ 0.

---

## 6. Alternativas (e por que não)

| Solução | Custo | Risco | Quando faz sentido |
| --- | --- | --- | --- |
| **Link wa.me** | R$ 0 | nenhum | avisos manuais |
| **WhatsApp Web (QR/Baileys)** | R$ 0 + hospedagem grátis | médio (não oficial) | lembretes automáticos sem custo |
| **Cloud API (Meta direto)** | R$ 0,035/msg utility | baixo | volume alto, garantia de entrega |
| **Twilio / 360dialog / Gupshup** (BSPs) | US$ 0,005–0,01 + tarifa Meta | baixo | quando quiser suporte e painel prontos |
| **Evolution API / Baileys / Z-API** (não oficiais) | R$ 0 + hospedagem | **alto**: viola os termos e o número pode ser banido sem aviso | nunca no número oficial da igreja |

O risco de banir o número que a igreja usa para falar com todo mundo não compensa a economia de R$ 10/mês.

---

## 7. Boas práticas (LGPD + convivência)

- **Opt-in:** só envie para quem deixou o WhatsApp no cadastro e aceitou o termo.
- **Horário:** 8h–20h; nada depois do culto da noite.
- **Frequência:** 1 lembrete por evento + 1 cobrança de disponibilidade por mês, no máximo.
- **Assinatura:** o campo de Configurações entra no fim de cada mensagem.
- **Quem não tem WhatsApp:** o app mostra “sem WhatsApp” e a liderança liga ou usa o app.
- **Histórico:** no modo cloud tudo fica em `message_log` (quem, quando, status, erro). Isso também é prova
  de consentimento.
- **Sem spam de marketing:** convites e avisos institucionais, quando muito, 1 por mês — fora do fluxo de
  escala.

---

## 8. Checklist para ligar o modo automático

- [ ] número exclusivo da igreja separado do celular pessoal
- [ ] Meta Business verificada + app com produto WhatsApp
- [ ] templates `utility` aprovados em pt-BR (`lembrete_24h`, `escala_publicada`, `disponibilidade`)
- [ ] `WA_TOKEN`, `WA_PHONE_ID`, `WA_APP_SECRET`, `WA_VERIFY_TOKEN` nos secrets do Supabase
- [ ] webhook apontando para `.../functions/v1/whatsapp-webhook` e verificado (GET `hub.challenge`)
- [ ] cron diário do `reminders` com `x-cron-secret`
- [ ] `whatsapp_mode = 'cloud'` em `churches` (ou em Configurações → WhatsApp)
- [ ] teste com 2 voluntários antes de avisar a igreja toda
- [ ] conferir o consumo em **WhatsApp Manager → Insights de cobrança**
