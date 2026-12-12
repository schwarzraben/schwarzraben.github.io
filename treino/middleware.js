// Proteção por senha na Vercel (Routing Middleware, plano gratuito).
// A senha fica na variável de ambiente APP_PASSWORD do projeto na Vercel.
// No GitHub Pages este arquivo é ignorado.

export const config = { matcher: '/:path*' };

const COOKIE = 'treino_auth';
const ONE_YEAR = 60 * 60 * 24 * 365;

async function tokenFor(password) {
  const data = new TextEncoder().encode(`treino:${password}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function loginPage(error) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Entrar · Treino</title>
<style>
:root{--bg:#0c0d0b;--card:#161714;--ink:#f3f4ef;--muted:#9a9c92;--line:#2c2d28;--lime:#d4ff3a;--lime-ink:#0c0d0b;--bad:#ff6b6b}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:20px;color-scheme:dark}
form{width:100%;max-width:360px;background:var(--card);border-radius:26px;padding:28px 24px}
.logo{width:56px;height:56px;border-radius:18px;background:var(--lime);display:grid;place-items:center;margin-bottom:18px}
h1{margin:0 0 4px;font-size:28px;font-weight:800;letter-spacing:-.035em}p{margin:0 0 20px;color:var(--muted);font-size:14px}
input,button{font:inherit;width:100%;min-height:50px;border-radius:999px;padding:10px 18px}
input{border:1px solid var(--line);background:#1f201c;color:var(--ink);margin-bottom:12px}input:focus{outline:none;border-color:var(--lime)}
button{border:0;background:var(--lime);color:var(--lime-ink);font-weight:700;cursor:pointer}
.err{color:var(--bad);font-size:14px;margin:-4px 0 12px}
</style></head><body>
<form method="post" action="/__login">
<div class="logo"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#0c0d0b" stroke-width="2.4" stroke-linecap="round"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg></div>
<h1>Bora treinar</h1><p>Digite a senha para entrar no seu app.</p>
<input type="password" name="password" placeholder="Senha" autocomplete="current-password" autofocus required aria-label="Senha">
${error ? '<div class="err">Senha incorreta. Tente de novo.</div>' : ''}
<button type="submit">Entrar</button>
</form></body></html>`;
  return new Response(html, {
    status: error ? 401 : 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-treino-login': '1' }
  });
}

export default async function middleware(request) {
  // Interruptor: com APP_OPEN=1 no projeto, o app abre sem senha (os perfis continuam com PIN).
  if (process.env.APP_OPEN === '1') return;
  const password = process.env.APP_PASSWORD;
  if (!password) return new Response('APP_PASSWORD não configurada no projeto.', { status: 500 });

  const url = new URL(request.url);
  const expected = await tokenFor(password);

  if (url.pathname === '/__logout') {
    return new Response(null, { status: 303, headers: {
      location: '/', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  }

  if (url.pathname === '/__login' && request.method === 'POST') {
    const form = await request.formData();
    const given = String(form.get('password') || '');
    if (safeEqual(await tokenFor(given), expected)) {
      return new Response(null, { status: 303, headers: {
        location: '/', 'cache-control': 'no-store',
        'set-cookie': `${COOKIE}=${expected}; Path=/; Max-Age=${ONE_YEAR}; HttpOnly; Secure; SameSite=Lax` } });
    }
    return loginPage(true);
  }

  const cookie = readCookie(request, COOKIE);
  if (cookie && safeEqual(cookie, expected)) return; // liberado: segue para o app

  // Arquivos pedidos em segundo plano (service worker, manifest) recebem 401 em vez da tela de login.
  if (url.pathname !== '/' && url.pathname !== '/index.html') return new Response('Não autorizado', { status: 401 });
  return loginPage(false);
}
