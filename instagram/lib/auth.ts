import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { env, error } from './http.js';

const COOKIE = 'ig_session';
const SESSION_DAYS = 14;

function sign(value: string): string {
  return createHmac('sha256', env('SESSION_SECRET')).update(value).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  // Compara hashes de tamanho fixo para não vazar o tamanho nem o conteúdo por tempo de resposta.
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(password: string): boolean {
  return safeEqual(password, env('ADMIN_PASSWORD'));
}

export function sessionCookie(): string {
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  const value = `${expires}.${sign(String(expires))}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86_400}`;
}

export function clearCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export function isAuthenticated(request: Request): boolean {
  const cookies = request.headers.get('cookie') ?? '';
  const match = cookies.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!match) return false;
  const [expires, signature] = match.slice(COOKIE.length + 1).split('.');
  if (!expires || !signature) return false;
  if (!safeEqual(signature, sign(expires))) return false;
  return Number(expires) > Date.now();
}

/** Retorna uma resposta 401 se o pedido não estiver autenticado, ou null se estiver. */
export function requireAuth(request: Request): Response | null {
  return isAuthenticated(request) ? null : error('Não autenticado.', 401);
}
