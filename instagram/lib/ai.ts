import Anthropic from '@anthropic-ai/sdk';

/**
 * Integração com o Claude (API da Anthropic). A chave fica só em ANTHROPIC_API_KEY.
 * Três usos: pesquisa de tendências (com busca na web), planejamento de pautas
 * de uma semana e geração de legendas a partir das imagens do post.
 */

const MODEL = 'claude-opus-5-5';
const BETAS: Anthropic.Beta.AnthropicBeta[] = ['server-side-fallback-2026-07-01'];

let client: Anthropic | null = null;
function ai(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('IA não configurada: falta a variável ANTHROPIC_API_KEY na Vercel.');
  client ??= new Anthropic({ timeout: 280_000, maxRetries: 1 });
  return client;
}

export const DEFAULT_BRAND = `A Still é um estúdio de design gráfico e identidade visual em Guanambi, Bahia.
Cria logos, identidades visuais completas, papelaria, embalagens, sinalização e materiais para redes sociais.
Público: donos de pequenos e médios negócios de Guanambi e região (comércio, clínicas e consultórios, escritórios de advocacia e contabilidade, restaurantes, lojas, agro), que muitas vezes ainda não entendem o valor de uma marca bem construída.
Objetivo do Instagram: mostrar autoridade em design, educar sobre o valor da identidade visual e gerar pedidos de orçamento pelo direct/WhatsApp.
Tom de voz: especialista acessível. Autoridade em design, mas próxima e didática; frases curtas; sem jargão excessivo (quando usar um termo técnico, explique); exemplos do dia a dia de negócios locais; chamada para ação leve, nunca agressiva.
Regras: português do Brasil; não inventar clientes, números ou cases; não prometer resultados; respeitar as regras de publicidade da OAB e dos conselhos de saúde ao falar desses segmentos.`;

function textOf(message: Anthropic.Beta.BetaMessage): string {
  return message.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
}

function checkStop(message: Anthropic.Beta.BetaMessage) {
  if (message.stop_reason === 'refusal') {
    throw new Error('A IA recusou este pedido. Tente reformular as observações.');
  }
  if (message.stop_reason === 'max_tokens') {
    throw new Error('A resposta da IA ficou longa demais e foi cortada. Tente de novo.');
  }
}

function friendly(e: unknown): Error {
  if (e instanceof Anthropic.AuthenticationError) return new Error('Chave da Anthropic inválida. Confira ANTHROPIC_API_KEY na Vercel.');
  if (e instanceof Anthropic.PermissionDeniedError) return new Error('A chave da Anthropic não tem permissão para este modelo ou recurso.');
  if (e instanceof Anthropic.RateLimitError) return new Error('Limite de uso da Anthropic atingido. Espere um minuto e tente de novo.');
  if (e instanceof Anthropic.BadRequestError && /credit|billing|balance/i.test(e.message)) {
    return new Error('Sem créditos na conta da Anthropic. Adicione créditos em console.anthropic.com → Billing.');
  }
  if (e instanceof Anthropic.APIConnectionError) return new Error('Não consegui falar com a Anthropic (rede). Tente de novo.');
  if (e instanceof Anthropic.APIError) return new Error(`Erro da IA (${e.status}): ${e.message}`);
  return e instanceof Error ? e : new Error(String(e));
}

// ---------------------------------------------------------------- Pesquisa

export interface Source {
  title: string;
  url: string;
}

export interface Research {
  brief: string;
  sources: Source[];
}

/** Pesquisa tendências do nicho na web e devolve um resumo em texto com as fontes encontradas. */
export async function researchTrends(opts: { brand: string; startDate: string; endDate: string; notes?: string }): Promise<Research> {
  const prompt = `Você é estrategista de conteúdo para Instagram de um estúdio de design.

<marca>
${opts.brand}
</marca>

Período do calendário: ${opts.startDate} a ${opts.endDate}.
${opts.notes ? `Observações do estúdio para esta rodada: ${opts.notes}\n` : ''}
Pesquise na web e me entregue um resumo de pesquisa para basear as pautas desse período:

1. Tendências atuais (últimos 3 meses) de design gráfico, identidade visual, branding, tipografia, cores e embalagem, em portais e perfis de referência do Brasil e de fora.
2. Formatos e temas de conteúdo que estão funcionando no Instagram para estúdios e designers (carrosséis educativos, bastidores, antes e depois, Reels etc.).
3. Datas comemorativas e sazonais do período no Brasil, na Bahia e em Guanambi que um estúdio de design possa aproveitar com bom senso.

Para cada item, explique em 1 a 3 frases o que é, por que importa para o público da Still e cite a URL da fonte. Seja específico (nomes de tendências, exemplos reais) e descarte o que for genérico ou velho. Escreva em português, em texto corrido com tópicos, sem introdução.`;

  try {
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }];
    let message: Anthropic.Beta.BetaMessage | null = null;
    const sources = new Map<string, Source>();

    // A busca roda no servidor da Anthropic; "pause_turn" pede para continuar de onde parou.
    for (let i = 0; i < 4; i++) {
      message = await ai()
        .beta.messages.stream({
          model: MODEL,
          max_tokens: 32000,
          betas: BETAS,
          fallbacks: 'default',
          output_config: { effort: 'medium' },
          tools: [
            {
              type: 'web_search_20260209',
              name: 'web_search',
              max_uses: 8,
              user_location: { type: 'approximate', country: 'BR', region: 'Bahia', city: 'Guanambi', timezone: 'America/Bahia' },
            },
          ],
          messages,
        })
        .finalMessage();

      for (const block of message.content) {
        if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
          for (const r of block.content) {
            if (r.type === 'web_search_result' && !sources.has(r.url)) sources.set(r.url, { title: r.title, url: r.url });
          }
        }
      }
      if (message.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: message.content });
    }

    if (!message) throw new Error('A pesquisa não retornou nada.');
    checkStop(message);
    const brief = textOf(message);
    if (!brief) throw new Error('A pesquisa terminou sem resumo. Tente de novo.');

    // Prioriza as fontes citadas no texto; depois as demais encontradas.
    const all = [...sources.values()];
    const cited = all.filter((s) => brief.includes(s.url));
    const rest = all.filter((s) => !brief.includes(s.url));
    return { brief, sources: [...cited, ...rest].slice(0, 25) };
  } catch (e) {
    throw friendly(e);
  }
}

// ---------------------------------------------------------------- Planejamento

export type IdeaFormat = 'FEED' | 'CAROUSEL' | 'REELS' | 'STORY';

export interface PlannedIdea {
  date: string; // AAAA-MM-DD
  time: string; // HH:MM
  format: IdeaFormat;
  pillar: string;
  title: string;
  hook: string;
  outline: string[];
  visual: string;
  caption: string;
  hashtags: string[];
  trend: string;
  sourceUrls: string[];
  rationale: string;
}

const IDEAS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ideas'],
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['date', 'time', 'format', 'pillar', 'title', 'hook', 'outline', 'visual', 'caption', 'hashtags', 'trend', 'sourceUrls', 'rationale'],
        properties: {
          date: { type: 'string', description: 'Uma das datas indicadas, formato AAAA-MM-DD' },
          time: { type: 'string', description: 'Horário sugerido HH:MM (fuso de Guanambi)' },
          format: { type: 'string', enum: ['FEED', 'CAROUSEL', 'REELS', 'STORY'] },
          pillar: { type: 'string', description: 'Pilar de conteúdo: Educação, Autoridade, Bastidores, Portfólio, Tendência, Data comemorativa ou Conversão' },
          title: { type: 'string', description: 'Título interno curto da pauta' },
          hook: { type: 'string', description: 'Frase de abertura (capa do carrossel ou primeiros segundos do Reels)' },
          outline: { type: 'array', items: { type: 'string' }, description: 'Roteiro: um item por slide (carrossel) ou por cena (Reels); 1 item para feed/story' },
          visual: { type: 'string', description: 'Direção visual para o designer: composição, tipografia, cores, referências' },
          caption: { type: 'string', description: 'Legenda pronta, sem hashtags, com CTA leve. Vazia para STORY' },
          hashtags: { type: 'array', items: { type: 'string' }, description: '5 a 12 hashtags com #, misturando nicho e local' },
          trend: { type: 'string', description: 'Qual tendência ou data da pesquisa inspira a pauta' },
          sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs da pesquisa que embasam a pauta' },
          rationale: { type: 'string', description: 'Por que essa pauta faz sentido para a Still nesta semana (1-2 frases)' },
        },
      },
    },
  },
} as const;

/** Gera as pautas de uma semana (uma por data em `slots`) a partir da pesquisa. */
export async function planWeek(opts: {
  brand: string;
  research: string;
  slots: string[];
  notes?: string;
  avoid: string[];
  liked: string[];
}): Promise<PlannedIdea[]> {
  const prompt = `<marca>
${opts.brand}
</marca>

<pesquisa_de_tendencias>
${opts.research}
</pesquisa_de_tendencias>

${opts.liked.length ? `<pautas_aprovadas_recentes>\n${opts.liked.join('\n')}\n</pautas_aprovadas_recentes>\n` : ''}${opts.avoid.length ? `<pautas_recusadas_recentes>\n${opts.avoid.join('\n')}\n</pautas_recusadas_recentes>\n` : ''}
Crie exatamente ${opts.slots.length} pautas de Instagram para a Still, uma para cada data: ${opts.slots.join(', ')}.
${opts.notes ? `Observações do estúdio: ${opts.notes}\n` : ''}
Regras:
- Baseie cada pauta em algo concreto da pesquisa (cite a URL em sourceUrls quando houver).
- Varie formatos e pilares na semana; priorize carrossel e Reels, que performam melhor para estúdios.
- Não repita temas das pautas aprovadas e fuja do estilo das recusadas.
- Roteiro executável por um designer: para carrossel, 5 a 9 slides com o texto de cada um; para Reels, cenas com o que aparece e o que é dito.
- Legenda no tom de voz da marca, até ~1.200 caracteres, quebras de linha para leitura no celular, sem hashtags (elas vão no campo próprio).
- Horários entre 11:00 e 13:00 ou 18:00 e 20:00.`;

  try {
    const message = await ai()
      .beta.messages.stream({
        model: MODEL,
        max_tokens: 32000,
        betas: BETAS,
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: IDEAS_SCHEMA } },
        messages: [{ role: 'user', content: prompt }],
      })
      .finalMessage();
    checkStop(message);
    const data = JSON.parse(textOf(message)) as { ideas: PlannedIdea[] };
    return data.ideas;
  } catch (e) {
    throw friendly(e);
  }
}

// ---------------------------------------------------------------- Legendas

export interface CaptionOption {
  angle: string;
  caption: string;
  hashtags: string[];
}

const CAPTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['options'],
  properties: {
    options: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['angle', 'caption', 'hashtags'],
        properties: {
          angle: { type: 'string', description: 'Abordagem desta opção em 2-4 palavras (ex.: "Educativa", "Bastidores")' },
          caption: { type: 'string', description: 'Legenda pronta, sem hashtags' },
          hashtags: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
} as const;

/** Gera 3 opções de legenda olhando as imagens do post e as observações. */
export async function writeCaptions(opts: {
  brand: string;
  kind: string;
  imageUrls: string[];
  notes?: string;
  hasVideo: boolean;
}): Promise<CaptionOption[]> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = opts.imageUrls.slice(0, 6).map((url) => ({
    type: 'image' as const,
    source: { type: 'url' as const, url },
  }));
  content.push({
    type: 'text',
    text: `<marca>
${opts.brand}
</marca>

Escreva 3 opções de legenda para um post de Instagram da Still, formato ${opts.kind}.
${opts.imageUrls.length ? `As imagens acima são ${opts.imageUrls.length > 1 ? 'os slides do post, em ordem' : 'a arte do post'}. Descreva e aproveite o que realmente aparece nelas; não invente detalhes.` : ''}
${opts.hasVideo ? 'O post tem vídeo, que você não consegue ver; baseie-se nas observações.' : ''}
${opts.notes ? `Ideia ou rascunho do estúdio: ${opts.notes}` : ''}

Cada opção com uma abordagem diferente (por exemplo: educativa, bastidores/processo, conversão). Tom de voz da marca, frases curtas, quebras de linha para leitura no celular, CTA leve no final, até ~1.000 caracteres, sem hashtags no texto. Hashtags: 5 a 12 por opção, com #, misturando nicho de design e local (Guanambi/Bahia).`,
  });

  try {
    const message = await ai()
      .beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: BETAS,
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: CAPTION_SCHEMA } },
        messages: [{ role: 'user', content }],
      })
      .finalMessage();
    checkStop(message);
    return (JSON.parse(textOf(message)) as { options: CaptionOption[] }).options.slice(0, 3);
  } catch (e) {
    throw friendly(e);
  }
}

// ---------------------------------------------------------------- Análise de anúncios

export interface AdsAnalysis {
  headline: string;
  findings: { title: string; detail: string; tone: 'good' | 'warn' | 'bad' }[];
  actions: { title: string; detail: string; priority: 'alta' | 'média' | 'baixa' }[];
  audience: string;
}

const ADS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'findings', 'actions', 'audience'],
  properties: {
    headline: { type: 'string', description: 'Resumo em uma frase de como os anúncios estão indo' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'detail', 'tone'],
        properties: {
          title: { type: 'string' },
          detail: { type: 'string', description: 'O que os números mostram, citando os valores' },
          tone: { type: 'string', enum: ['good', 'warn', 'bad'] },
        },
      },
    },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'detail', 'priority'],
        properties: {
          title: { type: 'string', description: 'Ação concreta, no imperativo' },
          detail: { type: 'string', description: 'Como fazer no Gerenciador de Anúncios e o efeito esperado' },
          priority: { type: 'string', enum: ['alta', 'média', 'baixa'] },
        },
      },
    },
    audience: { type: 'string', description: 'Público recomendado para os próximos anúncios (idade, gênero, região, posicionamentos)' },
  },
} as const;

/** Lê o relatório de anúncios e devolve diagnóstico e ações para gastar melhor. */
export async function analyzeAds(opts: { brand: string; report: unknown; finance?: unknown }): Promise<AdsAnalysis> {
  const prompt = `<marca>
${opts.brand}
</marca>

<relatorio_de_anuncios_meta>
${JSON.stringify(opts.report)}
</relatorio_de_anuncios_meta>
${opts.finance ? `\n<financas>\n${JSON.stringify(opts.finance)}\n</financas>\n` : ''}
Você é gestor de tráfego pago do estúdio. Analise o relatório acima (valores em reais; "conversations" são conversas iniciadas no direct/WhatsApp, "linkClicks" são cliques no link, "leads" são cadastros).

Entregue:
- headline: uma frase direta sobre o desempenho no período.
- findings: 3 a 6 achados baseados nos números (onde o dinheiro rende e onde está sendo desperdiçado: posicionamentos, idades, gênero, regiões, campanhas, frequência, custo por resultado). Cite os valores.
- actions: 3 a 5 ações práticas para gastar melhor no próximo ciclo, em ordem de prioridade. Explique onde mexer no Gerenciador de Anúncios.
- audience: o público que você recomendaria agora.

Regras: português do Brasil, linguagem simples para quem não é especialista em tráfego, nada de inventar números que não estão no relatório. Se houver pouco volume de dados para concluir algo, diga isso.`;

  try {
    const message = await ai()
      .beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: BETAS,
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: ADS_SCHEMA } },
        messages: [{ role: 'user', content: prompt }],
      })
      .finalMessage();
    checkStop(message);
    return JSON.parse(textOf(message)) as AdsAnalysis;
  } catch (e) {
    throw friendly(e);
  }
}
