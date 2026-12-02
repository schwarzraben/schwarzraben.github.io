import { requireAuth } from '../lib/auth.js';
import { error, json, readJson } from '../lib/http.js';
import { analyzeAds, planWeek, researchTrends, writeCaptions } from '../lib/ai.js';
import { PERIODS, adAccountId, adsReport, type Period } from '../lib/meta-ads.js';
import { feedback, getBrand, getResearch, saveIdea, saveResearch, weekSlots, type Idea } from '../lib/ideas.js';

const BLOB = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//;

/**
 * POST /api/ai?step=research  { startDate, weeks, notes }  → pesquisa + datas por semana
 * POST /api/ai?step=plan      { researchId, slots, notes } → pautas de uma semana
 * POST /api/ai?step=caption   { kind, imageUrls, notes, hasVideo } → 3 legendas
 * POST /api/ai?step=ads       { period }                  → diagnóstico dos anúncios
 * Cada passo é uma requisição separada para caber no limite de tempo da função.
 */
export async function POST(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const step = new URL(request.url).searchParams.get('step');
  const body = await readJson<Record<string, any>>(request);

  try {
    if (step === 'research') {
      const weeks = Math.min(4, Math.max(1, Number(body.weeks) || 1));
      const startDate = String(body.startDate || '');
      const slots = weekSlots(startDate, weeks);
      const all = slots.flat();
      if (!all.length) return error('Não encontrei datas no período escolhido.');
      const notes = typeof body.notes === 'string' ? body.notes.slice(0, 1000) : undefined;
      const research = await researchTrends({ brand: await getBrand(), startDate: all[0], endDate: all[all.length - 1], notes });
      const record = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        startDate: all[0],
        endDate: all[all.length - 1],
        notes,
        ...research,
      };
      await saveResearch(record);
      return json({ research: record, slots });
    }

    if (step === 'plan') {
      const research = await getResearch(String(body.researchId || ''));
      if (!research) return error('Pesquisa não encontrada. Gere uma nova.', 404);
      const slots: string[] = (Array.isArray(body.slots) ? body.slots : []).filter((s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)).slice(0, 7);
      if (!slots.length) return error('Nenhuma data para planejar.');
      const sourcesText = research.sources.map((s) => `- ${s.title}: ${s.url}`).join('\n');
      const planned = await planWeek({
        brand: await getBrand(),
        research: `${research.brief}\n\nFontes:\n${sourcesText}`,
        slots,
        notes: research.notes,
        ...(await feedback()),
      });
      const now = new Date().toISOString();
      const ideas: Idea[] = [];
      for (const p of planned) {
        const idea: Idea = {
          ...p,
          date: slots.includes(p.date) ? p.date : slots[ideas.length % slots.length],
          id: crypto.randomUUID(),
          status: 'pending',
          researchId: research.id,
          createdAt: now,
        };
        ideas.push(await saveIdea(idea));
      }
      return json({ ideas });
    }

    if (step === 'caption') {
      const imageUrls: string[] = (Array.isArray(body.imageUrls) ? body.imageUrls : []).filter((u: unknown) => typeof u === 'string' && BLOB.test(u));
      const notes = typeof body.notes === 'string' ? body.notes.slice(0, 2200) : undefined;
      if (!imageUrls.length && !notes) return error('Suba uma imagem ou escreva uma ideia na legenda para a IA partir dela.');
      const options = await writeCaptions({
        brand: await getBrand(),
        kind: String(body.kind || 'FEED'),
        imageUrls,
        notes,
        hasVideo: Boolean(body.hasVideo),
      });
      return json({ options });
    }

    if (step === 'ads') {
      if (!adAccountId()) return error('Conecte a conta de anúncios primeiro (META_AD_ACCOUNT_ID).');
      const period: Period = PERIODS.includes(body.period) ? body.period : 'last_30d';
      const r = await adsReport(period);
      if (!r.totals.spend) return error('Não há gasto com anúncios nesse período para analisar.');
      // Envia só o necessário para a análise.
      const slim = {
        period: r.period, since: r.since, until: r.until, totals: r.totals,
        platforms: r.platforms, positions: r.positions.slice(0, 12), ages: r.ages, genders: r.genders,
        regions: r.regions.slice(0, 8), campaigns: r.campaigns.slice(0, 12),
      };
      const analysis = await analyzeAds({ brand: await getBrand(), report: slim });
      return json({ analysis, period });
    }

    return error('Passo inválido.', 404);
  } catch (e) {
    console.error(`[ai:${step}]`, e);
    return error((e as Error).message, 502);
  }
}
