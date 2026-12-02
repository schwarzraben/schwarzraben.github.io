import { env } from './http.js';

/**
 * Cliente mínimo da Instagram Graph API (login via Facebook / Página).
 * O token fica só na variável de ambiente META_ACCESS_TOKEN, nunca no navegador.
 */

export class GraphError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
    readonly subcode?: number,
    readonly transient = false,
  ) {
    super(message);
  }
}

// Códigos que indicam limite de uso ou instabilidade: vale tentar de novo depois.
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 613]);

function base(): string {
  const version = process.env.GRAPH_API_VERSION || 'v23.0';
  return `https://graph.facebook.com/${version}`;
}

export async function call<T>(method: 'GET' | 'POST', path: string, params: Record<string, string> = {}): Promise<T> {
  const body = new URLSearchParams({ ...params, access_token: env('META_ACCESS_TOKEN') });
  const url = method === 'GET' ? `${base()}/${path}?${body}` : `${base()}/${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      body: method === 'POST' ? body : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    throw new GraphError(`Falha de rede ao falar com a Meta: ${(e as Error).message}`, 0, undefined, undefined, true);
  }
  const data = (await res.json().catch(() => ({}))) as any;
  if (!res.ok || data.error) {
    const err = data.error ?? {};
    const message = err.error_user_msg || err.message || `HTTP ${res.status}`;
    const transient = res.status >= 500 || err.is_transient === true || TRANSIENT_CODES.has(err.code);
    throw new GraphError(message, res.status, err.code, err.error_subcode, transient);
  }
  return data as T;
}

const igUser = () => env('IG_USER_ID');

export type ContainerStatus = 'EXPIRED' | 'ERROR' | 'FINISHED' | 'IN_PROGRESS' | 'PUBLISHED';

export async function createContainer(params: Record<string, string>): Promise<string> {
  const { id } = await call<{ id: string }>('POST', `${igUser()}/media`, params);
  return id;
}

export async function containerStatus(id: string): Promise<{ code: ContainerStatus; detail?: string }> {
  const data = await call<{ status_code: ContainerStatus; status?: string }>('GET', id, { fields: 'status_code,status' });
  return { code: data.status_code, detail: data.status };
}

export async function publishContainer(creationId: string): Promise<string> {
  const { id } = await call<{ id: string }>('POST', `${igUser()}/media_publish`, { creation_id: creationId });
  return id;
}

export async function mediaPermalink(mediaId: string): Promise<string | undefined> {
  try {
    const data = await call<{ permalink?: string }>('GET', mediaId, { fields: 'permalink' });
    return data.permalink;
  } catch {
    return undefined;
  }
}

export interface AccountInfo {
  username: string;
  name?: string;
  profile_picture_url?: string;
  followers_count?: number;
  media_count?: number;
  quota?: { used: number; total: number };
}

export async function accountInfo(): Promise<AccountInfo> {
  const info = await call<AccountInfo>('GET', igUser(), {
    fields: 'username,name,profile_picture_url,followers_count,media_count',
  });
  try {
    const limit = await call<{ data: { quota_usage: number; config?: { quota_total: number } }[] }>(
      'GET',
      `${igUser()}/content_publishing_limit`,
      { fields: 'quota_usage,config' },
    );
    const row = limit.data?.[0];
    if (row) info.quota = { used: row.quota_usage, total: row.config?.quota_total ?? 100 };
  } catch {
    // A cota é informativa; se a chamada falhar, o painel funciona mesmo assim.
  }
  return info;
}
