// Painel Still: login, navegação entre seções e conta do Instagram.
import { $, api, el, iconEl, hydrateIcons, setUnauthorizedHandler, compactNum, on } from './lib.js';
import { store, loadPosts, loadIdeas } from './store.js';
import { initPosts } from './posts.js';
import { initIdeas } from './ideas.js';
import { initCalendar, renderCalendar } from './calendar.js';
import { showAds } from './ads.js';
import { showFinance } from './finance.js';
import { initHome, showHome } from './home.js';

const PAGES = [
  { id: 'home', label: 'Início', icon: 'home', title: 'Início', eyebrow: 'Visão geral', show: () => showHome() },
  { id: 'posts', label: 'Posts', icon: 'posts', title: 'Posts', eyebrow: 'Criar, agendar e publicar' },
  { id: 'calendar', label: 'Calendário', icon: 'calendar', title: 'Calendário', eyebrow: 'Tudo o que está programado no mês', show: () => renderCalendar() },
  { id: 'ideas', label: 'Pautas', icon: 'sparkles', title: 'Pautas com IA', eyebrow: 'Tendências do design viram conteúdo' },
  { id: 'ads', label: 'Anúncios', icon: 'ads', title: 'Anúncios', eyebrow: 'Onde, para quem e quanto custa', show: () => showAds() },
  { id: 'finance', label: 'Finanças', icon: 'wallet', title: 'Finanças', eyebrow: 'Quanto entra, quanto sai e o retorno', show: () => showFinance() },
];

let current = 'home';

function navigate(id, { push = true } = {}) {
  const page = PAGES.find((p) => p.id === id) ?? PAGES[0];
  current = page.id;
  document.querySelectorAll('.page').forEach((s) => (s.hidden = s.dataset.page !== page.id));
  document.querySelectorAll('[data-nav]').forEach((b) => {
    if (b.dataset.nav === page.id) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('page-title').textContent = page.title;
  $('page-eyebrow').textContent = page.eyebrow;
  document.title = `${page.title} · Still`;
  if (push && location.hash !== `#${page.id}`) history.replaceState(null, '', `#${page.id}`);
  window.scrollTo({ top: 0 });
  page.show?.();
}

function buildNav() {
  $('nav').replaceChildren(...PAGES.map((p) => el('button', { type: 'button', class: 'nav-item', 'data-nav': p.id, onclick: () => navigate(p.id) },
    iconEl(p.icon), el('span', { text: p.label }), el('span', { class: 'badge-count', 'data-badge': p.id, hidden: true }))));
  $('tabbar').replaceChildren(...PAGES.map((p) => el('button', { type: 'button', class: 'tab', 'data-nav': p.id, 'aria-label': p.label, onclick: () => navigate(p.id) },
    iconEl(p.icon), el('span', { text: p.label }))));
}

function updateBadges() {
  const set = (id, n) => {
    const b = document.querySelector(`[data-badge="${id}"]`);
    if (!b) return;
    b.hidden = !n;
    b.textContent = String(n);
  };
  set('ideas', store.ideas.filter((i) => i.status === 'pending').length);
  set('posts', store.posts.filter((p) => p.status === 'failed' || (p.status === 'draft' && !p.media.length)).length);
}

async function loadAccount() {
  const box = $('account');
  try {
    const { account: a } = await api('/api/account');
    box.replaceChildren(el('div', { class: 'account-chip' },
      a.profile_picture_url ? el('img', { src: a.profile_picture_url, alt: '' }) : el('span', { class: 'avatar', text: (a.username || 'S')[0].toUpperCase() }),
      el('div', {}, el('b', { text: `@${a.username}` }), el('small', { text: [a.followers_count != null && `${compactNum(a.followers_count)} seguidores`, a.quota && `${a.quota.used}/${a.quota.total} posts em 24 h`].filter(Boolean).join(' · ') })),
    ));
  } catch {
    box.replaceChildren(el('div', { class: 'account-chip off', title: 'Instagram ainda não conectado' },
      el('span', { class: 'avatar', text: 'S' }),
      el('div', {}, el('b', { text: 'Still' }), el('small', { text: 'Instagram não conectado' })),
    ));
  }
}

function showLogin() {
  $('app').hidden = true;
  $('login').hidden = false;
  $('password').focus();
}

async function showApp() {
  $('login').hidden = true;
  $('app').hidden = false;
  loadAccount();
  const start = location.hash.slice(1);
  navigate(PAGES.some((p) => p.id === start) ? start : 'home', { push: false });
  await Promise.allSettled([loadPosts(), loadIdeas()]);
  updateBadges();
}

// ---------- Início ----------
setUnauthorizedHandler(showLogin);
buildNav();
hydrateIcons();
initPosts({ navigate });
initIdeas();
initCalendar({ navigate });
initHome({ navigate });
on('posts', updateBadges);
on('ideas', updateBadges);

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('login-error').textContent = '';
  try {
    await api('/api/login', { method: 'POST', body: { password: $('password').value } });
    $('password').value = '';
    showApp();
  } catch (err) {
    $('login-error').textContent = err.message;
  }
});

$('logout').addEventListener('click', async () => {
  await api('/api/login', { method: 'DELETE' }).catch(() => {});
  showLogin();
});

window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (id !== current && PAGES.some((p) => p.id === id)) navigate(id, { push: false });
});

// Atualiza a fila a cada minuto para mostrar o que o agendador publicou.
setInterval(() => { if (!$('app').hidden && document.visibilityState === 'visible') loadPosts().catch(() => {}); }, 60_000);

fetch('/api/login')
  .then((r) => r.json())
  .then((d) => (d.authenticated ? showApp() : showLogin()))
  .catch(showLogin);

