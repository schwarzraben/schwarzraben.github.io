# Painel Instagram: agendamento e publicação automática

Você sobe fotos e vídeos, escreve a legenda e escolhe a data. O sistema publica sozinho no Instagram pela API oficial da Meta. A senha da conta do Instagram **nunca** é usada: o acesso é feito por um token gerado na Meta e guardado só nas variáveis de ambiente da Vercel.

## O que faz

Seções: **Início** (resumo), **Posts**, **Calendário** (mês inteiro), **Pautas IA**, **Anúncios** (posicionamentos, idades, gênero, regiões, campanhas e diagnóstico da IA) e **Finanças** (gasto da Meta por plataforma, entradas e saídas, orçamento e retorno).


- **Formatos:** Feed (foto), Carrossel (2 a 10 fotos/vídeos), Reels e Story.
- **Fila:** rascunho → agendado → publicando → publicado (ou falhou, com o motivo).
- **Publicar agora** ou **agendar** para data e hora.
- Fotos convertidas para JPEG automaticamente (exigência da API) e redimensionadas para até 1440 px.
- Avisos de proporção, contador de legenda (2.200 caracteres) e de hashtags (30).
- Mostra seguidores e a cota de publicações da Meta (100 a cada 24 h).
- **Erros temporários** da Meta são retentados até 4 vezes; erros definitivos aparecem na aba **Falhas** com botão **Tentar de novo**.
- **Não publica duas vezes:** cada passo é salvo, então uma execução interrompida continua de onde parou.

## Arquitetura

| Parte | Onde fica |
|---|---|
| Painel (HTML/JS) | `public/` + `web/app.js` (compilado com esbuild) |
| API | `api/*.ts` (Vercel Functions) |
| Mídias | Vercel Blob (público, porque o Instagram baixa a mídia por URL) |
| Fila e posts | Upstash Redis (Vercel Marketplace) |
| Agendador | Vercel Schedule `instagram-publisher`, a cada 15 min, que chama a função privada `api/publish` |

## Configuração (uma vez só)

### 1. Meta: criar o app e o token

Pré-requisito: conta do Instagram **Comercial ou Criador**, ligada a uma **Página do Facebook**, dentro de um **Portfólio empresarial** (business.facebook.com).

1. Em <https://developers.facebook.com/apps>, crie um app do tipo **Empresa** e adicione o produto **Instagram** (opção *API com login do Facebook*).
2. Em **Configurações do negócio → Usuários do sistema**, crie um usuário do sistema **Admin**, atribua a ele o app, a Página e a conta do Instagram, e clique em **Gerar token** com estas permissões:
   - `instagram_basic`
   - `instagram_content_publish`
   - `pages_show_list`
   - `pages_read_engagement`
   - `business_management`

   Escolha validade **Nunca expira**. Esse é o `META_ACCESS_TOKEN`. Não cole esse token em chat, e-mail ou código.
3. Descubra o ID da conta do Instagram no [Explorador da Graph API](https://developers.facebook.com/tools/explorer/), usando o token acima:
   ```
   GET me/accounts?fields=name,instagram_business_account
   ```
   O número em `instagram_business_account.id` é o `IG_USER_ID`.
4. Enquanto o app estiver em **modo de desenvolvimento**, ele só publica nas contas de quem tem função no app (você). Isso basta para uso próprio. Para modo **Ao vivo**, a Meta pede verificação da empresa e **Análise do app** para `instagram_content_publish`.

### 2. Vercel: projeto, armazenamento e variáveis

1. **Add New → Project**, importe o repositório `schwarzraben/schwarzraben.github.io` e defina **Root Directory = `instagram`**.
2. Em **Storage**, crie e conecte ao projeto:
   - um **Blob store** com acesso **Public** (cria `BLOB_READ_WRITE_TOKEN`);
   - um **Upstash Redis** pelo Marketplace (cria `KV_REST_API_URL` e `KV_REST_API_TOKEN`).
3. Em **Settings → Environment Variables** (Production), adicione:

   | Variável | Valor |
   |---|---|
   | `ADMIN_PASSWORD` | senha longa para entrar no painel |
   | `SESSION_SECRET` | texto aleatório com 32+ caracteres (ex.: `openssl rand -base64 48`) |
   | `META_ACCESS_TOKEN` | token do passo 1.2 (marque como **Sensitive**) |
   | `IG_USER_ID` | ID do passo 1.3 |
   | `GRAPH_API_VERSION` | opcional; padrão `v23.0` |
   | `META_AD_ACCOUNT_ID` | ID da conta de anúncios (só os números) — libera as abas Anúncios e Finanças |
   | `ANTHROPIC_API_KEY` | chave da API da Anthropic — libera pautas, legendas e análise de anúncios com IA |

   Para Anúncios/Finanças, o token da Meta precisa também da permissão `ads_read` e a conta de anúncios precisa estar atribuída ao Usuário do sistema.

4. Faça o deploy. Em **Project → Schedules**, o `instagram-publisher` deve aparecer ativo. Use **Run Schedule** para testar na hora.

### 3. Testar

1. Abra a URL do projeto, entre com `ADMIN_PASSWORD` e confira se o `@usuario` aparece no topo. Se aparecer erro, o token ou o `IG_USER_ID` está errado.
2. Crie um post de Feed com uma foto e clique em **Publicar agora**.

## Limites que vêm da Meta ou da Vercel

- **Horário:** no plano Hobby da Vercel, o agendador roda a cada 15 min com até 15 min de variação, então o post pode sair até ~30 min depois do horário marcado. No plano Pro, dá para mudar o `schedule` no `vercel.json` para `* * * * *` (a cada minuto) e colocar `"jitter": 1`.
- **Vídeos** podem levar minutos para o Instagram processar; o post fica em *Publicando…* e sai na rodada seguinte.
- **Não dá pela API:** marcar produtos, música licenciada do Instagram, filtros, enquetes e figurinhas em Stories.
- **Proporção:** fotos do feed precisam estar entre 4:5 e 1,91:1, senão a Meta recusa.

## Desenvolvimento

```bash
npm install
npm run build      # compila web/app.js → public/app.js
npm run typecheck
npx vercel dev     # roda local (precisa das variáveis em .env.local)
```

## Próximos passos

Anúncios (impulsionar posts / campanhas via Marketing API) e legendas geradas por IA. O agendador e a fila já servem de base para as duas coisas.
