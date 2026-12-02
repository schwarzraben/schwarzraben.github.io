// Seção Finanças: gasto da Meta (automático), entradas e despesas lançadas, orçamento e retorno.
import { $, api, el, mount, iconEl, money, toast, monthLabel, shortMonth, localISODate, fmtDate } from './lib.js';
import { share, pairedBars, platformColor } from './charts.js';

const ui = { month: localISODate().slice(0, 7), data: null, type: 'income', loading: false };

async function load() {
  ui.loading = true;
  const root = $('finance');
  mount(root, monthNav(), el('div', { class: 'grid four' }, [1, 2, 3, 4].map(() => el('div', { class: 'skeleton' }))));
  try {
    ui.data = await api(`/api/finance?month=${ui.month}`);
  } catch (err) {
    ui.data = { error: err.message };
  }
  ui.loading = false;
  render();
}

function shift(delta) {
  const [y, m] = ui.month.split('-').map(Number);
  ui.month = localISODate(new Date(y, m - 1 + delta, 1)).slice(0, 7);
  load();
}

function monthNav() {
  return el('div', { class: 'month-head' },
    el('h2', { text: monthLabel(ui.month) }),
    el('div', { class: 'row' },
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Mês anterior', onclick: () => shift(-1) }, iconEl('left')),
      el('button', { type: 'button', class: 'btn small', text: 'Este mês', onclick: () => { ui.month = localISODate().slice(0, 7); load(); } }),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Próximo mês', onclick: () => shift(1) }, iconEl('right')),
    ),
  );
}

export function financeSummary(d) {
  const metaSpend = (d.meta?.spend ?? []).filter((s) => s.month === d.month).reduce((s, r) => s + r.spend, 0);
  const income = d.entries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const incomeFromMeta = d.entries.filter((e) => e.type === 'income' && d.options.metaChannels.includes(e.channel)).reduce((s, e) => s + e.amount, 0);
  const expenses = d.entries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
  const totalOut = metaSpend + expenses;
  return { metaSpend, income, incomeFromMeta, expenses, totalOut, balance: income - totalOut, roi: metaSpend ? incomeFromMeta / metaSpend : null };
}

function render() {
  const root = $('finance');
  const d = ui.data;
  if (d.error) {
    mount(root, monthNav(), el('p', { class: 'error', text: d.error }));
    return;
  }
  const s = financeSummary(d);
  const bySpend = new Map();
  for (const r of (d.meta?.spend ?? []).filter((x) => x.month === d.month)) bySpend.set(r.platform, (bySpend.get(r.platform) || 0) + r.spend);
  const platformRows = [...bySpend.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value, color: platformColor(label) }));
  const budgetPct = d.budget ? (s.metaSpend / d.budget) * 100 : 0;

  mount(root, 
    monthNav(),
    d.metaError ? el('div', { class: 'notice warnbox', style: 'margin-bottom:16px' }, el('span', { class: 'chip-icon' }, iconEl('alert')), el('div', {}, el('b', { text: 'Gasto da Meta indisponível' }), el('p', { class: 'small', text: `${d.metaError} Os lançamentos manuais funcionam normalmente.` }))) : null,
    el('div', { class: 'grid four' },
      el('div', { class: 'card hero stat' },
        el('span', { class: 'label' }, el('span', { class: 'chip-icon' }, iconEl('wallet')), 'Resultado do mês'),
        el('span', { class: 'value', text: money(s.balance) }),
        el('span', { class: 'sub', text: `Entrou ${money(s.income)} · saiu ${money(s.totalOut)}` }),
      ),
      el('div', { class: 'card stat' },
        el('span', { class: 'label' }, el('span', { class: 'chip-icon' }, iconEl('ads')), 'Investido na Meta'),
        el('span', { class: 'value', text: money(s.metaSpend) }),
        d.budget
          ? el('div', { class: 'stack', style: 'gap:6px' },
            el('div', { class: 'progress-track', role: 'progressbar', 'aria-valuenow': String(Math.round(budgetPct)), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'Uso do orçamento' },
              el('div', { class: `progress-fill ${budgetPct > 100 ? 'over' : ''}`, style: `width:${Math.min(100, budgetPct)}%` })),
            el('span', { class: 'sub', text: `${Math.round(budgetPct)}% do orçamento de ${money(d.budget)}` }))
          : el('span', { class: 'sub', text: 'Sem orçamento definido' }),
      ),
      el('div', { class: 'card limecard stat' },
        el('span', { class: 'label' }, el('span', { class: 'chip-icon', style: 'background:var(--ink);color:var(--lime)' }, iconEl('trend')), 'Retorno dos anúncios'),
        el('span', { class: 'value', text: s.roi == null ? '—' : `${s.roi.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×` }),
        el('span', { class: 'sub muted', text: s.roi == null ? 'Aparece quando houver gasto na Meta' : `Cada R$ 1 investido voltou ${money(s.roi)}` }),
      ),
      el('div', { class: 'card stat' },
        el('span', { class: 'label' }, el('span', { class: 'chip-icon' }, iconEl('coin')), 'Conta de anúncios'),
        el('span', { class: 'value', text: d.meta ? money(d.meta.account.balance, d.meta.account.currency) : '—' }),
        el('span', { class: 'sub', text: d.meta ? `Saldo/valor a pagar · total gasto ${money(d.meta.account.amountSpent, d.meta.account.currency, true)}` : 'Conecte a conta de anúncios' }),
      ),
    ),
    el('div', { class: 'grid two', style: 'margin-top:16px' },
      el('div', { class: 'card chart-card' },
        el('div', { class: 'spread' }, el('h3', { text: 'Onde o dinheiro dos anúncios foi' }), el('span', { class: 'hint', text: monthLabel(d.month) })),
        platformRows.length
          ? share(platformRows, { format: (v) => money(v) })
          : el('p', { class: 'muted', text: d.meta ? 'Sem gasto com anúncios neste mês.' : 'Conecte a conta de anúncios para ver o gasto por plataforma.' }),
      ),
      el('div', { class: 'card chart-card' },
        el('div', { class: 'spread' }, el('h3', { text: 'Últimos 6 meses' }), el('span', { class: 'hint', text: 'Entradas dos anúncios × investido' })),
        pairedBars(d.history.map((h) => ({ label: shortMonth(h.month), values: [h.incomeFromMeta, h.metaSpend] })), {
          series: [{ label: 'Entrou (clientes dos anúncios)', color: 'var(--s1)' }, { label: 'Investido na Meta', color: 'var(--s2)' }],
          format: (v) => money(v),
        }),
      ),
    ),
    el('div', { class: 'grid two', style: 'margin-top:16px;align-items:start' },
      entryForm(d),
      el('div', { class: 'card stack' },
        el('div', { class: 'spread' }, el('h3', { text: 'Lançamentos do mês' }), el('span', { class: 'hint', text: `${d.entries.length} no total` })),
        d.entries.length
          ? el('div', { class: 'list' }, d.entries.map(entryRow))
          : el('p', { class: 'muted', text: 'Nenhum lançamento. Registre os clientes que fecharam e outras despesas para ver o retorno real.' }),
        budgetForm(d),
      ),
    ),
  );
}

function entryRow(e) {
  const isIn = e.type === 'income';
  return el('div', { class: 'list-item' },
    el('div', { class: 'thumb-sm', 'aria-hidden': 'true' }, iconEl(isIn ? 'trend' : 'wallet')),
    el('div', { class: 'grow' },
      el('b', { text: e.description || e.category }),
      el('span', { text: `${fmtDate(e.date)} · ${e.category} · ${e.channel}` }),
    ),
    el('b', { class: `num amount ${isIn ? 'in' : 'out'}`, text: `${isIn ? '+' : '−'} ${money(e.amount)}` }),
    el('button', {
      type: 'button', class: 'icon-btn', 'aria-label': `Excluir lançamento ${e.description || e.category}`, style: 'width:36px;height:36px',
      onclick: async () => {
        if (!confirm('Excluir este lançamento?')) return;
        await api(`/api/finance?id=${encodeURIComponent(e.id)}`, { method: 'DELETE' }).catch((err) => toast(err.message));
        load();
      },
    }, iconEl('trash')),
  );
}

function entryForm(d) {
  const cats = ui.type === 'income' ? d.options.incomeCategories : d.options.expenseCategories;
  const today = localISODate();
  const date = el('input', { type: 'date', id: 'fin-date', value: today.startsWith(ui.month) ? today : `${ui.month}-01`, required: true });
  const amount = el('input', { type: 'number', id: 'fin-amount', min: '0.01', step: '0.01', inputmode: 'decimal', placeholder: '0,00', required: true });
  const category = el('select', { id: 'fin-category' }, cats.map((c) => el('option', { text: c })));
  const channel = el('select', { id: 'fin-channel' }, d.options.channels.map((c) => el('option', { text: c })));
  const desc = el('input', { type: 'text', id: 'fin-desc', maxlength: '200', placeholder: ui.type === 'income' ? 'Ex.: Identidade visual — Padaria Sol' : 'Ex.: Assinatura do Canva' });
  const msg = el('p', { class: 'msg', role: 'status' });

  return el('form', {
    class: 'card entry-form',
    onsubmit: async (ev) => {
      ev.preventDefault();
      try {
        await api('/api/finance', { method: 'POST', body: { type: ui.type, amount: amount.value, date: date.value, category: category.value, channel: channel.value, description: desc.value } });
        toast(ui.type === 'income' ? 'Entrada registrada.' : 'Despesa registrada.');
        ui.month = date.value.slice(0, 7);
        load();
      } catch (err) {
        msg.className = 'msg bad';
        msg.textContent = err.message;
      }
    },
  },
    el('h3', { text: 'Novo lançamento' }),
    el('div', { class: 'type-toggle', role: 'group', 'aria-label': 'Tipo' },
      el('button', { type: 'button', 'aria-pressed': String(ui.type === 'income'), text: 'Entrada', onclick: () => { ui.type = 'income'; render(); } }),
      el('button', { type: 'button', 'aria-pressed': String(ui.type === 'expense'), text: 'Saída', onclick: () => { ui.type = 'expense'; render(); } }),
    ),
    el('div', { class: 'two' },
      el('div', { class: 'field' }, el('label', { for: 'fin-amount', text: 'Valor (R$)' }), amount),
      el('div', { class: 'field' }, el('label', { for: 'fin-date', text: 'Data' }), date),
    ),
    el('div', { class: 'two' },
      el('div', { class: 'field' }, el('label', { for: 'fin-category', text: ui.type === 'income' ? 'Serviço' : 'Categoria' }), category),
      el('div', { class: 'field' }, el('label', { for: 'fin-channel', text: ui.type === 'income' ? 'Cliente veio de' : 'Canal' }), channel),
    ),
    el('div', { class: 'field' }, el('label', { for: 'fin-desc', text: 'Descrição' }), desc),
    ui.type === 'income' ? el('p', { class: 'hint', text: `Entradas com origem ${d.options.metaChannels.join(', ')} contam no retorno dos anúncios.` }) : el('p', { class: 'hint', text: 'O gasto com anúncios da Meta entra sozinho, não precisa lançar.' }),
    el('button', { type: 'submit', class: 'btn lime block' }, iconEl('plus'), ui.type === 'income' ? 'Registrar entrada' : 'Registrar saída'),
    msg,
  );
}

function budgetForm(d) {
  const input = el('input', { type: 'number', id: 'fin-budget', min: '0', step: '1', inputmode: 'decimal', placeholder: 'Ex.: 600', value: d.budget ?? '' });
  return el('form', {
    class: 'stack', style: 'gap:8px;border-top:1px solid var(--line);padding-top:16px',
    onsubmit: async (ev) => {
      ev.preventDefault();
      try {
        await api('/api/finance?budget', { method: 'PUT', body: { month: ui.month, amount: input.value === '' ? null : Number(input.value) } });
        toast('Orçamento salvo.');
        load();
      } catch (err) { toast(err.message); }
    },
  },
    el('label', { for: 'fin-budget', text: `Orçamento de anúncios para ${monthLabel(ui.month)} (R$)` }),
    el('div', { class: 'row', style: 'flex-wrap:nowrap' }, input, el('button', { type: 'submit', class: 'btn dark', text: 'Salvar' })),
  );
}

export function initFinance() {}
export function showFinance() {
  if (!ui.data && !ui.loading) load();
  else if (ui.data) render();
}
export function refreshFinance() { ui.data = null; }
