import { upload } from '@vercel/blob/client';

const $ = (id) => document.getElementById(id);

const KIND_HINTS = {
  FEED: '1 foto. Proporção entre 4:5 (retrato) e 1,91:1 (paisagem).',
  CAROUSEL: '2 a 10 fotos e/ou vídeos, na ordem em que vão aparecer.',
  REELS: '1 vídeo MP4/MOV, de 3 s a 15 min, até 300 MB. Formato ideal 9:16.',
  STORY: '1 foto ou vídeo. Formato ideal 9:16. Stories não têm legenda pela API.',
};
const STATUS_LABEL = {
  draft: 'Rascunho',
  scheduled: 'Agendado',
  processing: 'Publicando…',
  published: 'Publicado',
  failed: 'Falhou',
};
const KIND_LABEL = { FEED: 'Feed', CAROUSEL: 'Carrossel', REELS: 'Reels', STORY: 'Story' };

const state = {
  posts: [],
  filter: 'queue',
  media: [], // { url, pathname, type, width, height, preview, uploading, progress }
  editingId: null,
};

// ---------- API ----------
async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login') {
    showLogin();
    throw new Error('Sessão expirada. Entre novamente.');
  }
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data;
}

// ---------- Login ----------
function showLogin() {
  $('app').hidden = true;
  $('login').hidden = false;
  $('password').focus();
}

async function showApp() {
  $('login').hidden = true;
  $('app').hidden = false;
  loadAccount();
  await loadPosts();
}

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

// ---------- Conta ----------
async function loadAccount() {
  const box = $('account');
  try {
    const { account: a } = await api('/api/account');
    box.replaceChildren();
    if (a.profile_picture_url) {
      const img = document.createElement('img');
      img.src = a.profile_picture_url;
      img.alt = '';
      box.append(img);
    }
    const text = document.createElement('div');
    const handle = document.createElement('div');
    handle.className = 'handle';
    handle.textContent = `@${a.username}`;
    const stats = document.createElement('div');
    stats.className = 'stats';
    const parts = [];
    if (a.followers_count != null) parts.push(`${a.followers_count.toLocaleString('pt-BR')} seguidores`);
    if (a.media_count != null) parts.push(`${a.media_count} posts`);
    if (a.quota) parts.push(`${a.quota.used}/${a.quota.total} publicações nas últimas 24 h`);
    stats.textContent = parts.join(' · ');
    text.append(handle, stats);
    box.append(text);
  } catch (err) {
    box.innerHTML = '';
    const span = document.createElement('span');
    span.className = 'error small';
    span.textContent = err.message;
    box.append(span);
  }
}

// ---------- Composer ----------
const kind = () => document.querySelector('input[name=kind]:checked').value;

function updateKindUI() {
  const k = kind();
  $('kind-hint').textContent = KIND_HINTS[k];
  $('caption-field').hidden = k === 'STORY';
  $('files').multiple = k === 'CAROUSEL';
  checkMedia();
}
document.querySelectorAll('input[name=kind]').forEach((r) => r.addEventListener('change', updateKindUI));

function updateCounter() {
  const text = $('caption').value;
  const tags = (text.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  const c = $('counter');
  c.textContent = `${text.length} / 2200 · ${tags} / 30 hashtags`;
  c.classList.toggle('over', text.length > 2200 || tags > 30);
}
$('caption').addEventListener('input', updateCounter);

/** Converte qualquer imagem para JPEG (exigência da API) e limita a largura a 1440 px. */
async function toJpeg(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1440 / bitmap.width);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  if (file.type === 'image/jpeg' && scale === 1 && file.size <= 8 * 1024 * 1024) {
    bitmap.close();
    return { blob: file, width, height };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  return { blob, width, height };
}

function videoSize(file) {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      resolve({ width: v.videoWidth, height: v.videoHeight, duration: v.duration });
      URL.revokeObjectURL(v.src);
    };
    v.onerror = () => resolve({});
    v.src = URL.createObjectURL(file);
  });
}

function safeName(name) {
  return name.normalize('NFD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-80) || 'arquivo';
}

async function addFiles(fileList) {
  const k = kind();
  let files = [...fileList];
  if (k !== 'CAROUSEL') {
    files = files.slice(0, 1);
    state.media = [];
  }
  for (const file of files) {
    if (k === 'CAROUSEL' && state.media.length >= 10) break;
    const isVideo = file.type.startsWith('video/');
    if (!isVideo && !file.type.startsWith('image/')) continue;
    const item = { type: isVideo ? 'VIDEO' : 'IMAGE', uploading: true, progress: 0, preview: URL.createObjectURL(file) };
    state.media.push(item);
    renderThumbs();
    try {
      let body = file;
      let filename = safeName(file.name);
      if (isVideo) {
        Object.assign(item, await videoSize(file));
      } else {
        const { blob, width, height } = await toJpeg(file);
        body = blob;
        Object.assign(item, { width, height });
        filename = filename.replace(/\.[^.]+$/, '') + '.jpg';
      }
      const result = await upload(`instagram/${filename}`, body, {
        access: 'public',
        handleUploadUrl: '/api/upload',
        contentType: isVideo ? (file.type === 'video/quicktime' ? 'video/quicktime' : 'video/mp4') : 'image/jpeg',
        multipart: body.size > 20 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => {
          item.progress = percentage;
          renderThumbs();
        },
      });
      item.url = result.url;
      item.pathname = result.pathname;
      item.uploading = false;
    } catch (err) {
      state.media.splice(state.media.indexOf(item), 1);
      setMsg(`Falha ao enviar ${file.name}: ${err.message}`, 'bad');
    }
    renderThumbs();
  }
}

function renderThumbs() {
  const list = $('thumbs');
  list.replaceChildren();
  state.media.forEach((m, i) => {
    const li = document.createElement('li');
    const el = document.createElement(m.type === 'VIDEO' ? 'video' : 'img');
    el.src = m.preview || m.url;
    if (m.type === 'VIDEO') {
      el.muted = true;
      el.preload = 'metadata';
    } else el.alt = `Mídia ${i + 1}`;
    li.append(el);
    if (state.media.length > 1) {
      const order = document.createElement('span');
      order.className = 'order';
      order.textContent = i + 1;
      li.append(order);
    }
    const controls = document.createElement('div');
    controls.className = 'controls';
    if (i > 0) controls.append(button('←', `Mover mídia ${i + 1} para a esquerda`, () => move(i, -1)));
    controls.append(button('✕', `Remover mídia ${i + 1}`, () => { state.media.splice(i, 1); renderThumbs(); }));
    li.append(controls);
    if (m.uploading) {
      const bar = document.createElement('div');
      bar.className = 'progress';
      bar.style.width = `${m.progress || 2}%`;
      li.append(bar);
    }
    list.append(li);
  });
  checkMedia();
}

function move(i, d) {
  const [m] = state.media.splice(i, 1);
  state.media.splice(i + d, 0, m);
  renderThumbs();
}

function button(text, label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}

function checkMedia() {
  const k = kind();
  const warnings = [];
  for (const m of state.media) {
    if (!m.width || !m.height) continue;
    const r = m.width / m.height;
    if ((k === 'FEED' || k === 'CAROUSEL') && m.type === 'IMAGE' && (r < 0.8 || r > 1.91)) {
      warnings.push('Uma foto está fora da proporção aceita no feed (entre 4:5 e 1,91:1). O Instagram pode recusar; recorte antes de enviar.');
      break;
    }
    if ((k === 'REELS' || k === 'STORY') && Math.abs(r - 9 / 16) > 0.05) {
      warnings.push('O formato ideal para Reels/Story é 9:16 (vertical).');
      break;
    }
    if (m.duration && k === 'REELS' && (m.duration < 3 || m.duration > 900)) {
      warnings.push('Reels precisa ter entre 3 segundos e 15 minutos.');
    }
  }
  if (k === 'FEED' && state.media.some((m) => m.type === 'VIDEO')) warnings.push('Vídeo no feed é publicado como Reels. Troque o formato para Reels.');
  if (k === 'REELS' && state.media.some((m) => m.type === 'IMAGE')) warnings.push('Reels aceita apenas vídeo.');
  $('media-warn').textContent = warnings.join(' ');
}

const drop = $('drop');
$('files').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); });

function setMsg(text, kindClass = '') {
  const m = $('composer-msg');
  m.textContent = text;
  m.className = `msg ${kindClass}`;
}

function toLocalInput(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function resetComposer() {
  state.editingId = null;
  state.media = [];
  $('caption').value = '';
  $('when').value = '';
  document.querySelector('input[name=kind][value=FEED]').checked = true;
  $('composer-title').textContent = 'Novo post';
  $('cancel-edit').hidden = true;
  updateCounter();
  updateKindUI();
  renderThumbs();
}
$('cancel-edit').addEventListener('click', () => { resetComposer(); setMsg(''); });

function payload(action) {
  const when = $('when').value;
  return {
    kind: kind(),
    caption: kind() === 'STORY' ? '' : $('caption').value,
    media: state.media.map(({ url, pathname, type, width, height }) => ({ url, pathname, type, width, height })),
    scheduledAt: when ? new Date(when).toISOString() : null,
    action,
  };
}

async function save(action) {
  if (state.media.some((m) => m.uploading)) return setMsg('Espere o envio das mídias terminar.', 'bad');
  if (action === 'schedule' && !$('when').value) return setMsg('Escolha a data e hora para agendar.', 'bad');
  const body = payload(action);
  const path = state.editingId ? `/api/posts?id=${encodeURIComponent(state.editingId)}` : '/api/posts';
  const { post } = await api(path, { method: state.editingId ? 'PATCH' : 'POST', body });
  return post;
}

async function withBusy(fn) {
  const buttons = document.querySelectorAll('.actions .btn');
  buttons.forEach((b) => (b.disabled = true));
  try {
    await fn();
  } catch (err) {
    setMsg(err.message, 'bad');
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

$('save-draft').addEventListener('click', () => withBusy(async () => {
  const post = await save('draft');
  if (!post) return;
  resetComposer();
  setMsg('Rascunho salvo.', 'ok');
  setFilter('draft');
  await loadPosts();
}));

$('schedule').addEventListener('click', () => withBusy(async () => {
  const post = await save('schedule');
  if (!post) return;
  resetComposer();
  setMsg(`Agendado para ${new Date(post.scheduledAt).toLocaleString('pt-BR')}.`, 'ok');
  setFilter('queue');
  await loadPosts();
}));

$('publish-now').addEventListener('click', () => withBusy(async () => {
  if (!confirm('Publicar este post no Instagram agora?')) return;
  const draft = await save('draft');
  if (!draft) return;
  resetComposer();
  setMsg('Publicando… (vídeos podem levar alguns minutos)');
  await publishNow(draft.id);
}));

async function publishNow(id) {
  try {
    const { post } = await api('/api/publish-now', { method: 'POST', body: { id } });
    if (post.status === 'published') setMsg('Publicado no Instagram!', 'ok');
    else if (post.status === 'failed') setMsg(`Falhou: ${post.error}`, 'bad');
    else setMsg('O Instagram ainda está processando a mídia. O agendador termina a publicação na próxima rodada.');
    setFilter(post.status === 'published' ? 'published' : post.status === 'failed' ? 'failed' : 'queue');
  } catch (err) {
    setMsg(err.message, 'bad');
  }
  await loadPosts();
  loadAccount();
}

function editPost(p) {
  state.editingId = p.id;
  state.media = p.media.map((m) => ({ ...m }));
  document.querySelector(`input[name=kind][value=${p.kind}]`).checked = true;
  $('caption').value = p.caption;
  $('when').value = p.scheduledAt ? toLocalInput(p.scheduledAt) : '';
  $('composer-title').textContent = 'Editando post';
  $('cancel-edit').hidden = false;
  updateCounter();
  updateKindUI();
  renderThumbs();
  setMsg('');
  $('composer-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Lista ----------
const FILTERS = {
  queue: (p) => p.status === 'scheduled' || p.status === 'processing',
  draft: (p) => p.status === 'draft',
  published: (p) => p.status === 'published',
  failed: (p) => p.status === 'failed',
};

function setFilter(f) {
  state.filter = f;
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.filter === f)));
  renderPosts();
}
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.filter)));

async function loadPosts() {
  try {
    const { posts } = await api('/api/posts');
    state.posts = posts;
  } catch (err) {
    setMsg(err.message, 'bad');
  }
  renderPosts();
}

function renderPosts() {
  document.querySelectorAll('#tabs button').forEach((b) => {
    const n = state.posts.filter(FILTERS[b.dataset.filter]).length;
    b.replaceChildren(b.textContent.replace(/\s*\d+$/, ''));
    const c = document.createElement('span');
    c.className = 'count';
    c.textContent = n;
    b.append(c);
  });

  const list = $('posts');
  list.replaceChildren();
  let posts = state.posts.filter(FILTERS[state.filter]);
  const time = (p) => Date.parse(p.publishedAt || p.scheduledAt || p.createdAt);
  posts.sort(state.filter === 'queue' ? (a, b) => time(a) - time(b) : (a, b) => time(b) - time(a));

  if (posts.length === 0) {
    const li = document.createElement('li');
    li.className = 'card empty';
    li.textContent = {
      queue: 'Nenhum post agendado. Crie um ao lado.',
      draft: 'Nenhum rascunho.',
      published: 'Nada publicado por aqui ainda.',
      failed: 'Nenhuma falha. 🎉',
    }[state.filter];
    list.append(li);
    return;
  }

  for (const p of posts) list.append(postCard(p));
}

function postCard(p) {
  const li = document.createElement('li');
  li.className = 'card post';

  const first = p.media[0];
  const cover = document.createElement(first?.type === 'VIDEO' ? 'video' : 'img');
  cover.className = 'cover';
  if (first) cover.src = first.url;
  if (first?.type === 'VIDEO') { cover.muted = true; cover.preload = 'metadata'; } else cover.alt = '';
  li.append(cover);

  const body = document.createElement('div');
  body.className = 'body';

  const meta = document.createElement('div');
  meta.className = 'meta';
  const badge = document.createElement('span');
  badge.className = `badge ${p.status}`;
  badge.textContent = STATUS_LABEL[p.status];
  const info = document.createElement('span');
  const when = p.publishedAt || p.scheduledAt;
  info.textContent = [
    KIND_LABEL[p.kind] + (p.media.length > 1 ? ` · ${p.media.length} mídias` : ''),
    when ? new Date(when).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'sem data',
  ].join(' · ');
  meta.append(badge, info);

  const caption = document.createElement('p');
  caption.className = 'caption';
  caption.textContent = p.caption || (p.kind === 'STORY' ? '(story sem legenda)' : '(sem legenda)');
  body.append(meta, caption);

  if (p.error) {
    const err = document.createElement('p');
    err.className = 'err';
    err.textContent = p.error;
    body.append(err);
  }

  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  if (p.permalink) {
    const a = document.createElement('a');
    a.className = 'btn small';
    a.href = p.permalink;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Ver no Instagram';
    buttons.append(a);
  }
  if (p.status !== 'published' && p.status !== 'processing') {
    buttons.append(smallBtn('Editar', () => editPost(p)));
    buttons.append(smallBtn(p.status === 'failed' ? 'Tentar de novo' : 'Publicar agora', () => {
      if (!confirm('Publicar este post no Instagram agora?')) return;
      setMsg('Publicando… (vídeos podem levar alguns minutos)');
      publishNow(p.id);
    }));
  }
  if (p.status !== 'processing') {
    const del = smallBtn(p.status === 'published' ? 'Remover da lista' : 'Excluir', async () => {
      const q = p.status === 'published'
        ? 'Remover da lista? O post continua no Instagram.'
        : 'Excluir este post e as mídias enviadas?';
      if (!confirm(q)) return;
      try {
        await api(`/api/posts?id=${encodeURIComponent(p.id)}`, { method: 'DELETE' });
        if (state.editingId === p.id) resetComposer();
        await loadPosts();
      } catch (err) {
        setMsg(err.message, 'bad');
      }
    });
    del.classList.add('danger');
    buttons.append(del);
  }
  body.append(buttons);

  if (p.log?.length) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Histórico';
    const pre = document.createElement('pre');
    pre.textContent = p.log
      .map((l) => {
        const [iso, ...rest] = l.split(' ');
        const d = new Date(iso);
        return `${Number.isNaN(+d) ? iso : d.toLocaleString('pt-BR')} — ${rest.join(' ')}`;
      })
      .join('\n');
    details.append(summary, pre);
    body.append(details);
  }

  li.append(body);
  return li;
}

function smallBtn(text, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn small';
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

// Atualiza a fila periodicamente para mostrar o que o agendador publicou.
setInterval(() => { if (!$('app').hidden && document.visibilityState === 'visible') loadPosts(); }, 60_000);

// ---------- Início ----------
updateKindUI();
updateCounter();
fetch('/api/login')
  .then((r) => r.json())
  .then((d) => (d.authenticated ? showApp() : showLogin()))
  .catch(showLogin);
