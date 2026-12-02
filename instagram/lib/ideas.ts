import { redis, savePost, type Post } from './db.js';
import { DEFAULT_BRAND, type PlannedIdea, type Source } from './ai.js';

export type IdeaStatus = 'pending' | 'approved' | 'rejected';

export interface Idea extends PlannedIdea {
  id: string;
  status: IdeaStatus;
  researchId: string;
  createdAt: string;
  postId?: string;
}

export interface ResearchRecord {
  id: string;
  createdAt: string;
  startDate: string;
  endDate: string;
  notes?: string;
  brief: string;
  sources: Source[];
}

const ideaKey = (id: string) => `idea:${id}`;
const INDEX = 'ideas:index'; // score = data da pauta
const BRAND = 'settings:brand';
const LAST_RESEARCH = 'research:last';

export async function getBrand(): Promise<string> {
  return (await redis().get<string>(BRAND)) || DEFAULT_BRAND;
}

export async function setBrand(text: string): Promise<void> {
  if (text.trim()) await redis().set(BRAND, text.trim());
  else await redis().del(BRAND);
}

export async function saveResearch(r: ResearchRecord): Promise<void> {
  const tx = redis().multi();
  tx.set(`research:${r.id}`, r, { ex: 60 * 86_400 });
  tx.set(LAST_RESEARCH, r.id);
  await tx.exec();
}

export async function getResearch(id: string): Promise<ResearchRecord | null> {
  return redis().get<ResearchRecord>(`research:${id}`);
}

export async function lastResearch(): Promise<ResearchRecord | null> {
  const id = await redis().get<string>(LAST_RESEARCH);
  return id ? getResearch(id) : null;
}

export async function getIdea(id: string): Promise<Idea | null> {
  return redis().get<Idea>(ideaKey(id));
}

export async function saveIdea(idea: Idea): Promise<Idea> {
  const tx = redis().multi();
  tx.set(ideaKey(idea.id), idea);
  tx.zadd(INDEX, { score: Date.parse(`${idea.date}T12:00:00Z`) || Date.now(), member: idea.id });
  await tx.exec();
  return idea;
}

export async function deleteIdea(id: string): Promise<void> {
  const tx = redis().multi();
  tx.del(ideaKey(id));
  tx.zrem(INDEX, id);
  await tx.exec();
}

export async function listIdeas(): Promise<Idea[]> {
  const ids = await redis().zrange<string[]>(INDEX, 0, -1);
  if (!ids.length) return [];
  const ideas = await redis().mget<(Idea | null)[]>(...ids.map(ideaKey));
  return ideas.filter((i): i is Idea => i !== null);
}

/** Títulos recentes aprovados e recusados, usados para a IA não repetir temas. */
export async function feedback(): Promise<{ liked: string[]; avoid: string[] }> {
  const ideas = (await listIdeas()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const line = (i: Idea) => `- ${i.title} (${i.format}, ${i.pillar})`;
  return {
    liked: ideas.filter((i) => i.status === 'approved').slice(0, 15).map(line),
    avoid: ideas.filter((i) => i.status === 'rejected').slice(0, 15).map(line),
  };
}

/** Segunda, quarta e sexta a partir de `start` (AAAA-MM-DD), agrupadas por semana. */
export function weekSlots(start: string, weeks: number): string[][] {
  const base = new Date(`${start}T12:00:00Z`);
  if (Number.isNaN(+base)) throw new Error('Data inicial inválida.');
  const result: string[][] = [];
  let current: string[] = [];
  for (let d = 0; d < weeks * 7; d++) {
    const day = new Date(base.getTime() + d * 86_400_000);
    if ([1, 3, 5].includes(day.getUTCDay())) current.push(day.toISOString().slice(0, 10));
    if (current.length === 3) {
      result.push(current);
      current = [];
    }
  }
  if (current.length) result.push(current);
  return result.slice(0, weeks);
}

/** Cria um rascunho de post na fila a partir de uma pauta aprovada. */
export async function draftFromIdea(idea: Idea): Promise<Post> {
  const now = new Date().toISOString();
  const time = /^\d{2}:\d{2}$/.test(idea.time) ? idea.time : '12:00';
  const when = new Date(`${idea.date}T${time}:00-03:00`);
  const tags = idea.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  const caption = idea.format === 'STORY' ? '' : [idea.caption.trim(), tags].filter(Boolean).join('\n\n');
  const post: Post = {
    id: crypto.randomUUID(),
    kind: idea.format,
    caption: caption.slice(0, 2200),
    media: [],
    status: 'draft',
    scheduledAt: Number.isNaN(+when) ? null : when.toISOString(),
    createdAt: now,
    updatedAt: now,
    log: [`${now} Criado a partir da pauta aprovada "${idea.title}". Falta subir a arte.`],
  };
  return savePost(post);
}
