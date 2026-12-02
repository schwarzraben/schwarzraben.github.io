import { call } from './instagram.js';
import { redis } from './db.js';

/**
 * Leitura da conta de anúncios pela Marketing API da Meta (permissão ads_read).
 * Usa o mesmo META_ACCESS_TOKEN do Instagram e o ID da conta em META_AD_ACCOUNT_ID.
 * Respostas ficam 10 minutos em cache para não estourar o limite de chamadas.
 */

export function adAccountId(): string | null {
  const raw = process.env.META_AD_ACCOUNT_ID?.trim();
  if (!raw) return null;
  return raw.startsWith('act_') ? raw : `act_${raw}`;
}

export type Period = 'last_7d' | 'last_14d' | 'last_30d' | 'last_90d' | 'this_month' | 'last_month';
export const PERIODS: Period[] = ['last_7d', 'last_14d', 'last_30d', 'last_90d', 'this_month', 'last_month'];

interface Action {
  action_type: string;
  value: string;
}

interface InsightRow {
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  inline_link_clicks?: string;
  ctr?: string;
  cpc?: string;
  cpm?: string;
  frequency?: string;
  actions?: Action[];
  age?: string;
  gender?: string;
  region?: string;
  publisher_platform?: string;
  platform_position?: string;
  campaign_id?: string;
  campaign_name?: string;
  objective?: string;
  date_start?: string;
  date_stop?: string;
}

export interface Metrics {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  linkClicks: number;
  conversations: number;
  leads: number;
  engagements: number;
  ctr: number;
  cpc: number;
  cpm: number;
  frequency: number;
}

const num = (v?: string) => (v ? Number(v) || 0 : 0);
const action = (row: InsightRow, ...types: string[]) =>
  (row.actions ?? []).filter((a) => types.includes(a.action_type)).reduce((s, a) => s + num(a.value), 0);

function metrics(row: InsightRow): Metrics {
  return {
    spend: num(row.spend),
    impressions: num(row.impressions),
    reach: num(row.reach),
    clicks: num(row.clicks),
    linkClicks: num(row.inline_link_clicks) || action(row, 'link_click'),
    conversations: action(row, 'onsite_conversion.messaging_conversation_started_7d'),
    leads: action(row, 'lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead'),
    engagements: action(row, 'post_engagement'),
    ctr: num(row.ctr),
    cpc: num(row.cpc),
    cpm: num(row.cpm),
    frequency: num(row.frequency),
  };
}

const FIELDS = 'spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,frequency,actions';

async function cached<T>(key: string, fn: () => Promise<T>, seconds = 600): Promise<T> {
  const hit = await redis().get<T>(key);
  if (hit) return hit;
  const value = await fn();
  await redis().set(key, value, { ex: seconds });
  return value;
}

async function insights(params: Record<string, string>): Promise<InsightRow[]> {
  const id = adAccountId()!;
  const rows: InsightRow[] = [];
  let after: string | undefined;
  for (let page = 0; page < 5; page++) {
    const res = await call<{ data: InsightRow[]; paging?: { cursors?: { after?: string }; next?: string } }>(
      'GET',
      `${id}/insights`,
      { limit: '200', ...params, ...(after ? { after } : {}) },
    );
    rows.push(...res.data);
    after = res.paging?.next ? res.paging.cursors?.after : undefined;
    if (!after) break;
  }
  return rows;
}

export interface AdAccount {
  id: string;
  name: string;
  currency: string;
  status: number;
  amountSpent: number; // total gasto na vida da conta
  balance: number; // valor devido / saldo atual informado pela Meta
  spendCap: number | null;
}

export async function accountSummary(): Promise<AdAccount> {
  const id = adAccountId()!;
  return cached(`meta:acct:${id}`, async () => {
    const a = await call<{ id: string; name: string; currency: string; account_status: number; amount_spent?: string; balance?: string; spend_cap?: string }>(
      'GET',
      id,
      { fields: 'name,currency,account_status,amount_spent,balance,spend_cap' },
    );
    // A Meta devolve esses três valores na menor unidade da moeda (centavos).
    return {
      id: a.id,
      name: a.name,
      currency: a.currency,
      status: a.account_status,
      amountSpent: num(a.amount_spent) / 100,
      balance: num(a.balance) / 100,
      spendCap: a.spend_cap && a.spend_cap !== '0' ? num(a.spend_cap) / 100 : null,
    };
  });
}

export interface Slice extends Metrics {
  label: string;
}

const PLATFORM: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  messenger: 'Messenger',
  audience_network: 'Audience Network',
  threads: 'Threads',
  whatsapp: 'WhatsApp',
};

const POSITION: Record<string, string> = {
  feed: 'Feed',
  instagram_stories: 'Stories',
  facebook_stories: 'Stories',
  instagram_reels: 'Reels',
  facebook_reels: 'Reels',
  instagram_explore: 'Explorar',
  instagram_explore_grid_home: 'Explorar (grade)',
  instagram_profile_feed: 'Perfil',
  instagram_search: 'Busca',
  marketplace: 'Marketplace',
  video_feeds: 'Vídeos',
  right_hand_column: 'Coluna direita',
  search: 'Busca',
  messenger_inbox: 'Caixa de entrada',
  an_classic: 'Apps e sites',
  facebook_reels_overlay: 'Anúncio sobre Reels',
  instream_video: 'Vídeo in-stream',
};

export const platformLabel = (p?: string) => PLATFORM[p ?? ''] ?? p ?? 'Outro';
const genderLabel = (g?: string) => ({ male: 'Homens', female: 'Mulheres', unknown: 'Não informado' })[g ?? ''] ?? g ?? '';

export interface AdsReport {
  period: Period;
  since: string;
  until: string;
  totals: Metrics;
  daily: (Metrics & { date: string })[];
  platforms: Slice[];
  positions: Slice[];
  ages: Slice[];
  genders: Slice[];
  regions: Slice[];
  campaigns: (Slice & { id: string; objective: string })[];
  generatedAt: string;
}

export async function adsReport(period: Period): Promise<AdsReport> {
  const id = adAccountId()!;
  return cached(`meta:ads:${id}:${period}`, async () => {
    const base = { date_preset: period, fields: FIELDS, level: 'account' };
    const [totalRows, daily, platforms, positions, ages, genders, regions, campaigns] = await Promise.all([
      insights(base),
      insights({ ...base, time_increment: '1' }),
      insights({ ...base, breakdowns: 'publisher_platform' }),
      insights({ ...base, breakdowns: 'publisher_platform,platform_position' }),
      insights({ ...base, breakdowns: 'age' }),
      insights({ ...base, breakdowns: 'gender' }),
      insights({ ...base, breakdowns: 'region' }),
      insights({ ...base, level: 'campaign', fields: `campaign_id,campaign_name,objective,${FIELDS}` }),
    ]);
    const bySpend = (a: Slice, b: Slice) => b.spend - a.spend;
    const t = totalRows[0] ?? {};
    return {
      period,
      since: t.date_start ?? daily[0]?.date_start ?? '',
      until: t.date_stop ?? daily.at(-1)?.date_stop ?? '',
      totals: metrics(t),
      daily: daily.map((r) => ({ date: r.date_start ?? '', ...metrics(r) })),
      platforms: platforms.map((r) => ({ label: platformLabel(r.publisher_platform), ...metrics(r) })).sort(bySpend),
      positions: positions
        .map((r) => ({ label: `${platformLabel(r.publisher_platform)} · ${POSITION[r.platform_position ?? ''] ?? r.platform_position}`, ...metrics(r) }))
        .sort(bySpend),
      ages: ages.map((r) => ({ label: r.age ?? '', ...metrics(r) })).sort((a, b) => a.label.localeCompare(b.label)),
      genders: genders.map((r) => ({ label: genderLabel(r.gender), ...metrics(r) })).sort(bySpend),
      regions: regions.map((r) => ({ label: r.region ?? '', ...metrics(r) })).sort(bySpend).slice(0, 12),
      campaigns: campaigns
        .map((r) => ({ id: r.campaign_id ?? '', objective: r.objective ?? '', label: r.campaign_name ?? '', ...metrics(r) }))
        .sort(bySpend),
      generatedAt: new Date().toISOString(),
    };
  });
}

/** Gasto por plataforma e por mês num intervalo (usado em Finanças). */
export async function spendByMonth(since: string, until: string): Promise<{ month: string; platform: string; spend: number }[]> {
  const id = adAccountId()!;
  return cached(`meta:spend:${id}:${since}:${until}`, async () => {
    const rows = await insights({
      level: 'account',
      fields: 'spend',
      breakdowns: 'publisher_platform',
      time_increment: 'monthly',
      time_range: JSON.stringify({ since, until }),
    });
    return rows.map((r) => ({ month: (r.date_start ?? '').slice(0, 7), platform: platformLabel(r.publisher_platform), spend: num(r.spend) }));
  });
}
