import { requireAuth } from '../lib/auth.js';
import { getPost, savePost } from '../lib/db.js';
import { error, json, readJson } from '../lib/http.js';
import { processPost } from '../lib/publisher.js';
import { validate } from '../lib/validate.js';

export async function POST(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  const { id } = await readJson<{ id?: string }>(request);
  const post = id ? await getPost(id) : null;
  if (!post) return error('Post não encontrado.', 404);
  if (post.status === 'published') return error('Este post já foi publicado.');

  if (post.status !== 'processing') {
    const problem = validate({ ...post, action: 'schedule' }, true);
    if (problem) return error(problem);
    if (post.status === 'failed') {
      post.containerId = undefined;
      post.childContainerIds = undefined;
      post.attempts = 0;
      post.error = undefined;
    }
    post.status = 'scheduled';
    post.scheduledAt = new Date().toISOString();
    post.log = [...(post.log ?? []), `${new Date().toISOString()} Publicação manual solicitada.`];
    await savePost(post);
  }

  // Tenta publicar dentro desta requisição; vídeos longos terminam na próxima rodada do agendador.
  const result = await processPost(post.id, Date.now() + 90_000);
  return json({ post: result ?? (await getPost(post.id)) });
}
