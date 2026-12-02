import { Redis } from '@upstash/redis';

export type PostKind = 'FEED' | 'CAROUSEL' | 'REELS' | 'STORY';
export type PostStatus = 'draft' | 'scheduled' | 'processing' | 'published' | 'failed';

export interface MediaItem {
  url: string;
  pathname: string;
  type: 'IMAGE' | 'VIDEO';
  width?: number;
  height?: number;
}

export interface Post {
  id: string;
  kind: PostKind;
  caption: string;
  media: MediaItem[];
  status: PostStatus;
  scheduledAt: string | null; // ISO 8601
  createdAt: string;
  updatedAt: string;
  // Estado da publicação no Instagram
  childContainerIds?: string[];
  containerId?: string;
  igMediaId?: string;
  permalink?: string;
  publishedAt?: string;
  attempts?: number;
  error?: string;
  log?: string[];
}

let client: Redis | null = null;

export function redis(): Redis {
  if (client) return client;
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Banco Redis não configurado (KV_REST_API_URL / KV_REST_API_TOKEN).');
  client = new Redis({ url, token });
  return client;
}

const postKey = (id: string) => `post:${id}`;
const INDEX = 'posts:index'; // score = createdAt
const QUEUE = 'posts:queue'; // score = momento em que deve ser processado

export async function getPost(id: string): Promise<Post | null> {
  return redis().get<Post>(postKey(id));
}

export async function listPosts(): Promise<Post[]> {
  const ids = await redis().zrange<string[]>(INDEX, 0, -1, { rev: true });
  if (ids.length === 0) return [];
  const posts = await redis().mget<(Post | null)[]>(...ids.map(postKey));
  return posts.filter((p): p is Post => p !== null);
}

export async function savePost(post: Post): Promise<Post> {
  post.updatedAt = new Date().toISOString();
  if (post.log && post.log.length > 30) post.log = post.log.slice(-30);
  const r = redis();
  const tx = r.multi();
  tx.set(postKey(post.id), post);
  tx.zadd(INDEX, { score: Date.parse(post.createdAt), member: post.id });
  if ((post.status === 'scheduled' || post.status === 'processing') && post.scheduledAt) {
    const due = post.status === 'processing' ? Date.now() : Date.parse(post.scheduledAt);
    tx.zadd(QUEUE, { score: due, member: post.id });
  } else {
    tx.zrem(QUEUE, post.id);
  }
  await tx.exec();
  return post;
}

export async function deletePost(id: string): Promise<void> {
  const tx = redis().multi();
  tx.del(postKey(id));
  tx.zrem(INDEX, id);
  tx.zrem(QUEUE, id);
  await tx.exec();
}

export async function duePostIds(now = Date.now()): Promise<string[]> {
  return redis().zrange<string[]>(QUEUE, 0, now, { byScore: true });
}

/** Trava simples para que duas execuções nunca processem o mesmo post ao mesmo tempo. */
export async function withLock<T>(id: string, seconds: number, fn: () => Promise<T>): Promise<T | null> {
  const key = `lock:post:${id}`;
  const token = crypto.randomUUID();
  const ok = await redis().set(key, token, { nx: true, ex: seconds });
  if (!ok) return null;
  try {
    return await fn();
  } finally {
    const current = await redis().get<string>(key);
    if (current === token) await redis().del(key);
  }
}

/** Limita tentativas de login por IP: no máximo `max` em `windowSeconds`. */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const k = `rl:${key}`;
  const count = await redis().incr(k);
  if (count === 1) await redis().expire(k, windowSeconds);
  return count <= max;
}
