import { redis } from './db.js';

export type EntryType = 'income' | 'expense';

export interface Entry {
  id: string;
  date: string; // AAAA-MM-DD
  type: EntryType;
  amount: number; // em reais
  category: string;
  channel: string; // de onde veio (entrada) ou para onde foi (saída)
  description: string;
  createdAt: string;
}

export const INCOME_CATEGORIES = ['Identidade visual', 'Logo', 'Social media', 'Papelaria', 'Embalagem', 'Outro serviço'];
export const EXPENSE_CATEGORIES = ['Anúncios (fora da Meta)', 'Ferramentas e softwares', 'Impressão e produção', 'Freelancer', 'Outros'];
export const CHANNELS = ['Instagram', 'Facebook', 'WhatsApp', 'Indicação', 'Google', 'Outro'];
/** Canais que contam como "vindo dos anúncios da Meta" no cálculo de retorno. */
export const META_CHANNELS = ['Instagram', 'Facebook', 'WhatsApp'];

const key = (id: string) => `fin:entry:${id}`;
const INDEX = 'fin:entries';

export async function addEntry(e: Omit<Entry, 'id' | 'createdAt'>): Promise<Entry> {
  const entry: Entry = { ...e, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  const tx = redis().multi();
  tx.set(key(entry.id), entry);
  tx.zadd(INDEX, { score: Date.parse(`${entry.date}T12:00:00Z`), member: entry.id });
  await tx.exec();
  return entry;
}

export async function deleteEntry(id: string): Promise<void> {
  const tx = redis().multi();
  tx.del(key(id));
  tx.zrem(INDEX, id);
  await tx.exec();
}

export async function entriesBetween(since: string, until: string): Promise<Entry[]> {
  const ids = await redis().zrange<string[]>(INDEX, Date.parse(`${since}T00:00:00Z`), Date.parse(`${until}T23:59:59Z`), { byScore: true });
  if (!ids.length) return [];
  const rows = await redis().mget<(Entry | null)[]>(...ids.map(key));
  return rows.filter((r): r is Entry => r !== null);
}

export async function getBudget(month: string): Promise<number | null> {
  const v = await redis().get<number>(`fin:budget:${month}`);
  return typeof v === 'number' ? v : null;
}

export async function setBudget(month: string, amount: number | null): Promise<void> {
  if (amount == null || amount <= 0) await redis().del(`fin:budget:${month}`);
  else await redis().set(`fin:budget:${month}`, amount);
}

export function validateEntry(body: Record<string, any>): Omit<Entry, 'id' | 'createdAt'> | string {
  const type = body.type === 'expense' ? 'expense' : body.type === 'income' ? 'income' : null;
  if (!type) return 'Escolha entrada ou saída.';
  const amount = Math.round(Number(body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return 'Valor inválido.';
  const date = String(body.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Data inválida.';
  return {
    type,
    amount,
    date,
    category: String(body.category ?? '').slice(0, 60) || 'Outro',
    channel: String(body.channel ?? '').slice(0, 40) || 'Outro',
    description: String(body.description ?? '').slice(0, 200),
  };
}

/** Primeiro e último dia de um mês AAAA-MM. */
export function monthRange(month: string): { since: string; until: string } {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { since: `${month}-01`, until: `${month}-${String(last).padStart(2, '0')}` };
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}
