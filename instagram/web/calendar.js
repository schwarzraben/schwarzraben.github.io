// Calendário geral: o mês inteiro com posts (agendados, rascunhos, publicados) e pautas aguardando aprovação.
import { $, el, mount, iconEl, on, localISODate, monthLabel, KIND_LABEL, STATUS_LABEL, WEEKDAYS } from './lib.js';
import { store } from './store.js';
import { editPost, newPostOn } from './posts.js';
import { focusIdea } from './ideas.js';

const POSTING_DAYS = [1, 3, 5]; // segunda, quarta e sexta (ritmo do calendário de pautas)
const ui = { month: localISODate().slice(0, 7), selected: localISODate() };
let goto = () => {};

function itemsByDay() {
  const map = new Map();
  const add = (day, item) => { if (!map.has(day)) map.set(day, []); map.get(day).push(item); };
  for (const p of store.posts) {
    const when = p.publishedAt || p.scheduledAt;
    if (!when) continue;
    const d = new Date(when);
    add(localISODate(d), { type: 'post', status: p.status, time: d.toTimeString().slice(0, 5), title: p.caption.split('\n')[0] || KIND_LABEL[p.kind], kind: p.kind, ref: p });
  }
  for (const i of store.ideas) {
    if (i.status !== 'pending') continue;
    add(i.date, { type: 'idea', status: 'idea', time: i.time, title: i.title, kind: i.format, ref: i });
  }
  for (const list of map.values()) list.sort((a, b) => a.time.localeCompare(b.time));
  return map;
}

function render() {
  const root = $('calendar');
  const [y, m] = ui.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7)); // começa na segunda
  const today = localISODate();
  const byDay = itemsByDay();

  // Resumo do mês
  const inMonth = [...byDay.entries()].filter(([d]) => d.startsWith(ui.month)).flatMap(([, v]) => v);
  const count = (fn) => inMonth.filter(fn).length;
  const daysInMonth = new Date(y, m, 0).getDate();
  let emptySlots = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(y, m - 1, d);
    const iso = localISODate(date);
    if (iso >= today && POSTING_DAYS.includes(date.getDay()) && !byDay.has(iso)) emptySlots++;
  }

  const cells = [];
  for (let i = 0; i < 42; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const iso = localISODate(date);
    const items = byDay.get(iso) || [];
    const out = iso.slice(0, 7) !== ui.month;
    if (i >= 35 && out && date.getDate() < 8) break; // não mostra uma 6ª linha só com o mês seguinte
    const emptySlot = !out && iso >= today && POSTING_DAYS.includes(date.getDay()) && !items.length;
    cells.push(el('button', {
      type: 'button',
      class: ['cell', out && 'out', iso === today && 'today', iso === ui.selected && 'selected', emptySlot && 'empty-slot'].filter(Boolean).join(' '),
      'aria-label': `${date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}: ${items.length ? `${items.length} item(ns)` : emptySlot ? 'dia de postagem vazio' : 'nada programado'}`,
      onclick: () => { ui.selected = iso; render(); if (window.innerWidth < 1100) $('day-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    },
      el('span', { class: 'dnum', text: String(date.getDate()) }),
      items.slice(0, 3).map((it) => el('span', { class: `ev ${it.status}`, text: `${it.time} ${it.title}` })),
      items.length > 3 ? el('span', { class: 'ev more', text: `+${items.length - 3}` }) : null,
      el('span', { class: 'dots', 'aria-hidden': 'true' }, items.slice(0, 4).map((it) => el('i', { class: it.status }))),
    ));
  }

  const selectedItems = byDay.get(ui.selected) || [];
  const selDate = new Date(`${ui.selected}T12:00:00`);

  mount(root, 
    el('div', { class: 'grid four', style: 'margin-bottom:16px' },
      stat('Agendados', count((i) => i.type === 'post' && (i.status === 'scheduled' || i.status === 'processing')), 'calendar', 'hero'),
      stat('Publicados', count((i) => i.status === 'published'), 'check'),
      stat('Rascunhos com data', count((i) => i.status === 'draft'), 'edit'),
      stat('Dias de postagem vazios', emptySlots, 'alert', emptySlots ? 'limecard' : ''),
    ),
    el('div', { class: 'cal-layout' },
      el('section', { class: 'card' },
        el('div', { class: 'month-head' },
          el('h2', { text: monthLabel(ui.month) }),
          el('div', { class: 'row' },
            el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Mês anterior', onclick: () => shift(-1) }, iconEl('left')),
            el('button', { type: 'button', class: 'btn small', text: 'Hoje', onclick: () => { ui.month = today.slice(0, 7); ui.selected = today; render(); } }),
            el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Próximo mês', onclick: () => shift(1) }, iconEl('right')),
          ),
        ),
        el('div', { class: 'month-grid' },
          ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => el('div', { class: 'dow', text: d })),
          cells,
        ),
        el('div', { class: 'legend', style: 'margin-top:14px' },
          legend('var(--ink)', 'Agendado'),
          legend('var(--lime)', 'Publicado'),
          legend('var(--surface-2)', 'Rascunho', '1px dashed var(--muted)'),
          legend('transparent', 'Pauta aguardando aprovação', '1px dashed var(--warn)'),
          el('span', {}, el('i', { style: 'background:repeating-linear-gradient(45deg,transparent 0 3px,rgba(127,127,127,.35) 3px 5px);border:1px solid var(--line)' }), 'Seg/Qua/Sex sem nada'),
        ),
      ),
      el('aside', { class: 'card stack', id: 'day-panel' },
        el('div', {},
          el('p', { class: 'eyebrow', text: WEEKDAYS[selDate.getDay()] }),
          el('h2', { text: selDate.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) }),
        ),
        selectedItems.length
          ? el('div', { class: 'list' }, selectedItems.map(dayItem))
          : el('p', { class: 'muted', text: POSTING_DAYS.includes(selDate.getDay()) && ui.selected >= today ? 'Dia de postagem sem nada programado.' : 'Nada programado neste dia.' }),
        ui.selected >= today
          ? el('div', { class: 'stack', style: 'gap:8px' },
            el('button', { type: 'button', class: 'btn lime block', onclick: () => newPostOn(ui.selected) }, iconEl('plus'), 'Criar post neste dia'),
            el('button', { type: 'button', class: 'btn block', onclick: () => goto('ideas') }, iconEl('sparkles'), 'Gerar pautas com IA'),
          )
          : null,
      ),
    ),
  );
}

function stat(label, value, iconName, variant = '') {
  return el('div', { class: `card stat ${variant}` },
    el('span', { class: 'label' }, el('span', { class: 'chip-icon' }, iconEl(iconName)), label),
    el('span', { class: 'value', text: String(value) }),
  );
}

function legend(bg, label, border = 'none') {
  return el('span', {}, el('i', { style: `background:${bg};border:${border}` }), label);
}

function dayItem(it) {
  const isPost = it.type === 'post';
  return el('div', { class: 'list-item' },
    el('div', { class: 'date-pill' }, el('b', { text: it.time }), el('small', { text: KIND_LABEL[it.kind] || '' })),
    el('div', { class: 'grow' },
      el('b', { text: it.title }),
      el('span', { text: isPost ? STATUS_LABEL[it.status] : 'Pauta aguardando aprovação' }),
    ),
    isPost
      ? (it.ref.permalink
        ? el('a', { class: 'btn small', href: it.ref.permalink, target: '_blank', rel: 'noopener', text: 'Ver' })
        : it.status !== 'processing' && it.status !== 'published' ? el('button', { type: 'button', class: 'btn small', text: 'Abrir', onclick: () => editPost(it.ref) }) : null)
      : el('button', { type: 'button', class: 'btn small', text: 'Ver pauta', onclick: () => { goto('ideas'); focusIdea(it.ref.id); } }),
  );
}

function shift(delta) {
  const [y, m] = ui.month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  ui.month = localISODate(d).slice(0, 7);
  ui.selected = ui.month === localISODate().slice(0, 7) ? localISODate() : `${ui.month}-01`;
  render();
}

export function initCalendar({ navigate }) {
  goto = navigate;
  on('posts', () => { if (!$('calendar').closest('.page').hidden) render(); });
  on('ideas', () => { if (!$('calendar').closest('.page').hidden) render(); });
}

export const renderCalendar = render;
