import type { MediaItem, Post, PostKind } from './db.js';

const KINDS: PostKind[] = ['FEED', 'CAROUSEL', 'REELS', 'STORY'];

export interface PostInput {
  kind?: string;
  caption?: string;
  media?: MediaItem[];
  scheduledAt?: string | null;
  action?: 'draft' | 'schedule';
}

/** Valida as regras da API do Instagram. Retorna a mensagem de erro, ou null se estiver tudo certo. */
export function validate(input: PostInput, forPublishing: boolean): string | null {
  const kind = input.kind as PostKind;
  if (!KINDS.includes(kind)) return 'Tipo de post inválido.';
  const media = input.media ?? [];
  const caption = input.caption ?? '';

  if (caption.length > 2200) return 'A legenda passa de 2.200 caracteres.';
  if ((caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 30) return 'Máximo de 30 hashtags por post.';
  if ((caption.match(/@[\w.]+/g) ?? []).length > 20) return 'Máximo de 20 menções (@) por post.';

  const blobHost = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//;
  for (const m of media) {
    if (!m || typeof m.url !== 'string' || !blobHost.test(m.url)) return 'Mídia inválida.';
    if (m.type !== 'IMAGE' && m.type !== 'VIDEO') return 'Tipo de mídia inválido.';
  }

  if (!forPublishing) return null;

  if (media.length === 0) return 'Adicione pelo menos uma mídia.';
  if (kind === 'FEED' && (media.length !== 1 || media[0].type !== 'IMAGE')) return 'Post de feed leva exatamente 1 imagem. Para vídeo, use Reels.';
  if (kind === 'REELS' && (media.length !== 1 || media[0].type !== 'VIDEO')) return 'Reels leva exatamente 1 vídeo.';
  if (kind === 'STORY' && media.length !== 1) return 'Story leva exatamente 1 imagem ou vídeo.';
  if (kind === 'CAROUSEL' && (media.length < 2 || media.length > 10)) return 'Carrossel leva de 2 a 10 mídias.';

  if (input.action === 'schedule' && input.scheduledAt) {
    const t = Date.parse(input.scheduledAt);
    if (Number.isNaN(t)) return 'Data de agendamento inválida.';
  }
  return null;
}

/** Aplica os campos editáveis do formulário em um post. */
export function applyInput(post: Post, input: PostInput): Post {
  post.kind = input.kind as PostKind;
  post.caption = (input.caption ?? '').trim();
  post.media = (input.media ?? []).map(({ url, pathname, type, width, height }) => ({ url, pathname, type, width, height }));
  if (input.action === 'schedule') {
    post.status = 'scheduled';
    post.scheduledAt = input.scheduledAt ? new Date(input.scheduledAt).toISOString() : new Date().toISOString();
  } else {
    post.status = 'draft';
    post.scheduledAt = input.scheduledAt ? new Date(input.scheduledAt).toISOString() : null;
  }
  // Qualquer edição recomeça a publicação do zero.
  post.containerId = undefined;
  post.childContainerIds = undefined;
  post.attempts = 0;
  post.error = undefined;
  return post;
}
