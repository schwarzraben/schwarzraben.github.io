// Seção Posts: editor (upload, legenda com IA, agendamento) e lista da fila.
import { upload } from '@vercel/blob/client';
import { $, api, el, iconEl, spinnerText, toast, on, KIND_LABEL, STATUS_LABEL } from './lib.js';
import { store, loadPosts } from './store.js';

const KIND_HINTS = {
  FEED: '1 foto. Proporção entre 4:5 (retrato) e 1,91:1 (paisagem).',
  CAROUSEL: '2 a 10 fotos e/ou vídeos, na ordem em que vão aparecer.',
  REELS: '1 vídeo MP4/MOV, de 3 s a 15 min, até 300 MB. Formato ideal 9:16.',
  STORY: '1 foto ou vídeo. Formato ideal 9:16. Stories não têm legenda pela API.',
};

const state = { filter: 'queue', media: [], editingId: null };
let goto = () => {};

const kind = () => document.querySelector('input[name=kind]:checked').value;

function setMsg(text, cls = '') {
  const m = $('composer-msg');
  m.textContent = text;
  m.className = `msg ${cls}`;
}

function updateKindUI() {
  const k = kind();
  $('kind-hint').textContent = KIND_HINTS[k];
  $('caption-field').hidden = k === 'STORY';
  $('files').multiple = k === 'CAROUSEL';
  checkMedia();
}

function updateCounter() {
  const text = $('caption').value;
  const tags = (text.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  const c = $('counter');
  c.textContent = `${text.length} / 2200 · ${tags} / 30 hashtags`;
  c.classList.toggle('over', text.length > 2200 || tags > 30);
}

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

const safeName = (name) => name.normalize('NFD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-80) || 'arquivo';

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
  $('thumbs').replaceChildren(...state.media.map((m, i) => {
    const media = m.type === 'VIDEO'
      ? el('video', { src: m.preview || m.url, muted: true, preload: 'metadata' })
      : el('img', { src: m.preview || m.url, alt: `Mídia ${i + 1}` });
    return el('li', {},
      media,
      state.media.length > 1 ? el('span', { class: 'order', text: String(i + 1) }) : null,
      el('div', { class: 'controls' },
        i > 0 ? el('button', { type: 'button', 'aria-label': `Mover mídia ${i + 1} para a esquerda`, text: '←', onclick: () => move(i, -1) }) : null,
        el('button', { type: 'button', 'aria-label': `Remover mídia ${i + 1}`, text: '✕', onclick: () => { state.media.splice(i, 1); renderThumbs(); } }),
      ),
      m.uploading ? el('div', { class: 'progress', style: `width:${m.progress || 2}%` }) : null,
    );
  }));
  checkMedia();
}

function move(i, d) {
  const [m] = state.media.splice(i, 1);
  state.media.splice(i + d, 0, m);
  renderThumbs();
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
    if (m.duration && k === 'REELS' && (m.duration < 3 || m.duration > 900)) warnings.push('Reels precisa ter entre 3 segundos e 15 minutos.');
  }
  if (k === 'FEED' && state.media.some((m) => m.type === 'VIDEO')) warnings.push('Vídeo no feed é publicado como Reels. Troque o formato para Reels.');
  if (k === 'REELS' && state.media.some((m) => m.type === 'IMAGE')) warnings.push('Reels aceita apenas vídeo.');
  $('media-warn').textContent = warnings.join(' ');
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
  $('caption-options').replaceChildren();
  document.querySelector('input[name=kind][value=FEED]').checked = true;
  $('composer-title').textContent = 'Novo post';
  $('cancel-edit').hidden = true;
  updateCounter();
  updateKindUI();
  renderThumbs();
}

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
  const path = state.editingId ? `/api/posts?id=${encodeURIComponent(state.editingId)}` : '/api/posts';
  const { post } = await api(path, { method: state.editingId ? 'PATCH' : 'POST', body: payload(action) });
  return post;
}

async function withBusy(fn) {
  const buttons = document.querySelectorAll('.composer .actions .btn');
  buttons.forEach((b) => (b.disabled = true));
  try {
    await fn();
  } catch (err) {
    setMsg(err.message, 'bad');
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

export async function publishNow(id) {
  try {
    const { post } = await api('/api/publish-now', { method: 'POST', body: { id } });
    if (post.status === 'published') { setMsg('Publicado no Instagram!', 'ok'); toast('Publicado no Instagram!'); }
    else if (post.status === 'failed') setMsg(`Falhou: ${post.error}`, 'bad');
    else setMsg('O Instagram ainda está processando a mídia. O agendador termina na próxima rodada.');
    setFilter(post.status === 'published' ? 'published' : post.status === 'failed' ? 'failed' : 'queue');
  } catch (err) {
    setMsg(err.message, 'bad');
  }
  await loadPosts().catch(() => {});
}

export function editPost(p) {
  goto('posts');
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
  setMsg(p.media.length ? '' : 'Suba a arte deste post e agende.');
  $('composer-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Abre o editor já com data, para criar um post num dia do calendário. */
export function newPostOn(dateISO) {
  goto('posts');
  resetComposer();
  $('when').value = `${dateISO}T12:00`;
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

export function coverOf(p, cls) {
  const first = p.media[0];
  if (!first) return el('div', { class: cls, 'aria-hidden': 'true' }, iconEl('posts'));
  return first.type === 'VIDEO'
    ? el('video', { class: cls, src: first.url, muted: true, preload: 'metadata' })
    : el('img', { class: cls, src: first.url, alt: '', loading: 'lazy' });
}

function renderPosts() {
  document.querySelectorAll('#tabs button').forEach((b) => {
    const n = store.posts.filter(FILTERS[b.dataset.filter]).length;
    b.replaceChildren(b.textContent.replace(/\s*\d+$/, ''), el('span', { class: 'count', text: String(n) }));
  });
  const time = (p) => Date.parse(p.publishedAt || p.scheduledAt || p.createdAt);
  const posts = store.posts.filter(FILTERS[state.filter])
    .sort(state.filter === 'queue' ? (a, b) => time(a) - time(b) : (a, b) => time(b) - time(a));
  const list = $('posts');
  if (!posts.length) {
    list.replaceChildren(el('li', { class: 'card empty' },
      el('span', { class: 'chip-icon' }, iconEl('posts')),
      el('span', { text: { queue: 'Nada agendado ainda. Crie um post ou aprove uma pauta.', draft: 'Nenhum rascunho.', published: 'Nada publicado por aqui ainda.', failed: 'Nenhuma falha. 🎉' }[state.filter] }),
    ));
    return;
  }
  list.replaceChildren(...posts.map(postCard));
}

function postCard(p) {
  const when = p.publishedAt || p.scheduledAt;
  const buttons = el('div', { class: 'buttons' });
  if (p.permalink) buttons.append(el('a', { class: 'btn small', href: p.permalink, target: '_blank', rel: 'noopener', text: 'Ver no Instagram' }));
  if (p.status !== 'published' && p.status !== 'processing') {
    buttons.append(
      el('button', { type: 'button', class: 'btn small', text: 'Editar', onclick: () => editPost(p) }),
      el('button', {
        type: 'button', class: 'btn small lime', text: p.status === 'failed' ? 'Tentar de novo' : 'Publicar agora',
        onclick: () => {
          if (!confirm('Publicar este post no Instagram agora?')) return;
          setMsg('Publicando… (vídeos podem levar alguns minutos)');
          publishNow(p.id);
        },
      }),
    );
  }
  if (p.status !== 'processing') {
    buttons.append(el('button', {
      type: 'button', class: 'btn small ghost danger', text: p.status === 'published' ? 'Remover da lista' : 'Excluir',
      onclick: async () => {
        if (!confirm(p.status === 'published' ? 'Remover da lista? O post continua no Instagram.' : 'Excluir este post e as mídias enviadas?')) return;
        try {
          await api(`/api/posts?id=${encodeURIComponent(p.id)}`, { method: 'DELETE' });
          if (state.editingId === p.id) resetComposer();
          await loadPosts();
        } catch (err) { setMsg(err.message, 'bad'); }
      },
    }));
  }
  return el('li', { class: 'card post' },
    coverOf(p, 'cover'),
    el('div', { class: 'body' },
      el('div', { class: 'meta' },
        el('span', { class: `badge ${p.status}`, text: STATUS_LABEL[p.status] }),
        el('span', { text: [KIND_LABEL[p.kind] + (p.media.length > 1 ? ` · ${p.media.length} mídias` : ''), when ? new Date(when).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'sem data'].join(' · ') }),
      ),
      el('p', { class: 'caption', text: p.caption || (p.kind === 'STORY' ? '(story sem legenda)' : '(sem legenda)') }),
      p.error ? el('p', { class: 'err', text: p.error }) : null,
      !p.media.length && p.status === 'draft' ? el('p', { class: 'hint', text: 'Falta subir a arte.' }) : null,
      buttons,
      p.log?.length ? el('details', {},
        el('summary', { text: 'Histórico' }),
        el('pre', { text: p.log.map((l) => {
          const [iso, ...rest] = l.split(' ');
          const d = new Date(iso);
          return `${Number.isNaN(+d) ? iso : d.toLocaleString('pt-BR')} — ${rest.join(' ')}`;
        }).join('\n') }),
      ) : null,
    ),
  );
}

// ---------- Legenda com IA ----------
async function aiCaption() {
  const btn = $('ai-caption');
  const box = $('caption-options');
  if (state.media.some((m) => m.uploading)) return setMsg('Espere o envio das mídias terminar.', 'bad');
  const imageUrls = state.media.filter((m) => m.type === 'IMAGE' && m.url).map((m) => m.url);
  const notes = $('caption').value.trim();
  if (!imageUrls.length && !notes) return setMsg('Suba uma foto ou escreva a ideia do post na legenda primeiro.', 'bad');
  btn.disabled = true;
  box.replaceChildren(el('p', { class: 'hint' }, spinnerText('A IA está escrevendo 3 opções…')));
  try {
    const { options } = await api('/api/ai?step=caption', {
      method: 'POST',
      body: { kind: kind(), imageUrls, notes, hasVideo: state.media.some((m) => m.type === 'VIDEO') },
    });
    box.replaceChildren(...options.map((o) => {
      const tags = o.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
      return el('div', { class: 'option' },
        el('b', { text: o.angle }),
        el('p', { text: o.caption }),
        tags ? el('span', { class: 'tags', text: tags }) : null,
        el('div', {}, el('button', {
          type: 'button', class: 'btn small dark', text: 'Usar esta',
          onclick: () => {
            $('caption').value = [o.caption, tags].filter(Boolean).join('\n\n');
            updateCounter();
            box.replaceChildren();
          },
        })),
      );
    }));
  } catch (err) {
    box.replaceChildren();
    setMsg(err.message, 'bad');
  } finally {
    btn.disabled = false;
  }
}

export function initPosts({ navigate }) {
  goto = navigate;
  document.querySelectorAll('input[name=kind]').forEach((r) => r.addEventListener('change', updateKindUI));
  $('caption').addEventListener('input', updateCounter);
  const drop = $('drop');
  $('files').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); });
  $('cancel-edit').addEventListener('click', () => { resetComposer(); setMsg(''); });
  $('ai-caption').addEventListener('click', aiCaption);
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.filter)));

  $('save-draft').addEventListener('click', () => withBusy(async () => {
    const post = await save('draft');
    if (!post) return;
    resetComposer();
    toast('Rascunho salvo.');
    setFilter('draft');
    await loadPosts();
  }));
  $('schedule').addEventListener('click', () => withBusy(async () => {
    const post = await save('schedule');
    if (!post) return;
    resetComposer();
    toast(`Agendado para ${new Date(post.scheduledAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`);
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

  on('posts', renderPosts);
  updateKindUI();
  updateCounter();
}
