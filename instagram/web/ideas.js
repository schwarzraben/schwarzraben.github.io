// Seção Pautas IA: pesquisa de tendências, geração e aprovação de pautas.
import { $, api, el, iconEl, spinnerText, safeLink, toast, on, emit, fmtDate, localISODate, KIND_LABEL, WEEKDAYS } from './lib.js';
import { store, loadIdeas, loadPosts } from './store.js';
import { editPost } from './posts.js';

const ui = { filter: 'pending', brandLoaded: false };

function setGenMsg(text, cls = '', busy = false) {
  const m = $('gen-msg');
  m.className = `msg ${cls}`;
  m.replaceChildren(...(busy ? spinnerText(text) : [text]));
}

function nextMonday() {
  const d = new Date();
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return localISODate(d);
}

function renderResearch() {
  const r = store.research;
  const box = $('research-box');
  if (!r) { box.hidden = true; return; }
  box.hidden = false;
  const when = new Date(r.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  $('research').replaceChildren(
    el('span', { class: 'hint', text: `Feita em ${when} para ${fmtDate(r.startDate)} a ${fmtDate(r.endDate)}.` }),
    el('p', { class: 'brief', text: r.brief }),
    r.sources.length ? el('div', {}, el('b', { text: 'Fontes' }), el('ul', {}, r.sources.map((s) => el('li', {}, safeLink(s.url, s.title))))) : null,
  );
}

function setFilter(f) {
  ui.filter = f;
  document.querySelectorAll('#idea-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.filter === f)));
  renderIdeas();
}

function weekKey(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
}

function renderIdeas() {
  if (!ui.brandLoaded && store.loadedIdeas) { $('brand').value = store.brand; ui.brandLoaded = true; }
  renderResearch();
  document.querySelectorAll('#idea-tabs button').forEach((b) => {
    const n = store.ideas.filter((i) => i.status === b.dataset.filter).length;
    b.setAttribute('aria-selected', String(b.dataset.filter === ui.filter));
    b.replaceChildren(b.textContent.replace(/\s*\d+$/, ''), el('span', { class: 'count', text: String(n) }));
  });
  const list = $('ideas');
  const ideas = store.ideas.filter((i) => i.status === ui.filter).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (!ideas.length) {
    list.replaceChildren(el('div', { class: 'card empty' },
      el('span', { class: 'chip-icon' }, iconEl('sparkles')),
      el('span', { text: { pending: 'Nenhuma pauta aguardando. Gere um calendário ao lado.', approved: 'Nenhuma pauta aprovada ainda.', rejected: 'Nenhuma pauta recusada.' }[ui.filter] }),
    ));
    return;
  }
  const groups = new Map();
  for (const i of ideas) {
    const k = weekKey(i.date);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  }
  list.replaceChildren(...[...groups].map(([k, items]) =>
    el('section', { class: 'week' }, el('h3', { text: `Semana de ${fmtDate(k)}` }), el('div', { class: 'week-list' }, items.map(ideaCard)))));
}

function ideaCard(idea) {
  const d = new Date(`${idea.date}T12:00:00Z`);
  const pending = idea.status === 'pending';
  const tags = idea.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  const captionInput = el('textarea', { rows: '8', 'aria-label': 'Legenda da pauta', disabled: !pending });
  captionInput.value = idea.caption;
  const tagsInput = el('input', { type: 'text', 'aria-label': 'Hashtags da pauta', disabled: !pending });
  tagsInput.value = tags;
  const msg = el('p', { class: 'msg', role: 'status' });

  async function act(action) {
    msg.className = 'msg';
    msg.replaceChildren(...spinnerText('Salvando…'));
    try {
      const body = { action };
      if (pending) {
        body.caption = captionInput.value;
        body.hashtags = tagsInput.value.split(/\s+/).filter(Boolean);
      }
      const { idea: updated } = await api(`/api/ideas?id=${encodeURIComponent(idea.id)}`, { method: 'PATCH', body });
      Object.assign(idea, updated);
      if (action === 'approve') {
        await loadPosts();
        toast(`Pauta aprovada. O rascunho está em Posts esperando a arte.`);
      }
      emit('ideas', store.ideas); // atualiza esta lista, o calendário e o início
    } catch (err) {
      msg.className = 'msg bad';
      msg.textContent = err.message;
    }
  }

  const buttons = el('div', { class: 'buttons' });
  if (pending) {
    buttons.append(
      el('button', { type: 'button', class: 'btn small lime', onclick: () => act('approve') }, iconEl('check'), 'Aprovar'),
      el('button', { type: 'button', class: 'btn small', onclick: () => act('reject') }, iconEl('x'), 'Recusar'),
    );
  } else {
    if (idea.status === 'approved' && idea.postId) {
      buttons.append(el('button', {
        type: 'button', class: 'btn small dark', text: 'Abrir rascunho',
        onclick: async () => {
          await loadPosts();
          const post = store.posts.find((p) => p.id === idea.postId);
          if (post && post.status !== 'published' && post.status !== 'processing') editPost(post);
          else if (!post) toast('O rascunho foi excluído. Volte a pauta para aprovação e aprove de novo.');
          else toast('Este post já foi publicado.');
        },
      }));
    }
    buttons.append(el('button', { type: 'button', class: 'btn small', text: 'Voltar para aprovação', onclick: () => act('reopen') }));
  }
  buttons.append(el('button', {
    type: 'button', class: 'btn small ghost danger', text: 'Excluir',
    onclick: async () => {
      if (!confirm('Excluir esta pauta?')) return;
      try {
        await api(`/api/ideas?id=${encodeURIComponent(idea.id)}`, { method: 'DELETE' });
        store.ideas = store.ideas.filter((i) => i.id !== idea.id);
        emit('ideas', store.ideas);
      } catch (err) { msg.className = 'msg bad'; msg.textContent = err.message; }
    },
  }));

  const outline = idea.outline.length > 1 ? el('ol', {}, idea.outline.map((o) => el('li', { text: o }))) : el('p', { text: idea.outline[0] || '' });

  return el('article', { class: 'card idea', id: `idea-${idea.id}` },
    el('div', { class: 'idea-head' },
      el('div', { class: 'day' },
        el('b', { text: WEEKDAYS[d.getUTCDay()] }),
        el('span', { text: `${idea.date.slice(8, 10)}/${idea.date.slice(5, 7)}` }),
        el('small', { text: idea.time }),
      ),
      el('div', {},
        el('div', { class: 'chips' }, el('span', { class: 'chip', text: KIND_LABEL[idea.format] || idea.format }), el('span', { class: 'chip', text: idea.pillar })),
        el('h4', { text: idea.title }),
        el('p', { class: 'hook', text: `“${idea.hook}”` }),
      ),
    ),
    el('details', {},
      el('summary', { text: 'Ver pauta completa' }),
      el('div', { class: 'block' }, el('b', { text: 'Por que agora' }), el('p', { text: idea.rationale })),
      el('div', { class: 'block' }, el('b', { text: idea.format === 'REELS' ? 'Roteiro (cenas)' : idea.format === 'CAROUSEL' ? 'Roteiro (slides)' : 'Conteúdo' }), outline),
      el('div', { class: 'block' }, el('b', { text: 'Direção visual' }), el('p', { text: idea.visual })),
      idea.format !== 'STORY' ? el('div', { class: 'block' }, el('b', { text: pending ? 'Legenda (pode editar antes de aprovar)' : 'Legenda' }), captionInput) : null,
      idea.format !== 'STORY' ? el('div', { class: 'block' }, el('b', { text: 'Hashtags' }), tagsInput) : null,
      el('div', { class: 'block' }, el('b', { text: 'Tendência de referência' }), el('p', { text: idea.trend }),
        idea.sourceUrls.length ? el('ul', {}, idea.sourceUrls.map((u) => el('li', {}, safeLink(u)))) : null),
    ),
    buttons,
    msg,
  );
}

async function generate() {
  const btn = $('gen-run');
  const startDate = $('gen-start').value;
  if (!startDate) return setGenMsg('Escolha a data de início.', 'bad');
  btn.disabled = true;
  let created = 0;
  try {
    setGenMsg('Pesquisando tendências na web… leva de 1 a 3 minutos.', '', true);
    const { research, slots } = await api('/api/ai?step=research', {
      method: 'POST',
      body: { startDate, weeks: Number($('gen-weeks').value), notes: $('gen-notes').value.trim() },
    });
    store.research = research;
    renderResearch();
    for (let i = 0; i < slots.length; i++) {
      setGenMsg(`Criando as pautas da semana ${i + 1} de ${slots.length}…`, '', true);
      const { ideas } = await api('/api/ai?step=plan', { method: 'POST', body: { researchId: research.id, slots: slots[i] } });
      created += ideas.length;
      store.ideas.push(...ideas);
      ui.filter = 'pending';
      emit('ideas', store.ideas);
    }
    setGenMsg(`Pronto! ${created} pautas aguardando a sua aprovação.`, 'ok');
  } catch (err) {
    setGenMsg(created ? `${created} pautas criadas, mas houve um erro: ${err.message}` : err.message, 'bad');
  } finally {
    btn.disabled = false;
    loadIdeas().catch(() => {});
  }
}

/** Abre a pauta pelo calendário. */
export function focusIdea(id) {
  const idea = store.ideas.find((i) => i.id === id);
  if (!idea) return;
  setFilter(idea.status);
  requestAnimationFrame(() => {
    const card = document.getElementById(`idea-${id}`);
    card?.querySelector('details')?.setAttribute('open', '');
    card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

export function initIdeas() {
  $('gen-start').value = nextMonday();
  $('gen-run').addEventListener('click', generate);
  document.querySelectorAll('#idea-tabs button').forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.filter)));
  $('brand-save').addEventListener('click', async () => {
    try {
      const { brand } = await api('/api/ideas?brand', { method: 'PATCH', body: { brand: $('brand').value } });
      $('brand').value = brand;
      store.brand = brand;
      toast('Contexto da marca salvo.');
    } catch (err) { setGenMsg(err.message, 'bad'); }
  });
  $('brand-reset').addEventListener('click', () => {
    if (confirm('Voltar ao texto padrão? Depois clique em "Salvar contexto" para confirmar.')) $('brand').value = store.defaultBrand;
  });
  on('ideas', renderIdeas);
}
