// API dos perfis (Vercel Function). Cada pessoa tem um arquivo privado no Vercel Blob:
//   GET  /api/perfis            -> dados públicos de todos (perfil, atividades, check-ins, curtidas)
//   GET  /api/perfis?id=ID      -> documento completo (exige o PIN da pessoa no cabeçalho x-pin)
//   PUT  /api/perfis?id=ID      -> salva o documento (exige o PIN; cria o perfil se ainda não existir)
// Acesso só com o cookie da senha do app (verificado aqui também, não só no middleware).
import { get, list, put } from '@vercel/blob';

const COOKIE = 'treino_auth';
const MAX_BYTES = 3_500_000;
const ID_RE = /^[a-z0-9]{6,32}$/;
const MAX_PROFILES = 2; // app gratuito, só para duas pessoas

const sha256 = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
  .map(b => b.toString(16).padStart(2, '0')).join('');

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function authorized(request) {
  if (process.env.APP_OPEN === '1') return true; // app aberto, sem senha
  const password = process.env.APP_PASSWORD;
  if (!password) return false;
  const raw = request.headers.get('cookie') || '';
  const cookie = raw.split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  return safeEqual(cookie || '', await sha256(`treino:${password}`));
}
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
const pinHash = (id, pin) => sha256(`${id}:${pin}:treino-pin`);

async function readDoc(id) {
  const r = await get(`perfis/${id}.json`, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return JSON.parse(await new Response(r.stream).text());
}

// O que a outra pessoa pode ver: perfil, treinos feitos, check-ins e interações. Peso, cintura,
// alimentação e água ficam só no documento completo, que exige o PIN.
function publicView(doc) {
  const d = doc.data || {};
  return {
    id: doc.id, updatedAt: doc.updatedAt,
    profile: doc.profile || {},
    sessions: (d.sessions || []).map(s => ({ id: s.id, name: s.name, date: s.date, end: s.end, items: s.items })),
    checkins: d.checkins || {},
    social: doc.social || { kudos: [], comments: [] }
  };
}

export async function GET(request) {
  if (!(await authorized(request))) return json({ error: 'não autorizado' }, 401);
  const id = new URL(request.url).searchParams.get('id');
  try {
    if (id) {
      if (!ID_RE.test(id)) return json({ error: 'id inválido' }, 400);
      const doc = await readDoc(id);
      if (!doc) return json({ error: 'perfil não encontrado' }, 404);
      if (!safeEqual(doc.pinHash, await pinHash(id, request.headers.get('x-pin') || ''))) return json({ error: 'PIN incorreto' }, 403);
      const { pinHash: _, ...rest } = doc;
      return json(rest);
    }
    const { blobs } = await list({ prefix: 'perfis/' });
    const docs = await Promise.all(blobs.map(b => readDoc(b.pathname.slice(7, -5)).catch(() => null)));
    return json(docs.filter(Boolean).map(publicView));
  } catch (e) {
    return json({ error: 'falha ao ler os perfis' }, 500);
  }
}

export async function PUT(request) {
  if (!(await authorized(request))) return json({ error: 'não autorizado' }, 401);
  const id = new URL(request.url).searchParams.get('id');
  const pin = request.headers.get('x-pin') || '';
  if (!id || !ID_RE.test(id)) return json({ error: 'id inválido' }, 400);
  if (!/^\d{4}$/.test(pin)) return json({ error: 'PIN deve ter 4 números' }, 400);
  const text = await request.text();
  if (text.length > MAX_BYTES) return json({ error: 'dados grandes demais' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: 'JSON inválido' }, 400); }
  try {
    const current = await readDoc(id);
    const hash = await pinHash(id, pin);
    if (current && !safeEqual(current.pinHash, hash)) return json({ error: 'PIN incorreto' }, 403);
    if (!current) { const { blobs } = await list({ prefix: 'perfis/' }); if (blobs.length >= MAX_PROFILES) return json({ error: 'limite de perfis' }, 409); }
    const doc = {
      id, pinHash: hash, updatedAt: Number(body.updatedAt) || Date.now(),
      profile: body.profile || {}, data: body.data || {}, social: body.social || { kudos: [], comments: [] }
    };
    await put(`perfis/${id}.json`, JSON.stringify(doc), {
      access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60
    });
    return json({ ok: true, updatedAt: doc.updatedAt });
  } catch (e) {
    return json({ error: 'falha ao salvar' }, 500);
  }
}
