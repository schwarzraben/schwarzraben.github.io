import { requireAuth } from '../lib/auth.js';
import { error, json } from '../lib/http.js';
import { PERIODS, accountSummary, adAccountId, adsReport, type Period } from '../lib/meta-ads.js';

/** GET ?period=last_30d → relatório de anúncios (posicionamentos, idades, gênero, regiões, campanhas). */
export async function GET(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  if (!adAccountId()) {
    return json({ connected: false, reason: 'Falta conectar a conta de anúncios (variável META_AD_ACCOUNT_ID na Vercel).' });
  }
  const p = new URL(request.url).searchParams.get('period') as Period;
  const period: Period = PERIODS.includes(p) ? p : 'last_30d';
  try {
    const [account, report] = await Promise.all([accountSummary(), adsReport(period)]);
    return json({ connected: true, account, report });
  } catch (e) {
    return error(`Não consegui ler os anúncios na Meta: ${(e as Error).message}. Confira se o token tem a permissão ads_read e acesso à conta de anúncios.`, 502);
  }
}
