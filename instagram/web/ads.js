// Seção Anúncios: onde os anúncios passam, para quem e quanto custa cada resultado.
import { $, api, el, mount, iconEl, spinnerText, money, int, compactNum, pct, fmtDate } from './lib.js';
import { hbars, vbars, share, platformColor } from './charts.js';

const PERIODS = [
  ['last_7d', '7 dias'], ['last_14d', '14 dias'], ['last_30d', '30 dias'], ['last_90d', '90 dias'], ['this_month', 'Este mês'], ['last_month', 'Mês passado'],
];
const METRICS = {
  spend: { label: 'Investimento', fmt: (v) => money(v), get: (r) => r.spend },
  reach: { label: 'Alcance', fmt: (v) => compactNum(v), get: (r) => r.reach },
  linkClicks: { label: 'Cliques no link', fmt: (v) => int(v), get: (r) => r.linkClicks },
  cpc: { label: 'Custo por clique', fmt: (v) => money(v), get: (r) => (r.linkClicks ? r.spend / r.linkClicks : 0) },
};
const ui = { period: 'last_30d', metric: 'spend', data: null, analysis: null, loading: false };

async function load() {
  const root = $('ads');
  ui.loading = true;
  mount(root, header(), el('div', { class: 'grid four' }, [1, 2, 3, 4].map(() => el('div', { class: 'skeleton' }))));
  try {
    ui.data = await api(`/api/ads?period=${ui.period}`);
  } catch (err) {
    ui.data = { error: err.message };
  }
  ui.loading = false;
  render();
}

function header() {
  return el('div', { class: 'section-head' },
    el('div', { class: 'pills', role: 'tablist', 'aria-label': 'Período' },
      PERIODS.map(([v, l]) => el('button', { role: 'tab', 'aria-selected': String(ui.period === v), text: l, onclick: () => { ui.period = v; ui.analysis = null; load(); } })),
    ),
    ui.data?.report ? el('span', { class: 'hint', text: `${fmtDate(ui.data.report.since)} a ${fmtDate(ui.data.report.until)} · atualizado a cada 10 min` }) : null,
  );
}

function render() {
  const root = $('ads');
  const d = ui.data;
  if (!d) return;
  if (d.error) {
    mount(root, header(), el('div', { class: 'notice warnbox' }, el('span', { class: 'chip-icon' }, iconEl('alert')), el('div', {}, el('b', { text: 'Não consegui ler os anúncios' }), el('p', { class: 'small', text: d.error }))));
    return;
  }
  if (!d.connected) {
    mount(root, setupCard(d.reason));
    return;
  }
  const r = d.report;
  const t = r.totals;
  const cur = d.account.currency;
  const m = (v) => money(v, cur);
  const results = t.conversations || t.leads || t.linkClicks;
  const resultLabel = t.conversations ? 'conversa' : t.leads ? 'cadastro' : 'clique no link';
  const metric = METRICS[ui.metric];

  if (!t.spend && !t.impressions) {
    mount(root, header(), el('div', { class: 'card empty' },
      el('span', { class: 'chip-icon' }, iconEl('ads')),
      el('b', { text: 'Nenhum anúncio rodou nesse período' }),
      el('span', { class: 'small', text: 'Escolha um período maior ou crie uma campanha no Gerenciador de Anúncios.' }),
    ));
    return;
  }

  const breakdown = (rows, color) => hbars(
    rows.map((row) => ({
      label: row.label,
      value: metric.get(row),
      color: color?.(row),
      tip: `${row.label}\nInvestido: ${m(row.spend)}\nAlcance: ${int(row.reach)}\nCliques no link: ${int(row.linkClicks)}${row.conversations ? `\nConversas: ${int(row.conversations)}` : ''}\nCTR: ${pct(row.ctr, 2)}`,
    })),
    { format: metric.fmt },
  );

  mount(root, 
    header(),
    el('div', { class: 'grid four' },
      el('div', { class: 'card hero stat' },
        el('span', { class: 'label' }, el('span', { class: 'chip-icon' }, iconEl('coin')), 'Investido'),
        el('span', { class: 'value', text: m(t.spend) }),
        el('span', { class: 'sub', text: `${m(r.daily.length ? t.spend / r.daily.length : 0)} por dia em média` }),
      ),
      kpi('Pessoas alcançadas', compactNum(t.reach), 'users', `Frequência ${t.frequency.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}× · ${compactNum(t.impressions)} impressões`),
      kpi('Cliques no link', int(t.linkClicks), 'cursor', `CTR ${pct(t.ctr, 2)} · ${m(t.linkClicks ? t.spend / t.linkClicks : 0)} por clique`),
      el('div', { class: 'card limecard stat' },
        el('span', { class: 'label' }, el('span', { class: 'chip-icon', style: 'background:var(--ink);color:var(--lime)' }, iconEl(t.conversations ? 'chat' : 'target')), `Custo por ${resultLabel}`),
        el('span', { class: 'value', text: results ? m(t.spend / results) : '—' }),
        el('span', { class: 'sub muted', text: `${int(results)} ${resultLabel}${results === 1 ? '' : 's'}${t.conversations ? ' no direct/WhatsApp' : ''}` }),
      ),
    ),
    analysisCard(),
    el('div', { class: 'card chart-card' },
      el('div', { class: 'spread' }, el('h3', { text: 'Investimento por dia' }), el('span', { class: 'hint', text: m(t.spend) })),
      vbars(r.daily.map((x) => ({
        label: x.date.slice(8, 10),
        value: x.spend,
        tip: `${fmtDate(x.date)}\nInvestido: ${m(x.spend)}\nAlcance: ${int(x.reach)}\nCliques: ${int(x.linkClicks)}`,
      })), { format: (v) => m(v), labelEvery: r.daily.length > 16 ? 3 : 1 }),
    ),
    el('div', { class: 'section-head', style: 'margin-top:6px' },
      el('h2', { text: 'Onde e para quem os anúncios passam' }),
      el('div', { class: 'pills', role: 'tablist', 'aria-label': 'Métrica dos gráficos' },
        Object.entries(METRICS).map(([k, v]) => el('button', { role: 'tab', 'aria-selected': String(ui.metric === k), text: v.label, onclick: () => { ui.metric = k; render(); } })),
      ),
    ),
    el('div', { class: 'grid two' },
      el('div', { class: 'card chart-card' },
        el('h3', { text: 'Plataformas' }),
        share(r.platforms.map((p) => ({ label: p.label, value: metric.get(p), color: platformColor(p.label) })), { format: metric.fmt }),
      ),
      el('div', { class: 'card chart-card' },
        el('h3', { text: 'Gênero' }),
        share(r.genders.map((g, i) => ({ label: g.label, value: metric.get(g), color: ['var(--s2)', 'var(--s3)', 'var(--muted)'][i] || 'var(--muted)' })), { format: metric.fmt }),
      ),
      el('div', { class: 'card chart-card' },
        el('div', { class: 'spread' }, el('h3', { text: 'Posicionamentos' }), el('span', { class: 'hint', text: 'Feed, Stories, Reels…' })),
        breakdown(r.positions.slice(0, 10), (row) => platformColor(row.label.split(' · ')[0])),
      ),
      el('div', { class: 'card chart-card' },
        el('h3', { text: 'Faixa de idade' }),
        breakdown(r.ages),
      ),
      el('div', { class: 'card chart-card' },
        el('h3', { text: 'Regiões' }),
        breakdown(r.regions.slice(0, 8)),
      ),
      el('div', { class: 'card chart-card' },
        el('h3', { text: 'Conta de anúncios' }),
        el('div', { class: 'list' },
          info('Nome', d.account.name),
          info('Total gasto desde o início', m(d.account.amountSpent)),
          info('Saldo / valor a pagar', m(d.account.balance)),
          info('Limite de gastos', d.account.spendCap ? m(d.account.spendCap) : 'Sem limite'),
          info('Situação', d.account.status === 1 ? 'Ativa' : d.account.status === 2 ? 'Desativada' : d.account.status === 3 ? 'Pagamento pendente' : `Código ${d.account.status}`),
        ),
      ),
    ),
    el('div', { class: 'card chart-card' },
      el('h3', { text: 'Campanhas' }),
      r.campaigns.length
        ? el('div', { class: 'table-wrap' }, el('table', { class: 'data' },
          el('thead', {}, el('tr', {}, ['Campanha', 'Investido', 'Alcance', 'Cliques', 'CTR', 'Custo/clique', 'Conversas'].map((h) => el('th', { text: h })))),
          el('tbody', {}, r.campaigns.map((c) => el('tr', {},
            el('td', { text: c.label }),
            el('td', { text: m(c.spend) }),
            el('td', { text: int(c.reach) }),
            el('td', { text: int(c.linkClicks) }),
            el('td', { text: pct(c.ctr, 2) }),
            el('td', { text: c.linkClicks ? m(c.spend / c.linkClicks) : '—' }),
            el('td', { text: c.conversations ? int(c.conversations) : '—' }),
          ))),
        ))
        : el('p', { class: 'muted', text: 'Sem campanhas no período.' }),
    ),
  );
}

function kpi(label, value, iconName, sub) {
  return el('div', { class: 'card stat' },
    el('span', { class: 'label' }, el('span', { class: 'chip-icon' }, iconEl(iconName)), label),
    el('span', { class: 'value', text: value }),
    el('span', { class: 'sub', text: sub }),
  );
}

function info(label, value) {
  return el('div', { class: 'list-item' }, el('div', { class: 'grow' }, el('span', { text: label }), el('b', { text: value })));
}

function analysisCard() {
  const a = ui.analysis;
  const card = el('div', { class: 'card hero stack' });
  const run = async () => {
    btn.disabled = true;
    btn.replaceChildren(...spinnerText('Analisando os números…'));
    try {
      ui.analysis = (await api('/api/ai?step=ads', { method: 'POST', body: { period: ui.period } })).analysis;
    } catch (err) {
      ui.analysis = { error: err.message };
    }
    render();
  };
  const btn = el('button', { type: 'button', class: 'btn lime', onclick: run }, iconEl('sparkles'), a ? 'Analisar de novo' : 'Analisar com IA');
  if (!a) {
    card.append(
      el('div', { class: 'spread' },
        el('div', { class: 'row' }, el('span', { class: 'chip-icon' }, iconEl('sparkles')), el('div', {}, el('h3', { text: 'Diagnóstico da IA' }), el('p', { class: 'hint', text: 'Onde o dinheiro rende, onde está indo embora e o que mudar no próximo ciclo.' }))),
        btn,
      ),
    );
    return card;
  }
  if (a.error) {
    card.append(el('div', { class: 'spread' }, el('p', { class: 'error', text: a.error }), btn));
    return card;
  }
  card.append(
    el('div', { class: 'spread' }, el('div', { class: 'row' }, el('span', { class: 'chip-icon' }, iconEl('sparkles')), el('h3', { text: a.headline })), btn),
    el('div', { class: 'grid two' },
      el('div', { class: 'findings' }, a.findings.map((f) => el('div', { class: `finding tone-${f.tone}`, style: 'background:rgba(255,255,255,.06)' },
        el('span', { class: 'tone' }, iconEl(f.tone === 'good' ? 'check' : f.tone === 'bad' ? 'x' : 'alert')),
        el('div', {}, el('b', { text: f.title }), el('p', { text: f.detail, style: 'color:var(--on-hero-muted)' })),
      ))),
      el('div', { class: 'stack' },
        el('h3', { text: 'O que fazer agora' }),
        el('div', { class: 'step-list' }, a.actions.map((s) => el('div', { class: 'step' }, el('div', {}, el('b', { text: `${s.title}` }), el('span', { class: 'chip', style: 'margin-left:8px;background:transparent;color:var(--on-hero-muted);border-color:#333', text: `prioridade ${s.priority}` }), el('p', { text: s.detail }))))),
        el('div', { class: 'notice', style: 'background:var(--lime);color:var(--on-lime)' }, el('span', { class: 'chip-icon' }, iconEl('target')), el('div', {}, el('b', { text: 'Público recomendado' }), el('p', { class: 'small', text: a.audience }))),
      ),
    ),
  );
  return card;
}

function setupCard(reason) {
  return el('div', { class: 'stack' },
    el('div', { class: 'card hero stack' },
      el('span', { class: 'chip-icon' }, iconEl('ads')),
      el('h2', { text: 'Conecte a conta de anúncios' }),
      el('p', { class: 'muted', text: reason }),
    ),
    el('div', { class: 'card stack' },
      el('h3', { text: 'Como conectar (5 minutos)' }),
      el('div', { class: 'step-list' },
        step('Gere o token com a permissão de anúncios', 'No Gerenciador de Negócios, no Usuário do sistema, gere (ou gere de novo) o token marcando também ads_read e atribua a conta de anúncios ao usuário. Atualize o META_ACCESS_TOKEN na Vercel.'),
        step('Pegue o ID da conta de anúncios', 'No Gerenciador de Anúncios, o número aparece no seletor de contas, no topo (ex.: 123456789012345).'),
        step('Cadastre na Vercel', 'Adicione a variável META_AD_ACCOUNT_ID com esse número e avise o Claude para refazer o deploy.'),
      ),
    ),
  );
}

function step(title, text) {
  return el('div', { class: 'step' }, el('div', {}, el('b', { text: title }), el('p', { text })));
}

export function initAds() {}
export function showAds() {
  if (!ui.data && !ui.loading) load();
  else render();
}
