// Gráficos simples em HTML/CSS, com tooltip ao passar o mouse ou focar.
// Regras: uma cor por série, rótulos de texto sempre visíveis, legenda quando há mais de uma série.
import { el, attachTooltips } from './lib.js';

/** Cor fixa por identidade (nunca pela posição no ranking). */
export const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
const PLATFORM_ORDER = ['Instagram', 'Facebook', 'Messenger', 'Audience Network'];
export function platformColor(label) {
  const i = PLATFORM_ORDER.indexOf(label);
  return i >= 0 ? SERIES[i] : 'var(--muted)';
}

/** Barras horizontais: [{label, value, tip}] — uma série só. */
export function hbars(rows, { format, max, color = 'var(--s1)' } = {}) {
  const top = (max ?? Math.max(...rows.map((r) => r.value), 0)) || 1;
  const root = el('div', { class: 'hbars' },
    rows.map((r) => el('div', { class: 'hbar', tabindex: '0', 'data-tip': r.tip || `${r.label}\n${format(r.value)}` },
      el('div', { class: 'top' }, el('span', { text: r.label }), el('span', { text: format(r.value) })),
      el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${(r.value / top) * 100}%;background:${r.color || color}` })),
    )),
  );
  attachTooltips(root);
  return root;
}

/** Barras verticais: [{label, value, tip}] com rótulo de valor só no maior e no último. */
export function vbars(rows, { format, color = 'var(--s1)', labelEvery = 1 } = {}) {
  const top = Math.max(...rows.map((r) => r.value), 0) || 1;
  const maxIdx = rows.findIndex((r) => r.value === top);
  const bars = el('div', { class: 'vbars' },
    rows.map((r, i) => el('div', { class: 'vbar', tabindex: '0', 'data-tip': r.tip || `${r.label}\n${format(r.value)}` },
      i === maxIdx && r.value > 0 ? el('span', { class: 'val', text: format(r.value) }) : null,
      el('div', { class: 'fill', style: `height:${(r.value / top) * 100}%;background:${r.color || color}` }),
    )),
  );
  const labels = el('div', { class: 'vlabels' }, rows.map((r, i) => el('span', { text: i % labelEvery === 0 ? r.label : '' })));
  const root = el('div', {}, bars, labels);
  attachTooltips(root);
  return root;
}

/** Participação (barra empilhada 100% + legenda com valores): [{label, value, color}] */
export function share(rows, { format }) {
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  const root = el('div', { class: 'stack' },
    el('div', { class: 'stackbar', role: 'img', 'aria-label': rows.map((r) => `${r.label}: ${format(r.value)}`).join(', ') },
      rows.filter((r) => r.value > 0).map((r) => el('span', {
        tabindex: '0',
        style: `width:${(r.value / total) * 100}%;background:${r.color}`,
        'data-tip': `${r.label}\n${format(r.value)} · ${((r.value / total) * 100).toFixed(0)}%`,
      })),
    ),
    el('div', { class: 'series-legend' },
      rows.map((r) => el('div', { class: 'item' },
        el('i', { style: `background:${r.color}` }),
        el('span', { text: r.label }),
        el('span', { class: 'v', text: format(r.value) }),
        el('span', { class: 'p', text: `${Math.round((r.value / total) * 100)}%` }),
      )),
    ),
  );
  attachTooltips(root);
  return root;
}

/** Duas séries lado a lado por grupo (ex.: entrou × saiu por mês), mesmo eixo. */
export function pairedBars(groups, { series, format }) {
  const top = Math.max(...groups.flatMap((g) => g.values), 0) || 1;
  const root = el('div', { class: 'stack' },
    el('div', { class: 'legend' }, series.map((s) => el('span', {}, el('i', { style: `background:${s.color}` }), s.label))),
    el('div', {},
      el('div', { class: 'duo' },
        groups.map((g) => el('div', { class: 'group' },
          g.values.map((v, i) => el('span', {
            tabindex: '0',
            style: `height:${(v / top) * 100}%;background:${series[i].color}`,
            'data-tip': `${g.label}\n${series[i].label}: ${format(v)}`,
          })),
        )),
      ),
      el('div', { class: 'vlabels', style: 'gap:10px' }, groups.map((g) => el('span', { text: g.label }))),
    ),
  );
  attachTooltips(root);
  return root;
}
