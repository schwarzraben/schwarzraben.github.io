import { del } from '@vercel/blob';
import { requireAuth } from '../lib/auth.js';
import { deletePost, getPost, listPosts, savePost, type Post } from '../lib/db.js';
import { error, json, readJson } from '../lib/http.js';
import { applyInput, validate, type PostInput } from '../lib/validate.js';

const LOCKED = new Set(['processing']);

/** Apaga arquivos do Blob sem deixar uma falha ou demora ali travar a resposta. */
async function removeBlobs(urls: string[]): Promise<void> {
  if (!urls.length) return;
  await Promise.race([del(urls).catch((e) => console.warn('Blob del falhou:', e)), new Promise((r) => setTimeout(r, 8_000))]);
}

export async function GET(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  return json({ posts: await listPosts() });
}

export async function POST(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const input = await readJson<PostInput>(request);
  const problem = validate(input, input.action === 'schedule');
  if (problem) return error(problem);
  const now = new Date().toISOString();
  const post = applyInput(
    { id: crypto.randomUUID(), createdAt: now, updatedAt: now, log: [] } as unknown as Post,
    input,
  );
  post.log = [`${now} Criado como ${post.status === 'scheduled' ? 'agendado' : 'rascunho'}.`];
  return json({ post: await savePost(post) }, 201);
}

export async function PATCH(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const post = await getPost(id);
  if (!post) return error('Post não encontrado.', 404);
  if (post.status === 'published') return error('Post já publicado não pode ser editado por aqui.');
  if (LOCKED.has(post.status)) return error('Este post está sendo publicado agora. Tente em alguns minutos.', 409);

  const input = await readJson<PostInput>(request);
  const problem = validate(input, input.action === 'schedule');
  if (problem) return error(problem);

  // Apaga do Blob as mídias que saíram do post.
  const kept = new Set((input.media ?? []).map((m) => m.url));
  const removed = post.media.filter((m) => !kept.has(m.url)).map((m) => m.url);
  await removeBlobs(removed);

  applyInput(post, input);
  post.log = [...(post.log ?? []), `${new Date().toISOString()} Editado (${post.status === 'scheduled' ? 'agendado' : 'rascunho'}).`];
  return json({ post: await savePost(post) });
}

export async function DELETE(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const post = await getPost(id);
  if (!post) return error('Post não encontrado.', 404);
  if (LOCKED.has(post.status)) return error('Este post está sendo publicado agora. Tente em alguns minutos.', 409);
  await removeBlobs(post.media.map((m) => m.url));
  await deletePost(id);
  return json({ ok: true });
}
