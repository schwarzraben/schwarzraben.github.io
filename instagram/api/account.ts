import { requireAuth } from '../lib/auth.js';
import { error, json } from '../lib/http.js';
import { accountInfo } from '../lib/instagram.js';

export async function GET(request: Request) {
  const denied = requireAuth(request);
  if (denied) return denied;
  try {
    return json({ account: await accountInfo() });
  } catch (e) {
    return error(`Não consegui acessar a conta do Instagram: ${(e as Error).message}`, 502);
  }
}
