import { requireAuth } from '../lib/auth.js';
import { error, json, readJson } from '../lib/http.js';
import { accountSummary, adAccountId, spendByMonth } from '../lib/meta-ads.js';
import {
  CHANNELS, EXPENSE_CATEGORIES, INCOME_CATEGORIES, META_CHANNELS,
  addEntry, deleteEntry, entriesBetween, getBudget, monthRange, setBudget, shiftMonth, validateEntry,
} from '../lib/finance.js';

const MONTH = /^\d{4}-\d{2}$/;

/** GET ?month=AAAA-MM → lançamentos do mês, orçamento, gasto da Meta e histórico de 6 meses. */
export async function GET(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const month = MONTH.test(url.searchParams.get('month') ?? '') ? url.searchParams.get('month')! : new Date().toISOString().slice(0, 7);
  const { since, until } = monthRange(month);
  const historyStart = shiftMonth(month, -5);
  const historySince = monthRange(historyStart).since;

  const [entries, historyEntries, budget] = await Promise.all([
    entriesBetween(since, until),
    entriesBetween(historySince, until),
    getBudget(month),
  ]);

  let meta: { account: Awaited<ReturnType<typeof accountSummary>>; spend: { month: string; platform: string; spend: number }[] } | null = null;
  let metaError: string | null = null;
  if (!adAccountId()) {
    metaError = 'Conta de anúncios não conectada (falta META_AD_ACCOUNT_ID).';
  } else {
    try {
      const [account, spend] = await Promise.all([accountSummary(), spendByMonth(historySince, until)]);
      meta = { account, spend };
    } catch (e) {
      metaError = `Não consegui ler a conta de anúncios: ${(e as Error).message}`;
    }
  }

  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(historyStart, i));
  const history = months.map((m) => {
    const rows = historyEntries.filter((e) => e.date.startsWith(m));
    return {
      month: m,
      income: rows.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0),
      incomeFromMeta: rows.filter((e) => e.type === 'income' && META_CHANNELS.includes(e.channel)).reduce((s, e) => s + e.amount, 0),
      expenses: rows.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0),
      metaSpend: (meta?.spend ?? []).filter((s) => s.month === m).reduce((s, r) => s + r.spend, 0),
    };
  });

  return json({
    month,
    entries: entries.sort((a, b) => b.date.localeCompare(a.date)),
    budget,
    meta,
    metaError,
    history,
    options: { incomeCategories: INCOME_CATEGORIES, expenseCategories: EXPENSE_CATEGORIES, channels: CHANNELS, metaChannels: META_CHANNELS },
  });
}

/** POST { type, amount, date, category, channel, description } → novo lançamento. */
export async function POST(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const parsed = validateEntry(await readJson(request));
  if (typeof parsed === 'string') return error(parsed);
  return json({ entry: await addEntry(parsed) }, 201);
}

/** PUT ?budget { month, amount } → orçamento de anúncios do mês. */
export async function PUT(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const body = await readJson<{ month?: string; amount?: number | null }>(request);
  if (!MONTH.test(body.month ?? '')) return error('Mês inválido.');
  const amount = body.amount == null || body.amount === ('' as unknown) ? null : Number(body.amount);
  if (amount != null && (!Number.isFinite(amount) || amount < 0)) return error('Valor inválido.');
  await setBudget(body.month!, amount);
  return json({ budget: await getBudget(body.month!) });
}

export async function DELETE(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  await deleteEntry(new URL(request.url).searchParams.get('id') ?? '');
  return json({ ok: true });
}
