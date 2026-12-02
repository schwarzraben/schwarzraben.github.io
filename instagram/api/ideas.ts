import { requireAuth } from '../lib/auth.js';
import { error, json, readJson } from '../lib/http.js';
import { getPost } from '../lib/db.js';
import { DEFAULT_BRAND } from '../lib/ai.js';
import { deleteIdea, draftFromIdea, getBrand, getIdea, lastResearch, listIdeas, saveIdea, setBrand } from '../lib/ideas.js';

/** GET: pautas, última pesquisa e contexto da marca. */
export async function GET(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const [ideas, research, brand] = await Promise.all([listIdeas(), lastResearch(), getBrand()]);
  return json({ ideas, research, brand, defaultBrand: DEFAULT_BRAND });
}

/**
 * PATCH ?id=…  { action: 'approve' | 'reject' | 'reopen', caption?, hashtags? }
 * PATCH ?brand { brand }  → salva o contexto da marca
 */
export async function PATCH(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const body = await readJson<Record<string, any>>(request);

  if (url.searchParams.has('brand')) {
    await setBrand(String(body.brand ?? '').slice(0, 6000));
    return json({ brand: await getBrand() });
  }

  const idea = await getIdea(url.searchParams.get('id') ?? '');
  if (!idea) return error('Pauta não encontrada.', 404);

  if (typeof body.caption === 'string') idea.caption = body.caption.slice(0, 2200);
  if (Array.isArray(body.hashtags)) idea.hashtags = body.hashtags.filter((h: unknown) => typeof h === 'string').slice(0, 30);

  if (body.action === 'approve') {
    // Reaproveita o rascunho já criado, se ele ainda existir.
    const existing = idea.postId ? await getPost(idea.postId) : null;
    if (!existing) idea.postId = (await draftFromIdea(idea)).id;
    idea.status = 'approved';
  } else if (body.action === 'reject') {
    idea.status = 'rejected';
  } else if (body.action === 'reopen') {
    idea.status = 'pending';
  }
  return json({ idea: await saveIdea(idea) });
}

export async function DELETE(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get('id') ?? '';
  await deleteIdea(id);
  return json({ ok: true });
}
