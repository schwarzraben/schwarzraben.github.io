import { handleSchedule } from '@vercel/schedules';
import { duePostIds, redis } from '../lib/db.js';
import { processPost } from '../lib/publisher.js';

// Função privada: só o agendador da Vercel consegue chamá-la (ver "schedules" no vercel.json).
export const POST = handleSchedule(async (metadata) => {
  // Entregas repetidas da mesma ocorrência são ignoradas.
  const first = await redis().set(`run:${metadata.executionId}`, 1, { nx: true, ex: 86_400 });
  if (!first) return;

  const deadline = Date.now() + 240_000;
  const ids = await duePostIds();
  for (const id of ids) {
    if (Date.now() > deadline - 20_000) break;
    const post = await processPost(id, deadline);
    if (post) console.log(`[${metadata.name}] ${post.id} → ${post.status}${post.error ? ` (${post.error})` : ''}`);
  }
});
