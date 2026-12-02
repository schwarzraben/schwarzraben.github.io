import { checkPassword, clearCookie, isAuthenticated, sessionCookie } from '../lib/auth.js';
import { rateLimit } from '../lib/db.js';
import { error, json, readJson } from '../lib/http.js';

export async function GET(request: Request) {
  return json({ authenticated: isAuthenticated(request) });
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await rateLimit(`login:${ip}`, 10, 900))) {
    return error('Muitas tentativas. Espere 15 minutos.', 429);
  }
  const { password } = await readJson<{ password?: string }>(request);
  if (typeof password !== 'string' || !checkPassword(password)) {
    return error('Senha incorreta.', 401);
  }
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie() });
}

export async function DELETE() {
  return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
}
