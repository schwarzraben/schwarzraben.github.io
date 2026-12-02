import { GraphError, containerStatus, createContainer, mediaPermalink, publishContainer } from './instagram.js';
import { getPost, savePost, withLock, type MediaItem, type Post } from './db.js';

const MAX_ATTEMPTS = 4;
const POLL_MS = 5_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function note(post: Post, message: string) {
  post.log = [...(post.log ?? []), `${new Date().toISOString()} ${message}`];
}

function mediaParams(item: MediaItem, extra: Record<string, string> = {}): Record<string, string> {
  return item.type === 'VIDEO'
    ? { media_type: 'VIDEO', video_url: item.url, ...extra }
    : { image_url: item.url, ...extra };
}

type StepResult = 'waiting' | 'published';

/**
 * Avança um post um passo na máquina de estados da Graph API:
 * cria os containers, espera o processamento e publica.
 * Os IDs ficam salvos a cada passo, então uma execução interrompida
 * continua de onde parou na próxima rodada, sem publicar duas vezes.
 */
async function step(post: Post): Promise<StepResult> {
  if (!post.containerId) {
    if (post.kind === 'CAROUSEL') {
      if (!post.childContainerIds?.length) {
        const ids: string[] = [];
        for (const item of post.media) ids.push(await createContainer(mediaParams(item, { is_carousel_item: 'true' })));
        post.childContainerIds = ids;
        note(post, `Itens do carrossel enviados (${ids.length}).`);
        await savePost(post);
      }
      for (const id of post.childContainerIds) {
        const s = await containerStatus(id);
        if (s.code === 'ERROR' || s.code === 'EXPIRED') {
          throw new GraphError(`Item do carrossel recusado pelo Instagram: ${s.detail ?? s.code}`, 400);
        }
        if (s.code !== 'FINISHED') return 'waiting';
      }
      post.containerId = await createContainer({
        media_type: 'CAROUSEL',
        children: post.childContainerIds.join(','),
        caption: post.caption,
      });
    } else {
      const item = post.media[0];
      const params: Record<string, string> =
        post.kind === 'REELS'
          ? { media_type: 'REELS', video_url: item.url, caption: post.caption, share_to_feed: 'true' }
          : post.kind === 'STORY'
            ? { ...mediaParams(item), media_type: 'STORIES' }
            : { ...mediaParams(item), caption: post.caption };
      post.containerId = await createContainer(params);
    }
    note(post, 'Mídia enviada ao Instagram; aguardando processamento.');
    await savePost(post);
  }

  const s = await containerStatus(post.containerId);
  if (s.code === 'PUBLISHED') {
    // Já foi publicado numa execução anterior que caiu antes de salvar.
    post.status = 'published';
    post.publishedAt ??= new Date().toISOString();
    note(post, 'Confirmado como publicado.');
    return 'published';
  }
  if (s.code === 'ERROR' || s.code === 'EXPIRED') {
    throw new GraphError(`Instagram recusou a mídia: ${s.detail ?? s.code}`, 400);
  }
  if (s.code !== 'FINISHED') return 'waiting';

  post.igMediaId = await publishContainer(post.containerId);
  post.permalink = await mediaPermalink(post.igMediaId);
  post.status = 'published';
  post.publishedAt = new Date().toISOString();
  post.error = undefined;
  note(post, 'Publicado.');
  return 'published';
}

/**
 * Processa um post até publicar ou até o prazo `deadline` (ms epoch).
 * Retorna o post atualizado, ou null se outra execução já estiver cuidando dele.
 */
export async function processPost(id: string, deadline: number): Promise<Post | null> {
  return withLock(id, 330, async () => {
    const post = await getPost(id);
    if (!post) return null;
    if (post.status !== 'scheduled' && post.status !== 'processing') return post;
    if (post.scheduledAt && Date.parse(post.scheduledAt) > Date.now()) return post;

    if (post.status === 'scheduled') {
      post.status = 'processing';
      note(post, 'Iniciando publicação.');
      await savePost(post);
    }

    try {
      while (true) {
        if ((await step(post)) === 'published') break;
        if (Date.now() + POLL_MS > deadline) {
          note(post, 'Ainda processando; continua na próxima rodada.');
          break;
        }
        await sleep(POLL_MS);
      }
    } catch (e) {
      const err = e as GraphError;
      post.attempts = (post.attempts ?? 0) + 1;
      post.error = err.message;
      if (err.transient && post.attempts < MAX_ATTEMPTS) {
        note(post, `Erro temporário (tentativa ${post.attempts}/${MAX_ATTEMPTS}): ${err.message}`);
      } else {
        post.status = 'failed';
        note(post, `Falhou: ${err.message}`);
      }
    }
    return savePost(post);
  });
}
