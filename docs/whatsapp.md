# WhatsApp sem custo — como está hoje e como evoluir

O app **já envia mensagens hoje, de graça**, sem servidor e sem API paga: ele monta o texto e abre o WhatsApp
do próprio aparelho com a mensagem pronta (`https://wa.me/<numero>?text=...`). É o modo `link`.

Isso resolve a operação real da igreja: a liderança clica, o WhatsApp abre na conversa certa com o texto
escrito, e é só apertar enviar. Nada é disparado automaticamente — logo, **zero risco de bloqueio** e
**zero custo**.

---

## 1. Onde isso aparece no app

| Tela | Ação | O que acontece |
| --- | --- | --- |
| Disciplina/Disponibilidade | “Cobrar N pendentes” | abre uma lista com cada voluntário que não respondeu; um clique por pessoa |
| Detalhe do evento | “Avisar no WhatsApp” (após publicar) | lista os escalados com função e horário já preenchidos |
| Perfil do voluntário | botão “Mensagem” | abre a conversa individual |
| Triagem | “Conversar” | primeiro contato com quem se cadastrou |
| Configurações → Acessos | aprovar acesso / gerar senha | envia a senha temporária no WhatsApp |
| Configurações → WhatsApp | número oficial, assinatura, modo | configuração global |

Código: [`frontend/src/lib/whatsapp.ts`](../frontend/src/lib/whatsapp.ts) (montagem das mensagens e links) e
[`frontend/src/components/WhatsAppSheet.tsx`](../frontend/src/components/WhatsAppSheet.tsx) (a bandeja de envio).

### Número oficial

Em **Configurações → Automações → WhatsApp** cole o número no formato `DDI + DDD + número`, só dígitos:

```
5581999999999     → 55 (Brasil) + 81 (DDD) + 999999999
```

O app normaliza automaticamente o que estiver no cadastro do voluntário (`(81) 99841-2233` vira
`5581998412233`), então não é preciso reformatar a base.

---

## 2. Quando vale sair do link (e para onde ir)

| Solução | Custo | Automático? | Risco | Quando usar |
| --- | --- | --- | --- | --- |
| **Link wa.me** (atual) | R$ 0 | não (1 clique) | nenhum | agora, com até ~100 avisos/dia |
| **WhatsApp Cloud API** (oficial Meta) | R$ 0 até a cota mensal de conversas de serviço | sim | baixo (oficial) | lembretes 24h, confirmações, muitas mensagens |
| **Evolution API / Baileys** (não oficial) | R$ 0 + hospedagem | sim | **alto** (número pode ser banido) | testes internos, nunca para produção da igreja |

### 2.1 Cloud API oficial — o caminho recomendado para automatizar

Requisitos:

1. **Meta Business** (grátis) + **WhatsApp Business Platform**.
2. Um número que **não esteja em uso no WhatsApp comum** (o número da igreja que só atende já serve; se for
   o mesmo do celular da secretaria, precisa migrar).
3. Verificação do negócio (CNPJ ou documento da igreja).
4. **Templates aprovados** para mensagens que saem fora da janela de 24h — exatamente o caso de “lembrete
   do culto”.

Templates sugeridos (pt-BR, categoria *utility*):

```
escala_publicada
  Olá, {{1}}! Você está na escala de {{2}} em {{3}} às {{4}}.
  Função: {{5}}. Confirme sua presença no app.

lembrete_24h
  Olá, {{1}}! Amanhã você serve em {{2}} às {{3}}. Chegue 40 minutos antes.

disponibilidade_pendente
  Olá, {{1}}! Ainda não recebemos sua disponibilidade de {{2}}. Leva 2 minutos no app.
```

Envio (exemplo de endpoint que você pode subir no Render/Fly/Cloudflare Workers):

```ts
// POST /api/whatsapp/send
const res = await fetch(
  `https://graph.facebook.com/v20.0/${process.env.WA_PHONE_ID}/messages`,
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WA_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalizarE164(phone),           // 5581999999999
      type: 'template',
      template: {
        name: 'lembrete_24h',
        language: { code: 'pt_BR' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: nome }, { type: 'text', text: evento }, { type: 'text', text: hora }] }],
      },
    }),
  },
);
```

Depois, grave o retorno em `message_log` (`channel = 'wa_cloud'`, `provider_id`, `status`).
O token da Meta fica **somente no servidor** — nunca no frontend.

Webhook de status (para marcar entregue/lido):

```ts
// POST /api/whatsapp/webhook  → valide X-Hub-Signature-256 com o app secret
const { entry } = await req.json();
for (const e of entry ?? []) {
  for (const s of e.changes?.[0]?.value?.statuses ?? []) {
    await db.from('message_log').update({ status: s.status }).eq('provider_id', s.id);
  }
}
```

### 2.2 Por que não Baileys/Evolution API

São bibliotecas não oficiais que automatizam o WhatsApp Web. Funcionam, mas violam os termos da Meta:
o número pode ser **bloqueado sem aviso** — inclusive o número que a igreja usa para falar com todo mundo.
Para uma igreja, o risco não compensa a economia.

---

## 3. Boas práticas (LGPD + convivência)

- **Opt-in:** só envie para quem aceitou o termo e deixou o WhatsApp no cadastro (o formulário já pede).
- **Horário:** 8h às 20h, nunca depois do culto da noite.
- **Frequência:** no máximo 1 lembrete por evento + 1 cobrança de disponibilidade por mês.
- **Sempre assine:** o campo “assinatura” em Configurações entra no fim de toda mensagem.
- **Quem não tem WhatsApp:** o app mostra “sem WhatsApp cadastrado” e a liderança liga/usa o app.
- **Registre:** no modo Cloud, todo envio fica em `message_log` — útil para auditar e para provar consentimento.

---

## 4. Checklist para ligar o modo automático

- [ ] número exclusivo da igreja separado do celular pessoal
- [ ] Meta Business verificada e app WhatsApp criado
- [ ] templates `utility` aprovados em pt-BR
- [ ] API no Render/Fly com `WA_TOKEN` e `WA_PHONE_ID` em variáveis de ambiente
- [ ] `VITE_WHATSAPP_MODE=cloud` e `VITE_WHATSAPP_API_URL` no frontend
- [ ] webhook validado e `message_log` recebendo status
- [ ] teste real com 2 voluntários antes de avisar a igreja toda
