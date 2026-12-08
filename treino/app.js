'use strict';
/* Progressão · Treino
   App de registro de treino com sugestão automática de carga (dupla progressão).
   Dados salvos apenas neste aparelho (localStorage). */

const STORE = 'progressao.v1';

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const kg = n => Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '–';
const roundTo = (x, step) => { const s = step > 0 ? step : 1; return Math.round(Math.round(x / s) * s * 100) / 100; };
const e1rm = (w, r) => r <= 1 ? w : w * (1 + r / 30); // fórmula de Epley
const fmtDate = (iso, opts = { day: '2-digit', month: '2-digit' }) => new Date(iso).toLocaleDateString('pt-BR', opts);
const fmtDur = sec => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`; };

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

/* ---------- modelos de treino ---------- */
const ex = (name, sets, repMin, repMax, inc, rest) => ({ id: uid(), name, sets, repMin, repMax, inc, rest });
const TEMPLATES = {
  abc: {
    label: 'ABC (3 a 6×/semana)',
    build: () => [
      { id: uid(), name: 'A · Peito, ombro e tríceps', exercises: [
        ex('Supino reto com barra', 4, 6, 10, 2.5, 120), ex('Supino inclinado com halteres', 3, 8, 12, 2, 90),
        ex('Desenvolvimento com halteres', 3, 8, 12, 2, 90), ex('Elevação lateral', 3, 12, 15, 1, 60),
        ex('Tríceps na polia', 3, 10, 15, 2.5, 60)] },
      { id: uid(), name: 'B · Costas e bíceps', exercises: [
        ex('Puxada frontal', 4, 8, 12, 5, 90), ex('Remada curvada com barra', 4, 6, 10, 2.5, 120),
        ex('Remada baixa', 3, 10, 12, 5, 90), ex('Rosca direta com barra', 3, 8, 12, 2, 60),
        ex('Rosca martelo', 3, 10, 12, 2, 60)] },
      { id: uid(), name: 'C · Pernas', exercises: [
        ex('Agachamento livre', 4, 6, 10, 5, 150), ex('Leg press 45°', 3, 10, 15, 10, 120),
        ex('Cadeira extensora', 3, 10, 15, 5, 60), ex('Mesa flexora', 3, 10, 15, 5, 60),
        ex('Levantamento terra romeno', 3, 8, 12, 5, 120), ex('Panturrilha em pé', 4, 12, 20, 5, 45)] }
    ]
  },
  fullbody: {
    label: 'Full body A/B (iniciante, 3×/semana)',
    build: () => [
      { id: uid(), name: 'A · Corpo inteiro', exercises: [
        ex('Agachamento livre', 3, 5, 8, 2.5, 150), ex('Supino reto com barra', 3, 5, 8, 2.5, 120),
        ex('Remada curvada com barra', 3, 6, 10, 2.5, 120), ex('Desenvolvimento militar', 2, 8, 12, 2.5, 90)] },
      { id: uid(), name: 'B · Corpo inteiro', exercises: [
        ex('Levantamento terra', 3, 3, 6, 5, 180), ex('Supino inclinado com halteres', 3, 8, 12, 2, 90),
        ex('Puxada frontal', 3, 8, 12, 5, 90), ex('Leg press 45°', 3, 10, 15, 10, 120)] }
    ]
  },
  ul: {
    label: 'Superior / Inferior (4×/semana)',
    build: () => [
      { id: uid(), name: 'Superior', exercises: [
        ex('Supino reto com barra', 4, 6, 10, 2.5, 120), ex('Remada curvada com barra', 4, 6, 10, 2.5, 120),
        ex('Desenvolvimento com halteres', 3, 8, 12, 2, 90), ex('Puxada frontal', 3, 8, 12, 5, 90),
        ex('Rosca direta com barra', 2, 10, 12, 2, 60), ex('Tríceps na polia', 2, 10, 12, 2.5, 60)] },
      { id: uid(), name: 'Inferior', exercises: [
        ex('Agachamento livre', 4, 6, 10, 5, 150), ex('Levantamento terra romeno', 3, 8, 12, 5, 120),
        ex('Leg press 45°', 3, 10, 15, 10, 120), ex('Mesa flexora', 3, 10, 15, 5, 60),
        ex('Panturrilha em pé', 4, 12, 20, 5, 45)] }
    ]
  }
};
const LIBRARY = [
  'Agachamento livre', 'Agachamento no smith', 'Agachamento búlgaro', 'Hack machine', 'Leg press 45°', 'Cadeira extensora',
  'Mesa flexora', 'Cadeira flexora', 'Levantamento terra', 'Levantamento terra romeno', 'Stiff', 'Elevação pélvica',
  'Cadeira abdutora', 'Cadeira adutora', 'Panturrilha em pé', 'Panturrilha sentado', 'Supino reto com barra',
  'Supino reto com halteres', 'Supino inclinado com barra', 'Supino inclinado com halteres', 'Supino declinado',
  'Crucifixo', 'Crossover', 'Peck deck', 'Mergulho nas paralelas', 'Flexão de braço', 'Puxada frontal', 'Barra fixa',
  'Remada curvada com barra', 'Remada unilateral com halter', 'Remada baixa', 'Remada cavalinho', 'Pulldown',
  'Desenvolvimento militar', 'Desenvolvimento com halteres', 'Elevação lateral', 'Elevação frontal', 'Crucifixo invertido',
  'Face pull', 'Encolhimento', 'Rosca direta com barra', 'Rosca alternada', 'Rosca martelo', 'Rosca Scott',
  'Tríceps na polia', 'Tríceps corda', 'Tríceps testa', 'Tríceps francês', 'Abdominal na polia', 'Elevação de pernas'
];

/* ---------- estado ---------- */
let state = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && Array.isArray(s.workouts) && Array.isArray(s.sessions)) return s;
  } catch (e) { /* dados corrompidos: recomeça */ }
  return { version: 1, workouts: TEMPLATES.abc.build(), sessions: [], active: null };
}
function save() { localStorage.setItem(STORE, JSON.stringify(state)); }

/* ---------- motor de progressão ---------- */
// Sessões anteriores do exercício (mais recente primeiro), só séries concluídas.
function historyOf(key, excludeId) {
  const out = [];
  for (const s of state.sessions) {
    if (s.id === excludeId) continue;
    const it = s.items.find(i => i.key === key);
    if (it && it.sets.length) out.push({ date: s.date, sets: it.sets });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
const topWeight = sets => Math.max(...sets.map(s => s.w));

// Quantas sessões seguidas na mesma carga sem aumentar o total de repetições.
function stallCount(hist, W, nSets) {
  const totals = [];
  for (const h of hist) {
    if (topWeight(h.sets) !== W) break;
    totals.push(h.sets.slice(0, nSets).filter(s => s.w === W).reduce((a, s) => a + s.r, 0));
  }
  let n = 0;
  for (let i = 0; i < totals.length - 1; i++) { if (totals[i] <= totals[i + 1]) n++; else break; }
  return n;
}

/* Dupla progressão:
   - todas as séries no topo da faixa  -> sobe a carga e volta ao início da faixa
   - todas dentro da faixa             -> mantém a carga, +1 repetição por série
   - abaixo da faixa                   -> mantém a carga e busca o mínimo
   - 3 sessões seguidas sem evoluir    -> deload de ~10% */
function suggest(cfg, excludeId) {
  const { sets, repMin, repMax, inc } = cfg;
  const hist = historyOf(norm(cfg.name), excludeId);
  if (!hist.length) {
    return { status: 'new', w: null, reps: Array(sets).fill(repMin),
      text: `Primeira vez: escolha uma carga que permita ${repMin} a ${repMax} repetições com boa técnica, sem chegar à falha.` };
  }
  const work = hist[0].sets.slice(0, sets);
  const W = topWeight(work);
  const complete = work.length >= sets && work.every(s => s.w >= W);
  const allMax = complete && work.every(s => s.r >= repMax);
  const allMin = complete && work.every(s => s.r >= repMin);
  const stalls = stallCount(hist, W, sets);

  if (allMax) {
    const w = Math.round((W + inc) * 100) / 100;
    return { status: 'up', w, reps: Array(sets).fill(repMin), last: work,
      text: `Você fez ${sets}×${repMax} com ${kg(W)} kg. Suba para ${kg(w)} kg e recomece em ${repMin} repetições.` };
  }
  if (stalls >= 2) {
    const w = Math.max(inc, roundTo(W * 0.9, inc));
    return { status: 'down', w, reps: Array(sets).fill(repMax), last: work,
      text: `${stalls + 1} treinos seguidos sem evoluir com ${kg(W)} kg. Reduza para ${kg(w)} kg (deload) e reconstrua a partir daí.` };
  }
  if (allMin) {
    const reps = Array.from({ length: sets }, (_, i) => Math.min(repMax, (work[i]?.r ?? repMin) + 1));
    return { status: 'keep', w: W, reps, last: work,
      text: `Mantenha ${kg(W)} kg e tente 1 repetição a mais por série. Ao fazer ${sets}×${repMax}, a carga sobe.` };
  }
  return { status: 'keep', w: W, reps: Array(sets).fill(repMin), last: work,
    text: `No último treino alguma série ficou abaixo de ${repMin} repetições. Mantenha ${kg(W)} kg e busque ${repMin} em todas.` };
}
const STATUS = { up: ['up', '▲ Subir carga'], keep: ['keep', '● Manter carga'], down: ['down', '▼ Deload'], new: ['new', 'Novo'] };

/* ---------- navegação ---------- */
let tab = 'treinar';
let progressKey = null, progressMetric = 'e1rm';
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; render(); scrollTo(0, 0); }));

function render() {
  document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const v = $('#view');
  const views = { treinar: state.active ? viewActive : viewHome, progresso: viewProgress, historico: viewHistory, ajustes: viewPlans };
  views[tab](v);
}
function setHeader(t, s) { $('#title').textContent = t; $('#subtitle').textContent = s; }

/* ---------- Treinar: início ---------- */
function nextWorkoutId() {
  if (!state.workouts.length) return null;
  const last = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
  const i = last ? state.workouts.findIndex(w => w.id === last.workoutId) : -1;
  return state.workouts[(i + 1) % state.workouts.length].id;
}
function viewHome(v) {
  const n = state.sessions.length;
  setHeader('Treinar', n ? `${n} treino${n > 1 ? 's' : ''} registrado${n > 1 ? 's' : ''}` : 'Escolha uma ficha para começar');
  const next = nextWorkoutId();
  if (!state.workouts.length) {
    v.innerHTML = `<div class="empty">Nenhuma ficha cadastrada.<br><br><button class="btn primary" id="goPlans">Criar ficha</button></div>`;
    $('#goPlans').onclick = () => { tab = 'ajustes'; render(); };
    return;
  }
  v.innerHTML = state.workouts.map(w => {
    const sug = w.exercises.map(e => suggest(e));
    const ups = sug.filter(s => s.status === 'up').length;
    const last = state.sessions.filter(s => s.workoutId === w.id).sort((a, b) => b.date.localeCompare(a.date))[0];
    return `<div class="card">
      <div class="row between"><div class="grow"><div class="ex-title">${esc(w.name)}</div>
      <div class="small muted">${w.exercises.length} exercícios · ${last ? 'último: ' + fmtDate(last.date, { weekday: 'short', day: '2-digit', month: '2-digit' }) : 'nunca feito'}</div></div>
      ${w.id === next ? '<span class="chip keep">Próximo</span>' : ''}</div>
      ${ups ? `<p class="small" style="margin:8px 0 0"><span class="chip up">▲ ${ups}</span> exercício${ups > 1 ? 's' : ''} pronto${ups > 1 ? 's' : ''} para subir carga</p>` : ''}
      <button class="btn ${w.id === next ? 'primary' : ''} block" style="margin-top:12px" data-start="${w.id}">Iniciar treino</button></div>`;
  }).join('') + `<div class="card small muted"><b style="color:var(--ink)">Como funciona:</b> cada exercício tem uma faixa de repetições (ex.: 8–12).
    Quando você completa todas as séries no topo da faixa, o app sobe a carga e você volta ao início da faixa.
    Se ficar 3 treinos sem evoluir, ele sugere reduzir ~10% (deload).</div>`;
  v.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startWorkout(b.dataset.start));
}

function startWorkout(id) {
  const w = state.workouts.find(x => x.id === id);
  if (!w || !w.exercises.length) { toast('Adicione exercícios a esta ficha primeiro'); return; }
  state.active = {
    id: uid(), workoutId: w.id, name: w.name, start: new Date().toISOString(),
    items: w.exercises.map(e => {
      const s = suggest(e);
      return { name: e.name, cfg: { sets: e.sets, repMin: e.repMin, repMax: e.repMax, inc: e.inc, rest: e.rest },
        sug: { status: s.status, text: s.text, w: s.w }, sets: s.reps.map(r => ({ w: s.w ?? '', r, done: false })) };
    })
  };
  save(); render(); scrollTo(0, 0);
}

/* ---------- Treinar: treino em andamento ---------- */
function viewActive(v) {
  const a = state.active;
  const done = a.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0);
  const total = a.items.reduce((n, it) => n + it.sets.length, 0);
  setHeader(a.name, `Em andamento · ${done}/${total} séries`);
  v.innerHTML = a.items.map((it, i) => {
    const [cls, lbl] = STATUS[it.sug.status];
    const lastTxt = (() => {
      const h = historyOf(norm(it.name), a.id)[0];
      return h ? 'Último: ' + h.sets.map(s => `${kg(s.w)}×${s.r}`).join(' · ') : '';
    })();
    return `<div class="card" data-i="${i}">
      <div class="row between"><div class="ex-title grow">${esc(it.name)}</div><span class="chip ${cls}">${lbl}</span></div>
      <div class="small muted">${it.cfg.sets} séries · ${it.cfg.repMin}–${it.cfg.repMax} reps · descanso ${it.cfg.rest}s</div>
      <p class="hint">${esc(it.sug.text)}${lastTxt ? `<br>${lastTxt}` : ''}</p>
      <div class="set-head"><span>#</span><span>Carga (kg)</span><span>Reps</span><span></span></div>
      ${it.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''}" data-j="${j}">
        <span class="n">${j + 1}</span>
        <input inputmode="decimal" data-f="w" value="${esc(s.w)}" placeholder="kg" aria-label="Carga da série ${j + 1}">
        <input inputmode="numeric" data-f="r" value="${esc(s.r)}" placeholder="reps" aria-label="Repetições da série ${j + 1}">
        <button class="check" data-check aria-label="Concluir série ${j + 1}">✓</button></div>`).join('')}
      <div class="row"><button class="btn sm" data-add>+ Série</button><button class="btn sm" data-rm ${it.sets.length <= 1 ? 'disabled' : ''}>− Série</button></div>
    </div>`;
  }).join('') + `<button class="btn primary block" id="finish">Finalizar treino</button>
    <button class="btn danger block" id="cancel" style="margin-top:10px">Descartar treino</button>`;

  v.querySelectorAll('.card[data-i]').forEach(card => {
    const it = a.items[+card.dataset.i];
    card.querySelectorAll('.set').forEach(row => {
      const s = it.sets[+row.dataset.j];
      row.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
        s[inp.dataset.f] = inp.value;
        // carga digitada na 1ª série é copiada para as séries seguintes ainda não feitas
        if (inp.dataset.f === 'w' && +row.dataset.j === 0) {
          it.sets.forEach((o, k) => { if (k > 0 && !o.done) { o.w = inp.value; const el = card.querySelector(`.set[data-j="${k}"] [data-f="w"]`); if (el) el.value = inp.value; } });
        }
        save();
      }));
      row.querySelector('[data-check]').onclick = () => {
        if (!s.done) {
          const w = num(s.w), r = num(s.r);
          if (!(w >= 0) || !(r > 0)) { toast('Preencha carga e repetições'); return; }
          s.done = true; save(); render(); startRest(it.cfg.rest);
        } else { s.done = false; save(); render(); }
      };
    });
    card.querySelector('[data-add]').onclick = () => { const l = it.sets[it.sets.length - 1]; it.sets.push({ w: l?.w ?? '', r: l?.r ?? it.cfg.repMin, done: false }); save(); render(); };
    card.querySelector('[data-rm]').onclick = () => { if (it.sets.length > 1) { it.sets.pop(); save(); render(); } };
  });
  $('#finish').onclick = finishWorkout;
  $('#cancel').onclick = () => { if (confirm('Descartar este treino? Nada será salvo.')) { state.active = null; save(); stopRest(); render(); } };
}

function finishWorkout() {
  const a = state.active;
  const items = a.items.map(it => ({
    key: norm(it.name), name: it.name,
    sets: it.sets.filter(s => s.done).map(s => ({ w: num(s.w), r: Math.round(num(s.r)) })).filter(s => s.w >= 0 && s.r > 0)
  })).filter(it => it.sets.length);
  if (!items.length) {
    if (confirm('Nenhuma série foi concluída. Descartar o treino?')) { state.active = null; save(); render(); }
    return;
  }
  const pending = a.items.reduce((n, it) => n + it.sets.filter(s => !s.done).length, 0);
  if (pending && !confirm(`${pending} série${pending > 1 ? 's' : ''} não marcada${pending > 1 ? 's' : ''} como concluída${pending > 1 ? 's' : ''} será${pending > 1 ? 'ão' : ''} ignorada${pending > 1 ? 's' : ''}. Finalizar mesmo assim?`)) return;

  // recordes pessoais (1RM estimado) antes de salvar
  const prs = [];
  for (const it of items) {
    const prev = historyOf(it.key).flatMap(h => h.sets);
    const best = Math.max(...it.sets.map(s => e1rm(s.w, s.r)));
    if (prev.length && best > Math.max(...prev.map(s => e1rm(s.w, s.r))) + 0.01) prs.push(it.name);
  }
  const end = new Date();
  const session = { id: a.id, workoutId: a.workoutId, name: a.name, date: a.start, end: end.toISOString(), items };
  state.sessions.push(session);
  state.active = null; save(); stopRest();

  const vol = items.reduce((t, it) => t + it.sets.reduce((x, s) => x + s.w * s.r, 0), 0);
  const nsets = items.reduce((t, it) => t + it.sets.length, 0);
  setHeader('Treino concluído', a.name);
  $('#view').innerHTML = `<div class="stats">
      <div class="stat"><b>${fmtDur((end - new Date(a.start)) / 1000)}</b><span>duração</span></div>
      <div class="stat"><b>${nsets}</b><span>séries</span></div>
      <div class="stat"><b>${kg(Math.round(vol))}</b><span>kg de volume</span></div></div>
    ${prs.length ? `<div class="card"><b>🏆 Novo recorde</b><p class="small muted" style="margin:6px 0 0">1RM estimado maior que nunca em: ${prs.map(esc).join(', ')}.</p></div>` : ''}
    <div class="card"><b>Próximo treino destes exercícios</b>
      ${state.workouts.find(w => w.id === a.workoutId)?.exercises.map(e => { const s = suggest(e); const [c, l] = STATUS[s.status];
        return `<div class="row between" style="margin-top:10px"><span class="grow">${esc(e.name)}</span><span class="small">${s.w != null ? kg(s.w) + ' kg' : ''}</span><span class="chip ${c}">${l}</span></div>`; }).join('') ?? ''}
    </div>
    <button class="btn primary block" id="ok">Fechar</button>`;
  $('#ok').onclick = () => render();
  scrollTo(0, 0);
}

/* ---------- cronômetro de descanso ---------- */
let restEnd = 0, restTimer = null, audioCtx = null;
function startRest(sec) {
  if (!sec) return;
  restEnd = Date.now() + sec * 1000;
  $('#rest').style.display = 'block'; document.body.classList.add('resting');
  clearInterval(restTimer); restTimer = setInterval(tickRest, 250); tickRest();
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* sem áudio */ }
}
function tickRest() {
  const left = Math.ceil((restEnd - Date.now()) / 1000);
  if (left <= 0) {
    $('#restT').textContent = 'Bora!';
    clearInterval(restTimer); restTimer = null;
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    beep();
    setTimeout(() => { if (!restTimer) { $('#rest').style.display = 'none'; document.body.classList.remove('resting'); } }, 4000);
    return;
  }
  $('#restT').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
function stopRest() { clearInterval(restTimer); restTimer = null; $('#rest').style.display = 'none'; document.body.classList.remove('resting'); }
function beep() {
  if (!audioCtx) return;
  try {
    [0, 0.25].forEach(t => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; g.gain.value = 0.15;
      o.connect(g); g.connect(audioCtx.destination);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.15);
    });
  } catch (e) { /* ignora */ }
}
$('#restPlus').onclick = () => { restEnd += 15000; if (!restTimer) { $('#rest').style.display = 'block'; document.body.classList.add('resting'); restTimer = setInterval(tickRest, 250); } tickRest(); };
$('#restMinus').onclick = () => { restEnd -= 15000; tickRest(); };
$('#restSkip').onclick = stopRest;

/* ---------- Progresso ---------- */
const METRICS = {
  e1rm: { label: '1RM estimado', unit: 'kg', of: sets => Math.max(...sets.map(s => e1rm(s.w, s.r))) },
  top: { label: 'Carga máxima', unit: 'kg', of: sets => topWeight(sets) },
  vol: { label: 'Volume', unit: 'kg', of: sets => sets.reduce((t, s) => t + s.w * s.r, 0) }
};
function viewProgress(v) {
  const names = new Map();
  for (const s of state.sessions) for (const it of s.items) names.set(it.key, it.name);
  setHeader('Progresso', 'Evolução por exercício');
  if (!names.size) { v.innerHTML = `<div class="empty">Conclua um treino para ver sua evolução aqui.</div>`; return; }
  if (!names.has(progressKey)) progressKey = names.keys().next().value;
  const hist = historyOf(progressKey).reverse(); // mais antigo primeiro
  const m = METRICS[progressMetric];
  const pts = hist.map(h => ({ date: h.date, y: m.of(h.sets), sets: h.sets }));
  const allSets = hist.flatMap(h => h.sets);
  const first = pts[0], last = pts[pts.length - 1];
  const delta = pts.length > 1 ? last.y - first.y : 0;

  v.innerHTML = `<select id="exSel" aria-label="Exercício">${[...names].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<option value="${esc(k)}" ${k === progressKey ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <div class="stats" style="margin-top:12px">
      <div class="stat"><b>${kg(topWeight(allSets))}</b><span>recorde de carga (kg)</span></div>
      <div class="stat"><b>${kg(Math.round(Math.max(...allSets.map(s => e1rm(s.w, s.r)))))}</b><span>melhor 1RM est. (kg)</span></div>
      <div class="stat"><b>${pts.length}</b><span>sessões</span></div></div>
    <div class="card">
      <div class="row wrap" style="gap:6px;margin-bottom:10px">${Object.entries(METRICS).map(([k, x]) => `<button class="btn sm ${k === progressMetric ? 'primary' : ''}" data-m="${k}">${x.label}</button>`).join('')}</div>
      ${pts.length > 1 ? `<p class="small muted" style="margin:0 0 8px">${delta >= 0 ? '+' : ''}${kg(Math.round(delta * 10) / 10)} kg desde ${fmtDate(first.date)} (${delta >= 0 && first.y ? '+' : ''}${first.y ? Math.round(delta / first.y * 100) : 0}%)</p>` : ''}
      <div class="chart" id="chart"></div>
    </div>
    <h2>Sessões</h2>
    <div class="card" style="padding:6px 12px"><table><thead><tr><th>Data</th><th>Séries (kg × reps)</th><th style="text-align:right">${m.label}</th></tr></thead>
      <tbody>${[...pts].reverse().map(p => `<tr><td>${fmtDate(p.date)}</td><td>${p.sets.map(s => `${kg(s.w)}×${s.r}`).join(', ')}</td><td style="text-align:right">${kg(Math.round(p.y * 10) / 10)}</td></tr>`).join('')}</tbody></table></div>`;
  $('#exSel').onchange = e => { progressKey = e.target.value; render(); };
  v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { progressMetric = b.dataset.m; render(); });
  drawChart($('#chart'), pts, m);
}

function niceStep(range, count) {
  const raw = range / count, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function drawChart(el, pts, m) {
  if (pts.length < 2) { el.innerHTML = `<p class="small muted" style="margin:0">Faça este exercício em mais um treino para ver o gráfico.</p>`; return; }
  const W = Math.max(300, Math.round(el.clientWidth || 640)), H = 240, L = 44, R = 12, T = 14, B = 28;
  let lo = Math.min(...pts.map(p => p.y)), hi = Math.max(...pts.map(p => p.y));
  if (hi === lo) { hi += 5; lo -= 5; }
  const step = niceStep(hi - lo, 4);
  lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step;
  const t0 = new Date(pts[0].date).getTime(), t1 = new Date(pts[pts.length - 1].date).getTime();
  const x = d => L + (t1 === t0 ? (W - L - R) / 2 : (new Date(d).getTime() - t0) / (t1 - t0) * (W - L - R));
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let grid = '';
  for (let v = lo; v <= hi + 1e-9; v += step) {
    grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)" stroke-width="1"/>
      <text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${kg(v)}</text>`;
  }
  const nx = Math.min(4, pts.length), xl = [];
  for (let i = 0; i < nx; i++) xl.push(pts[Math.round(i * (pts.length - 1) / (nx - 1))]);
  const xlab = xl.map((p, i) => `<text x="${x(p.date)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === xl.length - 1 ? 'end' : 'middle'}" font-size="12" fill="var(--muted)">${fmtDate(p.date)}</text>`).join('');
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
  const dots = pts.length <= 40 ? pts.map(p => `<circle cx="${x(p.date)}" cy="${y(p.y)}" r="4" fill="var(--series)" stroke="var(--card)" stroke-width="2"/>`).join('') : '';
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${m.label} ao longo do tempo">
    ${grid}${xlab}
    <path d="${path}" fill="none" stroke="var(--series)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    <line id="cross" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" style="display:none"/>
    <circle id="hot" r="6" fill="var(--series)" stroke="var(--card)" stroke-width="2" style="display:none"/>
    <rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" id="hit"/></svg>
    <div class="tip" id="tip"></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('#tip'), cross = el.querySelector('#cross'), hot = el.querySelector('#hot');
  const show = ev => {
    const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * W;
    let best = pts[0];
    for (const p of pts) if (Math.abs(x(p.date) - sx) < Math.abs(x(best.date) - sx)) best = p;
    const px = x(best.date), py = y(best.y);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.style.display = '';
    hot.setAttribute('cx', px); hot.setAttribute('cy', py); hot.style.display = '';
    const topSet = best.sets.reduce((a, s) => e1rm(s.w, s.r) > e1rm(a.w, a.r) ? s : a);
    tip.innerHTML = `<b>${kg(Math.round(best.y * 10) / 10)} ${m.unit}</b><br><span class="muted">${fmtDate(best.date, { day: '2-digit', month: 'short', year: 'numeric' })} · melhor série ${kg(topSet.w)}×${topSet.r}</span>`;
    tip.style.display = 'block';
    const left = Math.min(Math.max(px / W * r.width, 90), r.width - 90);
    tip.style.left = left + 'px'; tip.style.top = (py / H * r.height - 10) + 'px';
  };
  const hide = () => { tip.style.display = 'none'; cross.style.display = 'none'; hot.style.display = 'none'; };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', hide);
}

/* ---------- Histórico ---------- */
function viewHistory(v) {
  const list = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date));
  setHeader('Histórico', list.length ? `${list.length} treinos` : 'Nenhum treino ainda');
  if (!list.length) { v.innerHTML = `<div class="empty">Seus treinos concluídos aparecem aqui.</div>`; return; }
  v.innerHTML = list.map(s => {
    const vol = s.items.reduce((t, it) => t + it.sets.reduce((x, z) => x + z.w * z.r, 0), 0);
    const nsets = s.items.reduce((t, it) => t + it.sets.length, 0);
    return `<details class="card"><summary><div class="row between"><div class="grow"><b>${esc(s.name)}</b>
      <div class="small muted">${fmtDate(s.date, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })} · ${s.end ? fmtDur((new Date(s.end) - new Date(s.date)) / 1000) + ' · ' : ''}${nsets} séries · ${kg(Math.round(vol))} kg</div></div><span class="muted">▾</span></div></summary>
      <table style="margin-top:10px"><tbody>${s.items.map(it => `<tr><td>${esc(it.name)}</td><td>${it.sets.map(z => `${kg(z.w)}×${z.r}`).join(', ')}</td></tr>`).join('')}</tbody></table>
      <button class="btn sm danger" style="margin-top:10px" data-del="${s.id}">Apagar treino</button></details>`;
  }).join('');
  v.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (confirm('Apagar este treino do histórico? As sugestões de carga serão recalculadas.')) {
      state.sessions = state.sessions.filter(s => s.id !== b.dataset.del); save(); render();
    }
  });
}

/* ---------- Fichas e backup ---------- */
function viewPlans(v) {
  setHeader('Fichas', 'Monte seus treinos e faça backup');
  const disabled = state.active ? 'disabled' : '';
  v.innerHTML = (state.active ? `<div class="card small">Há um treino em andamento. Finalize-o para editar as fichas.</div>` : '') +
    state.workouts.map((w, wi) => `<details class="card" data-w="${wi}"><summary class="row between"><div class="grow"><b>${esc(w.name)}</b>
      <div class="small muted">${w.exercises.length} exercícios</div></div><span class="muted">Editar ▾</span></summary>
      <label class="f" style="margin-top:12px">Nome da ficha</label><input data-wname value="${esc(w.name)}" ${disabled}>
      ${w.exercises.map((e, ei) => `<div class="ex-edit" data-e="${ei}">
        <label class="f">Exercício</label><input list="exlib" data-k="name" value="${esc(e.name)}" ${disabled}>
        <div class="grid4" style="margin-top:8px">
          <div><label class="f">Séries</label><input inputmode="numeric" data-k="sets" value="${e.sets}" ${disabled}></div>
          <div><label class="f">Reps mín.</label><input inputmode="numeric" data-k="repMin" value="${e.repMin}" ${disabled}></div>
          <div><label class="f">Reps máx.</label><input inputmode="numeric" data-k="repMax" value="${e.repMax}" ${disabled}></div>
          <div><label class="f">Descanso (s)</label><input inputmode="numeric" data-k="rest" value="${e.rest}" ${disabled}></div>
        </div>
        <div class="row" style="margin-top:8px"><div style="width:120px"><label class="f">Aumento (kg)</label><input inputmode="decimal" data-k="inc" value="${kg(e.inc)}" ${disabled}></div>
          <div class="grow"></div>
          <button class="btn sm" data-up aria-label="Mover para cima" ${ei === 0 ? 'disabled' : disabled}>↑</button>
          <button class="btn sm" data-down aria-label="Mover para baixo" ${ei === w.exercises.length - 1 ? 'disabled' : disabled}>↓</button>
          <button class="btn sm danger" data-rmex ${disabled}>Remover</button></div>
      </div>`).join('')}
      <div class="row" style="margin-top:12px"><button class="btn sm" data-addex ${disabled}>+ Exercício</button><div class="grow"></div><button class="btn sm danger" data-rmw ${disabled}>Apagar ficha</button></div>
    </details>`).join('') +
    `<button class="btn block" id="addW" ${disabled}>+ Nova ficha</button>
    <h2>Modelos prontos</h2>
    <div class="card"><p class="small muted" style="margin:0 0 10px">Substitui suas fichas atuais. O histórico de treinos é mantido.</p>
      <div class="row"><select id="tpl" ${disabled}>${Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select>
      <button class="btn" id="useTpl" ${disabled}>Usar</button></div></div>
    <h2>Backup</h2>
    <div class="card"><p class="small muted" style="margin:0 0 10px">Os dados ficam só neste aparelho. Exporte de vez em quando para não perder seu histórico.</p>
      <div class="grid2"><button class="btn" id="exp">Exportar</button><button class="btn" id="imp">Importar</button></div>
      <input type="file" id="impFile" accept="application/json,.json" hidden>
      <button class="btn danger block" id="wipe" style="margin-top:8px">Apagar todos os dados</button></div>`;

  v.querySelectorAll('details[data-w]').forEach(d => {
    const w = state.workouts[+d.dataset.w];
    d.querySelector('[data-wname]').onchange = e => { w.name = e.target.value.trim() || w.name; save(); render(); reopen(+d.dataset.w); };
    d.querySelectorAll('.ex-edit').forEach(box => {
      const ei = +box.dataset.e, e = w.exercises[ei];
      box.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => {
        const k = inp.dataset.k;
        if (k === 'name') { e.name = inp.value.trim() || e.name; inp.value = e.name; }
        else {
          let n = num(inp.value);
          if (!(n > 0) && !(k === 'rest' && n === 0)) { inp.value = k === 'inc' ? kg(e[k]) : e[k]; toast('Valor inválido'); return; }
          if (k !== 'inc') n = Math.round(n);
          e[k] = n;
          if (e.repMin > e.repMax) { [e.repMin, e.repMax] = [e.repMax, e.repMin]; save(); render(); reopen(+d.dataset.w); return; }
        }
        save();
      });
      const move = dir => { const arr = w.exercises; [arr[ei], arr[ei + dir]] = [arr[ei + dir], arr[ei]]; save(); render(); reopen(+d.dataset.w); };
      box.querySelector('[data-up]').onclick = () => move(-1);
      box.querySelector('[data-down]').onclick = () => move(1);
      box.querySelector('[data-rmex]').onclick = () => { if (confirm(`Remover "${e.name}" desta ficha? O histórico continua salvo.`)) { w.exercises.splice(ei, 1); save(); render(); reopen(+d.dataset.w); } };
    });
    d.querySelector('[data-addex]').onclick = () => { w.exercises.push(ex('Novo exercício', 3, 8, 12, 2.5, 90)); save(); render(); reopen(+d.dataset.w, true); };
    d.querySelector('[data-rmw]').onclick = () => { if (confirm(`Apagar a ficha "${w.name}"? O histórico continua salvo.`)) { state.workouts.splice(+d.dataset.w, 1); save(); render(); } };
  });
  $('#addW').onclick = () => { state.workouts.push({ id: uid(), name: `Treino ${String.fromCharCode(65 + state.workouts.length)}`, exercises: [] }); save(); render(); reopen(state.workouts.length - 1); };
  $('#useTpl').onclick = () => { const t = TEMPLATES[$('#tpl').value]; if (confirm(`Substituir suas fichas pelo modelo "${t.label}"?`)) { state.workouts = t.build(); save(); toast('Modelo aplicado'); render(); } };
  $('#exp').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `treino-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#imp').onclick = () => $('#impFile').click();
  $('#impFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (!Array.isArray(s.workouts) || !Array.isArray(s.sessions)) throw new Error('formato');
      if (!confirm(`Importar ${s.sessions.length} treinos e ${s.workouts.length} fichas? Isso substitui os dados atuais.`)) return;
      state = { version: 1, workouts: s.workouts, sessions: s.sessions, active: null }; save(); toast('Backup importado'); render();
    } catch (err) { toast('Arquivo inválido'); }
  };
  $('#wipe').onclick = () => { if (confirm('Apagar TODAS as fichas e todo o histórico deste aparelho? Não dá para desfazer.')) { localStorage.removeItem(STORE); state = load(); stopRest(); render(); toast('Dados apagados'); } };
}
function reopen(i, scrollEnd) {
  const d = document.querySelector(`details[data-w="${i}"]`);
  if (!d) return;
  d.open = true;
  if (scrollEnd) { const last = d.querySelectorAll('.ex-edit'); const el = last[last.length - 1]; el?.scrollIntoView({ block: 'center' }); el?.querySelector('input')?.select(); }
}

/* ---------- início ---------- */
$('#exlib').innerHTML = LIBRARY.map(n => `<option value="${esc(n)}">`).join('');
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
