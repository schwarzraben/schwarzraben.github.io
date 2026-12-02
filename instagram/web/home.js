// Início: resumo de tudo (conteúdo, pautas, anúncios e dinheiro) e atalhos.
import { $, api, el, mount, iconEl, money, on, localISODate, KIND_LABEL, STATUS_LABEL, WEEKDAYS } from './lib.js';
import { store } from './store.js';
import { financeSummary } from './finance.js';
import { coverOf, editPost } from './posts.js';

let goto = () => {};
let fin = null;
let finLoaded = false;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

async function loadFinance() {
  try {
    fin = await api(`/api/finance?month=${localISODate().slice(0, 7)}`);
  } catch {
    fin = null;
  }
  finLoaded = true;
  render();
}

function render() {
  const root = $('home');
  if (root.closest('.page').hidden) return;
  const now = Date.now();
  const upcoming = store.posts
    .filter((p) => (p.status === 'scheduled' || p.status === 'processing') && p.scheduledAt)
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
  const drafts = store.posts.filter((p) => p.status === 'draft');
  const needArt = drafts.filter((p) => !p.media.length);
  const failed = store.posts.filter((p) => p.status === 'failed');
  const pending = store.ideas.filter((i) => i.status === 'pending');
  const weekEnd = now + 7 * 86_400_000;
  const thisWeek = upcoming.filter((p) => Date.parse(p.scheduledAt) <= weekEnd);
  const s = fin && !fin.error ? financeSummary(fin) : null;
  const budgetPct = s && fin.budget ? Math.min(100, (s.metaSpend / fin.budget) * 100) : null;

  // Próximos 7 dias em faixa
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = localISODate(d);
    const n = store.posts.filter((p) => p.scheduledAt && localISODate(new Date(p.scheduledAt)) === iso && p.status !== 'failed').length
      + store.ideas.filter((x) => x.status === 'pending' && x.date === iso).length;
    return { d, iso, n };
  });

  mount(root, 
    el('div', { class: 'grid hero-split' },
      // Cartão principal
      el('div', { class: 'card hero stack', style: 'gap:18px' },
        el('div', { class: 'spread' },
          el('div', {}, el('p', { class: 'muted', text: `${greeting()}, Still 👋` }), el('h2', { style: 'font-size:1.5rem', text: 'Seu mês em um olhar' })),
          el('span', { class: 'chip lime', text: new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) }),
        ),
        el('div', { class: 'grid two', style: 'gap:18px' },
          el('div', { class: 'stack', style: 'gap:6px' },
            el('span', { class: 'muted small', text: 'Investido em anúncios no mês' }),
            el('span', { class: 'big-number', text: s ? money(s.metaSpend) : finLoaded ? '—' : '…' }),
            budgetPct != null
              ? el('div', { class: 'stack', style: 'gap:6px' },
                el('div', { class: 'progress-track', 'aria-label': 'Uso do orçamento', role: 'progressbar', 'aria-valuenow': String(Math.round(budgetPct)), 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('div', { class: 'progress-fill', style: `width:${budgetPct}%` })),
                el('span', { class: 'muted small', text: `${Math.round(budgetPct)}% do orçamento de ${money(fin.budget)}` }))
              : el('span', { class: 'muted small', text: s?.metaSpend === 0 && fin?.metaError ? 'Conecte a conta de anúncios' : 'Defina um orçamento em Finanças' }),
          ),
          el('div', { class: 'stack', style: 'gap:6px' },
            el('span', { class: 'muted small', text: 'Retorno dos anúncios' }),
            el('span', { class: 'big-number', style: 'color:var(--lime)', text: s?.roi != null ? `${s.roi.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×` : '—' }),
            el('span', { class: 'muted small', text: s ? `Entrou ${money(s.income)} no mês` : 'Lance as entradas em Finanças' }),
          ),
        ),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn lime', onclick: () => goto('posts') }, iconEl('plus'), 'Novo post'),
          el('button', { type: 'button', class: 'btn', style: 'background:transparent;color:var(--on-hero);border-color:#3a3d35', onclick: () => goto('ads') }, iconEl('ads'), 'Ver anúncios'),
        ),
      ),
      // Pautas
      el('div', { class: 'card limecard stack', style: 'gap:14px' },
        el('div', { class: 'spread' }, el('span', { class: 'chip-icon', style: 'background:var(--ink);color:var(--lime)' }, iconEl('sparkles')), el('span', { class: 'chip', style: 'background:rgba(18,19,16,.08);border-color:transparent', text: 'Pautas IA' })),
        el('div', {}, el('span', { class: 'big-number', text: String(pending.length) }), el('p', { style: 'font-weight:700;margin-top:6px', text: pending.length === 1 ? 'pauta aguardando sua aprovação' : 'pautas aguardando sua aprovação' })),
        el('p', { class: 'muted small', text: pending.length ? `Próxima: ${pending.sort((a, b) => a.date.localeCompare(b.date))[0].title}` : 'Gere um calendário novo com tendências da semana.' }),
        el('button', { type: 'button', class: 'btn dark', onclick: () => goto('ideas') }, pending.length ? 'Revisar pautas' : 'Gerar pautas', iconEl('arrow')),
      ),
    ),

    el('div', { class: 'grid four', style: 'margin-top:16px' },
      tile('Esta semana', thisWeek.length, thisWeek.length === 1 ? 'post agendado' : 'posts agendados', 'calendar', () => goto('calendar')),
      tile('Rascunhos', drafts.length, needArt.length ? `${needArt.length} esperando arte` : 'prontos para agendar', 'edit', () => goto('posts')),
      tile('Publicados', store.posts.filter((p) => p.status === 'published').length, 'pelo painel', 'check', () => goto('posts')),
      tile('Falhas', failed.length, failed.length ? 'precisam de atenção' : 'tudo certo', 'alert', () => goto('posts'), failed.length ? 'var(--bad)' : ''),
    ),

    el('div', { class: 'grid two', style: 'margin-top:16px' },
      el('div', { class: 'card stack' },
        el('div', { class: 'spread' }, el('h3', { text: 'Próximos 7 dias' }), el('button', { type: 'button', class: 'btn small', onclick: () => goto('calendar') }, 'Calendário', iconEl('arrow'))),
        el('div', { class: 'grid', style: 'grid-template-columns:repeat(7,minmax(0,1fr));gap:6px' },
          days.map(({ d, n }, i) => el('div', {
            class: 'date-pill', style: `width:auto;${i === 0 ? 'background:var(--ink);color:var(--bg)' : n ? 'background:var(--lime);color:var(--on-lime)' : ''}`,
            title: `${n} item(ns)`,
          }, el('small', { text: WEEKDAYS[d.getDay()], style: i === 0 || n ? 'color:inherit;opacity:.75' : '' }), el('b', { text: String(d.getDate()) }), el('small', { text: n ? `${n}` : '·', style: i === 0 || n ? 'color:inherit' : '' }))),
        ),
        upcoming.length
          ? el('div', { class: 'list' }, upcoming.slice(0, 4).map((p) => el('div', { class: 'list-item' },
            coverOf(p, 'thumb-sm'),
            el('div', { class: 'grow' },
              el('b', { text: p.caption.split('\n')[0] || KIND_LABEL[p.kind] }),
              el('span', { text: `${new Date(p.scheduledAt).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${KIND_LABEL[p.kind]}` }),
            ),
            el('span', { class: `badge ${p.status}`, text: STATUS_LABEL[p.status] }),
          )))
          : el('p', { class: 'muted', text: 'Nada agendado. Aprove pautas ou crie um post.' }),
      ),
      el('div', { class: 'card stack' },
        el('h3', { text: 'O que precisa de você' }),
        el('div', { class: 'list' },
          todo(pending.length, `${pending.length} pauta(s) para aprovar`, 'sparkles', () => goto('ideas')),
          todo(needArt.length, `${needArt.length} rascunho(s) esperando a arte`, 'upload', () => (needArt[0] ? editPost(needArt[0]) : goto('posts'))),
          todo(failed.length, `${failed.length} post(s) com falha na publicação`, 'alert', () => goto('posts')),
          todo(fin?.metaError ? 1 : 0, 'Conectar a conta de anúncios da Meta', 'link', () => goto('ads')),
          todo(fin && !fin.error && !fin.budget ? 1 : 0, 'Definir o orçamento de anúncios do mês', 'wallet', () => goto('finance')),
        ),
        !pending.length && !needArt.length && !failed.length && !(fin?.metaError) && !(fin && !fin.budget)
          ? el('p', { class: 'muted', text: 'Tudo em dia por aqui. ✨' }) : null,
      ),
    ),
  );
}

function tile(label, value, sub, iconName, onclick, color = '') {
  return el('button', { type: 'button', class: 'card stat', style: 'text-align:left;cursor:pointer;font:inherit;color:inherit', onclick },
    el('span', { class: 'label' }, el('span', { class: 'chip-icon', style: color ? `color:${color}` : '' }, iconEl(iconName)), label),
    el('span', { class: 'value', text: String(value) }),
    el('span', { class: 'sub', text: sub }),
  );
}

function todo(count, text, iconName, onclick) {
  if (!count) return null;
  return el('button', { type: 'button', class: 'list-item', style: 'background:none;border-left:0;border-right:0;border-bottom:0;font:inherit;color:inherit;cursor:pointer;text-align:left;width:100%', onclick },
    el('span', { class: 'chip-icon' }, iconEl(iconName)),
    el('span', { class: 'grow', style: 'font-weight:600' }, text),
    iconEl('right'),
  );
}

export function initHome({ navigate }) {
  goto = navigate;
  on('posts', render);
  on('ideas', render);
}

export function showHome() {
  render();
  if (!finLoaded) loadFinance();
}
export function invalidateHomeFinance() { finLoaded = false; }
