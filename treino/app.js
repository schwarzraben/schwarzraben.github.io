'use strict';
/* Progressão · Treino — app para um grupo pequeno (cada pessoa com seu perfil e PIN).
   Os dados ficam no celular e são sincronizados com o servidor (api/perfis.js).
   Sem servidor (ex.: GitHub Pages), funciona só no aparelho. */

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const kg = n => Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '–';
const int = n => Math.round(n).toLocaleString('pt-BR');
const roundTo = (x, step) => { const s = step > 0 ? step : 1; return Math.round(Math.round(x / s) * s * 100) / 100; };
const e1rm = (w, r) => r <= 1 ? w : w * (1 + r / 30);
const pad = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDate = (d, opts = { day: '2-digit', month: '2-digit' }) => (typeof d === 'string' && d.length === 10 ? fromKey(d) : new Date(d)).toLocaleDateString('pt-BR', opts);
const fmtDur = sec => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h${pad(m % 60)}` : `${m} min`; };
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const hmToMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DOW1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const mondayOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function when(iso) {
  const d = new Date(iso), k = dayKey(d), t = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (k === dayKey()) return `Hoje às ${t}`;
  if (k === dayKey(addDays(new Date(), -1))) return `Ontem às ${t}`;
  return `${d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })} às ${t}`;
}
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}
const isTyping = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

const ICON = {
  dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c4 0 7-2.7 7-7 0-4-3-6.5-4-10-2 1.5-3 3.5-3 5.5C10.5 9 9.5 8 9 6.5 6.8 8.7 5 11.6 5 15c0 4.3 3 7 7 7z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M9 17h6"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  ruler: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 12c0-3 3.6-5 8-5s8 2 8 5-3.6 5-8 5-8-2-8-5zM8 12v2M12 12v3M16 12v2"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11h10.2L20 8H6.2M9 20a1 1 0 1 0 0-.01M17 20a1 1 0 1 0 0-.01"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  fist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11V7a1.5 1.5 0 0 1 3 0v3M10 10V6a1.5 1.5 0 0 1 3 0v4M13 10V7a1.5 1.5 0 0 1 3 0v4M16 11V9a1.5 1.5 0 0 1 3 0v4a8 8 0 0 1-8 8h-1a6 6 0 0 1-6-6v-1a2 2 0 0 1 3-1.7"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'
};

/* ---------- planos de treino ---------- */
const ex = (name, sets, repMin, repMax, inc, rest) => ({ id: uid(), name, sets, repMin, repMax, inc, rest });
const wk = (name, focus, finisher, finMin, exercises) => ({ id: uid(), name, focus, finisher, finMin, exercises });
const CARDIO_TEXT = '30–40 min de caminhada inclinada, bike ou elíptico num ritmo em que dá para conversar.';
function autoSchedule(workouts) {
  const slots = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] }[Math.min(6, workouts.length)] || [];
  const s = Array.from({ length: 7 }, () => ({ kind: 'descanso' }));
  slots.forEach((d, i) => { s[d] = { kind: 'treino', id: workouts[i].id }; });
  for (const d of [3, 6]) if (s[d].kind === 'descanso') s[d] = { kind: 'cardio', title: 'Cardio', text: CARDIO_TEXT };
  return s;
}
const TEMPLATES = {
  seca: {
    label: 'Seca barriga · 4×/semana (braços em destaque)',
    build() {
      const IA = wk('Inferior A', 'Quadríceps e core', 'Esteira inclinada · caminhada rápida', 12, [
        ex('Agachamento livre', 4, 6, 10, 5, 120), ex('Leg press 45°', 3, 10, 15, 10, 90), ex('Agachamento búlgaro', 3, 8, 12, 2, 75),
        ex('Cadeira extensora', 3, 12, 15, 5, 60), ex('Panturrilha em pé', 4, 12, 20, 5, 45), ex('Abdominal na polia', 3, 12, 15, 2.5, 45)]);
      const SA = wk('Superior A', 'Peito, ombro e braços', 'Bike ou elíptico · ritmo moderado', 10, [
        ex('Supino reto com halteres', 4, 8, 12, 2, 90), ex('Supino inclinado com halteres', 3, 10, 12, 2, 75), ex('Desenvolvimento com halteres', 3, 8, 12, 2, 75),
        ex('Elevação lateral', 3, 12, 15, 1, 45), ex('Rosca direta com barra', 3, 8, 12, 2, 60), ex('Tríceps corda', 3, 10, 15, 2.5, 60), ex('Rosca martelo', 2, 10, 12, 2, 45)]);
      const IB = wk('Inferior B', 'Posterior, glúteo e core', 'Esteira inclinada · caminhada rápida', 12, [
        ex('Levantamento terra romeno', 4, 8, 12, 5, 120), ex('Elevação pélvica', 3, 10, 12, 5, 90), ex('Mesa flexora', 3, 10, 15, 5, 60),
        ex('Cadeira abdutora', 3, 12, 20, 5, 45), ex('Panturrilha sentado', 3, 12, 20, 5, 45), ex('Pallof press na polia', 3, 10, 12, 2.5, 45)]);
      const SB = wk('Superior B', 'Costas, braços e antebraço', 'Intervalado na bike · 8× (30 s forte + 60 s leve)', 12, [
        ex('Puxada frontal', 4, 8, 12, 5, 90), ex('Remada baixa', 3, 10, 12, 5, 75), ex('Remada unilateral com halter', 3, 10, 12, 2, 60),
        ex('Face pull', 3, 12, 15, 2.5, 45), ex('Rosca Scott', 3, 8, 12, 2, 60), ex('Tríceps testa', 3, 8, 12, 2, 60), ex('Rosca inversa', 2, 10, 15, 2, 45)]);
      const workouts = [IA, SA, IB, SB];
      const schedule = [{ kind: 'descanso' }, { kind: 'treino', id: IA.id }, { kind: 'treino', id: SA.id },
        { kind: 'cardio', title: 'Cardio contínuo', text: CARDIO_TEXT }, { kind: 'treino', id: IB.id }, { kind: 'treino', id: SB.id },
        { kind: 'cardio', title: 'Cardio livre', text: '30–45 min de algo que você goste: caminhada, bike, futebol, natação.' }];
      return { name: 'Seca barriga', workouts, schedule };
    }
  },
  gluteos: {
    label: 'Glúteos e pernas · 4×/semana',
    build() {
      const GA = wk('Glúteo A', 'Glúteo e posterior', 'Escada ou esteira inclinada', 12, [
        ex('Elevação pélvica', 4, 8, 12, 5, 90), ex('Agachamento búlgaro', 3, 8, 12, 2, 75), ex('Stiff', 3, 10, 12, 5, 90),
        ex('Cadeira abdutora', 3, 12, 20, 5, 45), ex('Glúteo na polia', 3, 12, 15, 2.5, 45), ex('Abdominal na polia', 3, 12, 15, 2.5, 45)]);
      const S = wk('Superior', 'Costas, ombros e braços', 'Bike · ritmo moderado', 10, [
        ex('Puxada frontal', 4, 8, 12, 5, 75), ex('Supino reto com halteres', 3, 8, 12, 2, 75), ex('Remada baixa', 3, 10, 12, 5, 60),
        ex('Desenvolvimento com halteres', 3, 10, 12, 1, 60), ex('Elevação lateral', 3, 12, 15, 1, 45), ex('Tríceps corda', 3, 10, 15, 2.5, 45), ex('Rosca alternada', 3, 10, 12, 1, 45)]);
      const Q = wk('Pernas', 'Quadríceps e panturrilha', 'Esteira inclinada · caminhada rápida', 12, [
        ex('Agachamento livre', 4, 6, 10, 2.5, 120), ex('Leg press 45°', 3, 10, 15, 10, 90), ex('Afundo com halteres', 3, 10, 12, 2, 75),
        ex('Cadeira extensora', 3, 12, 15, 5, 60), ex('Cadeira adutora', 3, 12, 15, 5, 45), ex('Panturrilha em pé', 4, 12, 20, 5, 45)]);
      const GB = wk('Glúteo B', 'Glúteo, posterior e core', 'Intervalado na bike', 12, [
        ex('Levantamento terra romeno', 4, 8, 12, 2.5, 90), ex('Elevação pélvica', 3, 10, 15, 5, 75), ex('Mesa flexora', 3, 10, 15, 5, 60),
        ex('Agachamento sumô', 3, 10, 12, 2, 60), ex('Cadeira abdutora', 3, 15, 20, 5, 45), ex('Pallof press na polia', 3, 10, 12, 2.5, 45)]);
      const workouts = [GA, S, Q, GB];
      const schedule = [{ kind: 'descanso' }, { kind: 'treino', id: GA.id }, { kind: 'treino', id: S.id }, { kind: 'cardio', title: 'Cardio contínuo', text: CARDIO_TEXT },
        { kind: 'treino', id: Q.id }, { kind: 'treino', id: GB.id }, { kind: 'cardio', title: 'Cardio livre', text: '30–45 min de algo que você goste.' }];
      return { name: 'Glúteos e pernas', workouts, schedule };
    }
  },
  abc: {
    label: 'ABC clássico · 3 a 6×/semana',
    build() {
      const workouts = [
        wk('A · Peito, ombro e tríceps', 'Empurrar', '', 0, [ex('Supino reto com barra', 4, 6, 10, 2.5, 120), ex('Supino inclinado com halteres', 3, 8, 12, 2, 90), ex('Desenvolvimento com halteres', 3, 8, 12, 2, 90), ex('Elevação lateral', 3, 12, 15, 1, 60), ex('Tríceps na polia', 3, 10, 15, 2.5, 60)]),
        wk('B · Costas e bíceps', 'Puxar', '', 0, [ex('Puxada frontal', 4, 8, 12, 5, 90), ex('Remada curvada com barra', 4, 6, 10, 2.5, 120), ex('Remada baixa', 3, 10, 12, 5, 90), ex('Rosca direta com barra', 3, 8, 12, 2, 60), ex('Rosca martelo', 3, 10, 12, 2, 60)]),
        wk('C · Pernas', 'Inferiores', '', 0, [ex('Agachamento livre', 4, 6, 10, 5, 150), ex('Leg press 45°', 3, 10, 15, 10, 120), ex('Cadeira extensora', 3, 10, 15, 5, 60), ex('Mesa flexora', 3, 10, 15, 5, 60), ex('Levantamento terra romeno', 3, 8, 12, 5, 120), ex('Panturrilha em pé', 4, 12, 20, 5, 45)])
      ];
      return { name: 'ABC clássico', workouts, schedule: autoSchedule(workouts) };
    }
  }
};

const TIPS = [
  'Não dá para perder gordura só da barriga. Ela diminui junto com o resto do corpo quando você mantém o déficit calórico com constância.',
  'Proteína em todas as refeições ajuda a manter o músculo no déficit e segura a fome.',
  'Passos contam muito: 8 a 10 mil por dia gastam mais, no fim da semana, do que um cardio puxado feito de vez em quando.',
  'Durma de 7 a 9 horas. Dormir mal aumenta a fome e atrapalha a recuperação.',
  'Meça a cintura uma vez por semana, no mesmo dia, em jejum, com a fita na altura do umbigo.',
  'Técnica antes de carga: se a execução quebrou, a série acabou.',
  'Desça o peso devagar (2 a 3 segundos). É na descida que muito do estímulo acontece.',
  'Pare 1 ou 2 repetições antes da falha na maioria das séries. Você treina forte e se recupera para o próximo treino.',
  'Se a carga travar por 3 treinos, o app sugere reduzir um pouco. Isso não é regredir: é recuperar para voltar a subir.',
  'Domingo é dia de marmita: quem tem comida pronta não pede delivery.',
  'Sede às vezes parece fome. Antes de beliscar, beba água.'
];

/* ---------- perfis, armazenamento e sincronização ---------- */
const API = 'api/perfis';
const LS = { session: 'tp.session', doc: id => `tp.doc.${id}`, others: 'tp.others', legacy: 'progressao.v1', legacyDone: 'tp.legacyImported' };
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const lsSet = (k, v) => localStorage.setItem(k, JSON.stringify(v));

function blankData() {
  const p = TEMPLATES.seca.build();
  return { version: 3, planName: p.name, workouts: p.workouts, schedule: p.schedule, sessions: [], active: null, body: [], habits: {},
    water: {}, meals: {}, fastfood: [], roadmap: {}, bottle: 700, checkins: {}, market: {}, setup: null, period: null, photos: [] };
}
function normalizeData(d) {
  const fresh = blankData(), st = { ...fresh, ...(d || {}) };
  if (!Array.isArray(st.workouts) || !st.workouts.length || !Array.isArray(st.schedule) || st.schedule.length !== 7) {
    st.workouts = fresh.workouts; st.schedule = fresh.schedule; st.planName = fresh.planName;
  }
  for (const [k, h] of Object.entries(st.habits || {})) if (h.water > 0 && !st.water[k]) { st.water[k] = [{ t: '12:00', ml: h.water }]; h.water = 0; }
  for (const s of st.sessions) { const k = dayKey(s.date); if (!st.checkins[k]) st.checkins[k] = { at: new Date(s.date).toTimeString().slice(0, 5), kind: 'treino' }; }
  return st;
}

let session = lsGet(LS.session);          // { id, pin } de quem usa este celular
let doc = session ? lsGet(LS.doc(session.id)) : null;
let state = doc ? (doc.data = normalizeData(doc.data)) : null;
let others = lsGet(LS.others) || [];      // perfis públicos das outras pessoas
let syncState = 'local';                  // ok | pendente | offline | pin | local

function persist() { lsSet(LS.doc(doc.id), doc); }
function save() { doc.updatedAt = Date.now(); doc.dirty = true; persist(); scheduleSync(); }
let pushTimer = null, pushing = false;
function scheduleSync() { syncState = 'pendente'; paintSync(); clearTimeout(pushTimer); pushTimer = setTimeout(pushDoc, 1200); }
async function pushDoc() {
  if (!doc || !doc.dirty || pushing) return;
  pushing = true; const sent = doc.updatedAt;
  try {
    const r = await fetch(`${API}?id=${doc.id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'x-pin': session.pin },
      body: JSON.stringify({ updatedAt: doc.updatedAt, profile: doc.profile, data: doc.data, social: doc.social }) });
    if (r.ok) { if (doc.updatedAt === sent) { doc.dirty = false; persist(); } syncState = doc.dirty ? 'pendente' : 'ok'; }
    else syncState = r.status === 403 ? 'pin' : r.status === 409 ? 'limite' : r.status === 404 ? 'local' : 'offline';
  } catch { syncState = 'offline'; }
  pushing = false; paintSync();
  if (doc && doc.dirty && syncState === 'pendente') scheduleSync();
}
function mergeDocs(local, remote) {
  if (!local.dirty) return { ...remote, dirty: false };
  const base = remote.updatedAt > local.updatedAt ? remote : local, other = base === remote ? local : remote;
  const byId = (a = [], b = []) => { const m = new Map(); [...b, ...a].forEach(x => m.set(x.id, x)); return [...m.values()]; };
  const d = normalizeData(base.data), o = normalizeData(other.data);
  d.sessions = byId(d.sessions, o.sessions).sort((a, b) => a.date.localeCompare(b.date));
  d.fastfood = byId(d.fastfood, o.fastfood);
  d.checkins = { ...o.checkins, ...d.checkins };
  for (const [k, v] of Object.entries(o.water)) if (!d.water[k] || v.length > d.water[k].length) d.water[k] = v;
  const bm = new Map(); [...o.body, ...d.body].forEach(b => bm.set(b.date, b)); d.body = [...bm.values()];
  const kud = new Map(); [...(other.social?.kudos || []), ...(base.social?.kudos || [])].forEach(x => kud.set(x.o + x.s, x));
  const social = { kudos: [...kud.values()], comments: byId(base.social?.comments, other.social?.comments) };
  return { ...base, data: d, social, dirty: true, updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1 };
}
async function pullAll() {
  try {
    const r = await fetch(API, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const list = await r.json();
    if (!doc) return;
    const before = JSON.stringify(others);
    others = list.filter(p => p.id !== doc.id); lsSet(LS.others, others);
    let changed = before !== JSON.stringify(others);
    const mine = list.find(p => p.id === doc.id);
    if (!mine) { doc.dirty = true; scheduleSync(); }
    else if (mine.updatedAt > doc.updatedAt) {
      const rr = await fetch(`${API}?id=${doc.id}`, { headers: { 'x-pin': session.pin }, cache: 'no-store' });
      if (rr.ok) { doc = mergeDocs(doc, await rr.json()); state = doc.data; persist(); changed = true; if (doc.dirty) scheduleSync(); }
      else if (rr.status === 403) syncState = 'pin';
    }
    if (!doc.dirty && syncState !== 'pin') syncState = 'ok';
    paintSync();
    if (changed && !isTyping() && tab !== 'ativo') render();
  } catch { syncState = doc?.dirty ? 'offline' : syncState === 'ok' ? 'ok' : 'offline'; paintSync(); }
}
function paintSync() {
  const el = $('#syncdot'); if (!el) return;
  const map = { ok: ['ok', 'Sincronizado'], pendente: ['wait', 'Salvando…'], offline: ['off', 'Sem conexão: salvo no celular'], pin: ['err', 'PIN não confere no servidor'], local: ['off', 'Só neste celular'] };
  const [c, t] = map[syncState] || map.local; el.className = 'syncdot ' + c; el.title = t;
}
window.addEventListener('online', () => { if (doc) { pushDoc(); pullAll(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && doc) { pushDoc(); pullAll(); } });
setInterval(() => { if (doc && document.visibilityState === 'visible' && !isTyping()) pullAll(); }, 90000);

/* ---------- pessoas, metas ---------- */
const me = () => ({ id: doc.id, profile: doc.profile, sessions: state.sessions, checkins: state.checkins, social: doc.social, mine: true });
const people = () => [me(), ...others];
const personById = id => people().find(p => p.id === id);
function avatar(p, size = 40) {
  const pr = p?.profile || {}, n = (pr.name || '?').trim();
  return pr.photo ? `<img class="av" src="${pr.photo}" alt="" style="width:${size}px;height:${size}px">`
    : `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px">${esc(n[0]?.toUpperCase() || '?')}</span>`;
}
function currentWeight() {
  const b = [...state.body].filter(x => x.weight).sort((a, b) => b.date.localeCompare(a.date))[0];
  return b?.weight ?? doc.profile.weight;
}
function goals() {
  const p = doc.profile, w = currentWeight();
  if (!w || !p.height || !p.age || !p.sex) return null;
  const male = p.sex === 'm';
  const bmr = 10 * w + 6.25 * p.height - 5 * p.age + (male ? 5 : -161); // Mifflin-St Jeor
  const tdee = bmr * 1.55;
  const kcal = Math.max(male ? 1500 : 1200, Math.round(tdee * 0.8 / 50) * 50);
  const bmi = w / Math.pow(p.height / 100, 2);
  return { kcal, tdee: Math.round(tdee / 50) * 50, prot: Math.round(w * (bmi >= 30 ? 1.6 : 2)), water: Math.max(2000, Math.round(w * 35 / 250) * 250), bmi };
}

/* ---------- motor de progressão (dupla progressão) ---------- */
function historyOf(key, excludeId) {
  const out = [];
  for (const s of state.sessions) {
    if (s.id === excludeId) continue;
    const it = s.items.find(i => i.key === key);
    if (it && it.sets.length) out.push({ date: s.date, sets: it.sets, phase: s.phase });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
const topWeight = sets => Math.max(...sets.map(s => s.w));
function stallCount(hist, W, nSets) {
  const totals = [];
  for (const h of hist) { if (topWeight(h.sets) !== W) break; totals.push(h.sets.slice(0, nSets).filter(s => s.w === W).reduce((a, s) => a + s.r, 0)); }
  let n = 0;
  for (let i = 0; i < totals.length - 1; i++) { if (totals[i] <= totals[i + 1]) n++; else break; }
  return n;
}
function suggest(cfg, excludeId) {
  if (cfg.kind) cfg = { ...cfg, ...rx(cfg) };
  const { sets, repMin, repMax, inc } = cfg;
  const hist = historyOf(norm(cfg.name), excludeId);
  if (!hist.length) return { status: 'new', w: null, reps: Array(sets).fill(repMin),
    text: `Primeira vez: escolha uma carga que permita ${repMin} a ${repMax} repetições com técnica perfeita, parando 1 ou 2 antes da falha. Anote e o app ajusta a partir daí.` };
  const ph = cfg.kind ? currentPhase() : null;
  if (ph && hist[0].phase != null && hist[0].phase !== ph.id) {
    const best = Math.max(...hist[0].sets.map(s => e1rm(s.w, s.r)));
    const w = Math.max(inc, roundTo(best / (1 + (repMin + 2) / 30), inc));
    return { status: 'phase', w, reps: Array(sets).fill(repMin),
      text: `Nova fase (${ph.name}): faixa de ${repMin} a ${repMax} repetições. Pela sua força no último treino, comece com ${kg(w)} kg. Se passar de ${repMax} com folga, suba na próxima.` };
  }
  const work = hist[0].sets.slice(0, sets), W = topWeight(work);
  const complete = work.length >= sets && work.every(s => s.w >= W);
  const allMax = complete && work.every(s => s.r >= repMax), allMin = complete && work.every(s => s.r >= repMin);
  const stalls = stallCount(hist, W, sets);
  if (allMax) { const w = Math.round((W + inc) * 100) / 100; return { status: 'up', w, reps: Array(sets).fill(repMin), text: `Você fez ${sets}×${repMax} com ${kg(W)} kg. Suba para ${kg(w)} kg e recomece em ${repMin} repetições.` }; }
  if (stalls >= 2) return { status: 'keep', w: W, reps: Array.from({ length: sets }, (_, i) => Math.min(repMax, Math.max(repMin, (work[i]?.r ?? repMin) + 1))),
    text: `${stalls + 1} treinos com ${kg(W)} kg. Sem pressa: mantenha a carga até completar ${sets}×${repMax}, aí ela sobe. Capriche no sono, na proteína e na técnica.` };
  if (allMin) { const reps = Array.from({ length: sets }, (_, i) => Math.min(repMax, (work[i]?.r ?? repMin) + 1)); return { status: 'keep', w: W, reps, text: `Mantenha ${kg(W)} kg e tente 1 repetição a mais por série. Ao fazer ${sets}×${repMax}, a carga sobe.` }; }
  return { status: 'keep', w: W, reps: Array(sets).fill(repMin), text: `No último treino alguma série ficou abaixo de ${repMin} repetições. Mantenha ${kg(W)} kg e busque ${repMin} em todas.` };
}
const STATUS = { up: ['up', '▲ Subir'], keep: ['keep', '● Manter'], down: ['down', '▼ Deload'], new: ['new', 'Novo'], phase: ['keep', '◆ Nova fase'] };
const estMin = w => Math.round(5 + w.exercises.reduce((t, e) => { const r = rx(e); return t + r.sets * (40 + r.rest); }, 0) / 60 + (w.finMin || 0));
const workoutById = id => state.workouts.find(w => w.id === id);

/* ---------- check-ins e semana ---------- */
const sessionsOn = (k, p = me()) => p.sessions.filter(s => dayKey(s.date) === k);
const trainedOn = (k, p = me()) => sessionsOn(k, p).length > 0 || ['treino', 'presenca'].includes(p.checkins?.[k]?.kind);
const weekGoal = () => Math.max(1, state.schedule.filter(s => s.kind === 'treino').length);
const weekCount = (mon, p = me()) => Array.from({ length: 7 }, (_, i) => dayKey(addDays(mon, i))).filter(k => trainedOn(k, p)).length;
function weekStreak(p = me()) {
  let n = 0, mon = mondayOf(new Date());
  if (weekCount(mon, p) >= weekGoal()) n++;
  for (let i = 0; i < 260; i++) { mon = addDays(mon, -7); if (weekCount(mon, p) >= weekGoal()) n++; else break; }
  return n;
}
function startKey(p = me()) {
  const ks = [p.profile?.since, ...p.sessions.map(s => dayKey(s.date)), ...Object.keys(p.checkins || {})].filter(Boolean).sort();
  return ks[0] || dayKey();
}
function dayStatus(k, p = me()) {
  const d = fromKey(k), today = dayKey(), sch = p.mine ? (state.schedule[d.getDay()] || { kind: 'descanso' }) : { kind: '?' };
  const s = sessionsOn(k, p)[0], ci = p.checkins?.[k];
  const planned = sch.kind === 'treino' ? (workoutById(sch.id)?.name || 'Treino') : sch.kind === 'cardio' ? (sch.title || 'Cardio') : sch.kind === 'descanso' ? 'Descanso' : '';
  if (s) return { st: 'done', planned, s, label: s.name };
  if (ci?.kind === 'presenca' || ci?.kind === 'treino') return { st: 'done', planned, label: 'Check-in na academia', ci };
  if (ci?.kind === 'cardio' || (p.mine && state.habits[k]?.cardio)) return { st: 'cardio', planned, label: 'Cardio feito' };
  if (k === today) return { st: 'today', planned, sch };
  if (k > today) return { st: 'next', planned, sch };
  return { st: sch.kind === 'treino' && k >= startKey(p) ? 'missed' : 'rest', planned, sch };
}
function checkIn(k, kind = 'presenca') {
  state.checkins[k] = { at: k === dayKey() ? nowHM() : '—', kind }; save();
  toast(kind === 'cardio' ? 'Cardio registrado 🔥' : 'Check-in feito ✓ Bora!');
}

/* ---------- navegação ---------- */
let tab = 'hoje', treinoTab = 'semana', perfilTab = 'feed', evoTab = 'corpo';
let plannerOpen = false, editing = null, exDetail = null, viewingId = null, editProfile = false, weekOff = 0, monthOff = 0, muscleFilter = '';
let progressKey = null, progressMetric = 'e1rm', bodyMetric = 'weight';
function go(t, opts = {}) { tab = t; editing = null; exDetail = null; editProfile = false; plannerOpen = !!opts.planner; viewingId = opts.person || null; render(); scrollTo(0, 0); }
function openEditProfile() { tab = 'perfil'; viewingId = null; editProfile = true; render(); scrollTo(0, 0); }
function openExercise(name) { exDetail = name; render(); scrollTo(0, 0); }

function render() {
  if (!doc) return viewOnboarding();
  document.body.classList.remove('onb');
  if (tab === 'ativo' && !state.active) tab = 'hoje';
  document.querySelectorAll('nav.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab || (tab === 'ativo' && b.dataset.tab === 'treino')));
  $('#avatar').innerHTML = avatar(me(), 44) + '<i id="syncdot" class="syncdot"></i>';
  paintSync();
  const v = $('#view');
  if (exDetail) return viewExercise(v);
  ({ hoje: viewToday, treino: viewTraining, ativo: viewActive, agua: viewWater, dieta: viewDiet, perfil: viewProfile })[tab](v);
}
function setHeader(t, s) { $('#title').textContent = t; $('#subtitle').textContent = s || ''; }
document.querySelectorAll('nav.tabs [data-tab]').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
$('#avatar').onclick = () => { if (doc) go('perfil'); };

/* ---------- entrada: escolher ou criar perfil ---------- */
let onbMode = 'list', onbPick = null, onbList = null;
async function viewOnboarding() {
  document.body.classList.add('onb');
  setHeader('Bem-vindo', 'Quem está treinando?');
  $('#avatar').innerHTML = '';
  const v = $('#view');
  if (onbList === null) {
    v.innerHTML = '<div class="empty">Carregando perfis…</div>';
    try { const r = await fetch(API, { cache: 'no-store' }); onbList = r.ok ? await r.json() : []; if (!r.ok) onbList.offline = true; }
    catch { onbList = []; onbList.offline = true; }
    if (doc) return;
  }
  const legacy = lsGet(LS.legacy) && !localStorage.getItem(LS.legacyDone);
  if (onbMode === 'pin' && onbPick) {
    const p = onbList.find(x => x.id === onbPick);
    v.innerHTML = `<div class="card center">${avatar(p, 88)}<h3 style="margin-top:10px">${esc(p.profile.name)}</h3><p class="small muted">Digite seu PIN de 4 números</p>
      <input id="pinIn" class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="PIN">
      <button class="btn lime block" id="pinGo" style="margin-top:12px">Entrar</button>
      <button class="btn ghost block" id="pinBack" style="margin-top:8px">Voltar</button></div>`;
    $('#pinIn').focus();
    $('#pinBack').onclick = () => { onbMode = 'list'; render(); };
    const goPin = async () => {
      const pin = $('#pinIn').value.trim();
      try {
        const r = await fetch(`${API}?id=${p.id}`, { headers: { 'x-pin': pin }, cache: 'no-store' });
        if (r.status === 403) return toast('PIN incorreto');
        if (!r.ok) throw new Error(r.status);
        const d = await r.json();
        session = { id: p.id, pin }; lsSet(LS.session, session);
        doc = { ...d, dirty: false }; doc.data = normalizeData(doc.data); doc.social ||= { kudos: [], comments: [] }; state = doc.data; persist();
        others = onbList.filter(x => x.id !== p.id); lsSet(LS.others, others);
        syncState = 'ok'; tab = 'hoje'; render(); toast(`Olá, ${doc.profile.name.split(' ')[0]}!`);
      } catch { toast('Sem conexão com o servidor. Tente de novo.'); }
    };
    $('#pinGo').onclick = goPin; $('#pinIn').onkeydown = e => { if (e.key === 'Enter') goPin(); };
    return;
  }
  if (onbMode === 'new') {
    v.innerHTML = `<div class="card">
      <h3>Criar meu perfil</h3><p class="small muted" style="margin:4px 0 14px">Cada pessoa tem o próprio perfil. O PIN protege seus dados: só quem sabe o PIN entra no seu perfil.</p>
      <label class="f">Nome</label><input id="nName" placeholder="Como quer ser chamado(a)?">
      <div class="g2" style="margin-top:10px"><div><label class="f">PIN (4 números)</label><input id="nPin" class="pin sm" type="password" inputmode="numeric" maxlength="4"></div>
        <div><label class="f">Repita o PIN</label><input id="nPin2" class="pin sm" type="password" inputmode="numeric" maxlength="4"></div></div>
      <div class="g2" style="margin-top:10px">
        <div><label class="f">Sexo</label><select id="nSex"><option value="">—</option><option value="m">Masculino</option><option value="f">Feminino</option></select></div>
        <div><label class="f">Idade</label><input id="nAge" inputmode="numeric" placeholder="anos"></div>
        <div><label class="f">Altura (cm)</label><input id="nH" inputmode="numeric" placeholder="ex.: 170"></div>
        <div><label class="f">Peso (kg)</label><input id="nW" inputmode="decimal" placeholder="ex.: 70"></div></div>
      ${legacy ? `<label class="buy" style="margin-top:12px"><input type="checkbox" id="nImport" checked><span class="grow small">Trazer os treinos e registros que já estão salvos neste celular</span></label>` : ''}
      ${onbList.offline ? '<p class="small" style="color:var(--down)">Sem conexão com o servidor: o perfil fica só neste celular até a conexão voltar.</p>' : ''}
      <button class="btn lime block" id="nGo" style="margin-top:14px">Criar perfil</button>
      <button class="btn ghost block" id="nBack" style="margin-top:8px">Voltar</button></div>`;
    $('#nBack').onclick = () => { onbMode = 'list'; render(); };
    $('#nGo').onclick = async () => {
      const name = $('#nName').value.trim(), pin = $('#nPin').value.trim();
      if (!name) return toast('Digite seu nome');
      if (!/^\d{4}$/.test(pin)) return toast('O PIN precisa ter 4 números');
      if (pin !== $('#nPin2').value.trim()) return toast('Os PINs não são iguais');
      const age = Math.round(num($('#nAge').value)), height = Math.round(num($('#nH').value)), weight = num($('#nW').value);
      let data = blankData();
      const old = legacy && $('#nImport')?.checked ? lsGet(LS.legacy) : null;
      if (old) {
        const { profile: _op, ...rest } = old;
        data = normalizeData({ ...rest, version: 3, active: null });
        if (data.planName === 'Seca barriga') data.workouts.forEach(w => w.exercises.forEach(e => { if (w.name === 'Superior B' && e.name === 'Rosca alternada') { e.name = 'Rosca inversa'; e.repMax = 15; } }));
        localStorage.setItem(LS.legacyDone, '1');
      }
      const id = uid().replace(/[^a-z0-9]/g, '').slice(0, 16);
      const profile = { name, sex: $('#nSex').value || '', age: age > 0 ? age : null, height: height > 0 ? height : null, weight: weight > 0 ? Math.round(weight * 10) / 10 : null,
        bio: '', city: '', gym: '', goal: '', photo: null, since: dayKey() };
      if (profile.weight && !data.body.some(b => b.date === dayKey())) data.body.push({ date: dayKey(), weight: profile.weight });
      session = { id, pin }; lsSet(LS.session, session);
      doc = { id, updatedAt: Date.now(), profile, data, social: { kudos: [], comments: [] }, dirty: true }; state = doc.data; persist();
      others = (onbList || []).slice(); lsSet(LS.others, others);
      tab = 'hoje'; render(); await pushDoc();
      if (syncState === 'limite') { localStorage.removeItem(LS.doc(id)); localStorage.removeItem(LS.session); session = null; doc = null; state = null; onbMode = 'list'; onbList = null; render(); return toast('Este app é só para 2 pessoas e os 2 perfis já existem. Entre no seu perfil.'); }
      toast(syncState === 'ok' ? 'Perfil criado ✓' : 'Perfil criado neste celular');
    };
    return;
  }
  v.innerHTML = `<div class="hero"><div class="k">Treino em grupo</div><h3>Quem está treinando?</h3><p>Escolha seu perfil ou crie um novo. Cada pessoa tem seu PIN.</p></div>
    ${onbList.length ? `<div class="card">${onbList.map(p => `<button class="person" data-pick="${p.id}">${avatar(p, 52)}<span class="grow"><b>${esc(p.profile.name)}</b>
      <span class="xs muted">${[p.profile.city, p.profile.gym].filter(Boolean).map(esc).join(' · ') || `${p.sessions.length} treinos`}</span></span><span class="muted">›</span></button>`).join('')}</div>` : ''}
    ${onbList.offline ? '<div class="card small muted">Não consegui falar com o servidor. Você ainda pode criar um perfil neste celular.</div>' : ''}
    <button class="btn lime block" id="newP">+ Criar meu perfil</button>`;
  v.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { onbPick = b.dataset.pick; onbMode = 'pin'; render(); });
  $('#newP').onclick = () => { onbMode = 'new'; render(); };
}
function logoutProfile() {
  if (doc.dirty && !confirm('Há alterações ainda não enviadas ao servidor. Se sair agora, elas ficam perdidas. Sair mesmo assim?')) return;
  localStorage.removeItem(LS.doc(doc.id)); localStorage.removeItem(LS.session);
  session = null; doc = null; state = null; onbMode = 'list'; onbList = null; stopRest(); render();
}

/* ---------- componentes ---------- */
function weekStrip(p = me(), mon = mondayOf(new Date())) {
  return `<div class="week">${Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mon, i), k = dayKey(d), ds = dayStatus(k, p);
    const icon = ds.st === 'done' ? ICON.check : ds.st === 'cardio' ? ICON.flame : ds.st === 'missed' ? ICON.x : '';
    return `<div class="day ${ds.st} ${k === dayKey() ? 'today' : ''}" title="${esc(ds.label || ds.planned)}">${DOW1[d.getDay()]}<b>${d.getDate()}</b><i>${icon}</i></div>`;
  }).join('')}</div>`;
}
function sessionStats(s) {
  const vol = s.items.reduce((t, it) => t + it.sets.reduce((x, z) => x + z.w * z.r, 0), 0);
  const sets = s.items.reduce((t, it) => t + it.sets.length, 0);
  return { vol, sets, dur: s.end ? (new Date(s.end) - new Date(s.date)) / 1000 : 0 };
}
function prsOf(p) {
  const best = {}, out = {};
  for (const s of [...p.sessions].sort((a, b) => a.date.localeCompare(b.date))) for (const it of s.items) {
    const b = Math.max(...it.sets.map(z => e1rm(z.w, z.r)));
    if (best[it.key] != null && b > best[it.key] + 0.01) (out[s.id] ||= []).push(it.name);
    best[it.key] = Math.max(best[it.key] ?? 0, b);
  }
  return out;
}
const exThumb = (name, size = 'sm') => { const info = exInfo(name); return info ? `<span class="frames ${size}"><img src="${exImg(info, 0)}" alt="" loading="lazy"><img src="${exImg(info, 1)}" alt="" loading="lazy"></span>` : `<span class="ex-ic">${ICON.dumbbell}</span>`; };

/* ---------- feed (estilo Strava) ---------- */
function feedItems(onlyId) {
  const items = [];
  for (const p of people()) {
    if (onlyId && p.id !== onlyId) continue;
    const prs = prsOf(p);
    for (const s of p.sessions) items.push({ p, s, prs: prs[s.id] || [], date: s.date });
    for (const [k, c] of Object.entries(p.checkins || {})) if (c.kind === 'presenca' && !sessionsOn(k, p).length) items.push({ p, ci: c, k, date: `${k}T${c.at && c.at !== '—' ? c.at : '12:00'}:00` });
  }
  return items.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 40);
}
const kudosFor = (o, s) => people().filter(p => (p.social?.kudos || []).some(k => k.o === o && k.s === s));
const commentsFor = (o, s) => people().flatMap(p => (p.social?.comments || []).filter(c => c.o === o && c.s === s).map(c => ({ ...c, by: p }))).sort((a, b) => a.at.localeCompare(b.at));
function feedCard(it) {
  const name = esc(it.p.profile.name || '?'), whoBtn = `data-person="${it.p.id}"`;
  if (it.ci) return `<div class="card feed"><div class="row"><button class="linkish" ${whoBtn} aria-label="Perfil de ${name}">${avatar(it.p, 40)}</button><div class="grow"><b>${name}</b> fez check-in na academia
    <div class="xs muted">${fmtDate(it.k, { weekday: 'long', day: 'numeric', month: 'short' })}${it.ci.at !== '—' ? ' às ' + it.ci.at : ''}</div></div><span class="chip up">✓ Presença</span></div></div>`;
  const st = sessionStats(it.s), sid = it.s.id, o = it.p.id;
  const kud = kudosFor(o, sid), iLiked = (doc.social.kudos || []).some(k => k.o === o && k.s === sid), comm = commentsFor(o, sid);
  const top = it.s.items.slice(0, 3).map(i => `${esc(i.name)} <span class="muted">${kg(topWeight(i.sets))} kg × ${i.sets.length}</span>`).join('<br>');
  return `<div class="card feed">
    <div class="row"><button class="linkish" ${whoBtn} aria-label="Perfil de ${name}">${avatar(it.p, 40)}</button><div class="grow"><b>${name}</b><div class="xs muted">${when(it.s.date)}</div></div>
      ${it.prs.length ? `<span class="chip up">🏆 ${it.prs.length} recorde${it.prs.length > 1 ? 's' : ''}</span>` : ''}</div>
    <h3 style="margin:12px 0 10px">${esc(it.s.name)}</h3>
    <div class="fstats"><div><span>Tempo</span><b>${st.dur ? fmtDur(st.dur) : '–'}</b></div><div><span>Volume</span><b>${int(st.vol)} kg</b></div><div><span>Séries</span><b>${st.sets}</b></div></div>
    <div class="small" style="margin-top:10px;line-height:1.6">${top}${it.s.items.length > 3 ? `<br><span class="muted">+ ${it.s.items.length - 3} exercícios</span>` : ''}</div>
    ${comm.length ? `<div class="comments">${comm.map(c => `<div class="cm">${avatar(c.by, 24)}<div><b class="xs">${esc(c.by.profile.name)}</b><div class="small">${esc(c.text)}</div></div></div>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:12px;gap:8px">
      <button class="btn sm ${iLiked ? 'lime' : ''}" data-kudo="${o}|${sid}" ${o === doc.id ? 'disabled' : ''} aria-label="Mandar força">${ICON.fist.replace('<svg', '<svg width="16" height="16"')} ${kud.length || ''}</button>
      <span class="xs muted grow">${kud.length ? kud.map(p => esc((p.profile.name || '').split(' ')[0])).join(', ') + ' mandou força' : ''}</span>
      <button class="btn sm ghost" data-cmt="${o}|${sid}">Comentar</button></div>
    <div class="cmbox" id="cm-${sid}" hidden><div class="row" style="gap:6px;margin-top:8px"><input placeholder="Escreva um comentário" maxlength="200" aria-label="Comentário"><button class="btn sm lime">Enviar</button></div></div></div>`;
}
function bindFeed(el) {
  el.querySelectorAll('[data-person]').forEach(b => b.onclick = () => { const id = b.dataset.person; go('perfil', { person: id === doc.id ? null : id }); });
  el.querySelectorAll('[data-kudo]').forEach(b => b.onclick = () => {
    const [o, s] = b.dataset.kudo.split('|'), k = (doc.social.kudos ||= []);
    const i = k.findIndex(x => x.o === o && x.s === s);
    if (i >= 0) k.splice(i, 1); else { k.push({ o, s, at: new Date().toISOString() }); toast('Você mandou força 👊'); }
    save(); render();
  });
  el.querySelectorAll('[data-cmt]').forEach(b => b.onclick = () => {
    const [o, s] = b.dataset.cmt.split('|'), box = el.querySelector(`#cm-${CSS.escape(s)}`);
    box.hidden = !box.hidden; const inp = box.querySelector('input'); inp.focus();
    const send = () => { const text = inp.value.trim(); if (!text) return; (doc.social.comments ||= []).push({ id: uid(), o, s, text, at: new Date().toISOString() }); save(); render(); };
    box.querySelector('button').onclick = send; inp.onkeydown = e => { if (e.key === 'Enter') send(); };
  });
}

/* ---------- HOJE ---------- */
function viewToday(v) {
  const now = new Date(), k = dayKey(now), name = doc.profile.name?.split(' ')[0] || '';
  setHeader(`Olá, ${name}`, now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
  const mon = mondayOf(now), done = weekCount(mon), goal = weekGoal(), streak = weekStreak();
  const sch = state.schedule[now.getDay()] || { kind: 'descanso' }, ds = dayStatus(k);
  let hero;
  if (state.active) {
    const d = state.active.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0), t = state.active.items.reduce((n, it) => n + it.sets.length, 0);
    hero = `<div class="hero"><div class="k">Em andamento</div><h3>${esc(state.active.name)}</h3><p>${d} de ${t} séries feitas</p><button class="btn block" data-act="resume">Continuar treino</button></div>`;
  } else if (ds.st === 'done') {
    const st = ds.s ? sessionStats(ds.s) : null;
    hero = `<div class="hero dark"><div class="k" style="color:var(--lime)">Check-in de hoje ✓</div><h3>${esc(ds.s ? ds.s.name : 'Presença na academia')}</h3>
      <p class="muted">${st ? `${fmtDur(st.dur)} · ${int(st.vol)} kg levantados` : 'Treino marcado. Bom trabalho!'}</p>
      ${sch.kind === 'treino' && workoutById(sch.id)?.finisher ? `<button class="btn block ${state.habits[k]?.cardio ? '' : 'lime'}" data-act="cardio">${state.habits[k]?.cardio ? '✓ Finalizador feito' : 'Marcar finalizador de cardio'}</button>` : ''}</div>`;
  } else if (sch.kind === 'treino' && workoutById(sch.id)) {
    const w = workoutById(sch.id), ups = w.exercises.filter(e => suggest(e).status === 'up').length;
    const ph = currentPhase();
    hero = `<div class="hero">${ICON.dumbbell.replace('<svg', '<svg class="deco"')}<div class="k">Treino de hoje${ph ? ` · ${ph.leve ? 'semana leve' : 'fase ' + ph.name}` : ''}</div><h3>${esc(w.name)}</h3><p>${esc(w.focus || '')}</p>
      <div class="meta"><span>${w.exercises.length} exercícios</span><span>~${estMin(w)} min</span>${ups ? `<span>▲ ${ups} para subir carga</span>` : ''}</div>
      <div class="g2"><button class="btn" data-start="${w.id}">Começar treino</button><button class="btn ghost-dark" data-act="checkin">Só check-in</button></div></div>`;
  } else if (sch.kind === 'cardio') {
    hero = `<div class="hero ${ds.st === 'cardio' ? 'dark' : ''}">${ICON.flame.replace('<svg', '<svg class="deco"')}<div class="k" ${ds.st === 'cardio' ? 'style="color:var(--lime)"' : ''}>${ds.st === 'cardio' ? 'Cardio feito ✓' : 'Dia de cardio'}</div>
      <h3>${esc(sch.title || 'Cardio')}</h3><p ${ds.st === 'cardio' ? 'class="muted"' : ''}>${esc(sch.text || '')}</p>${ds.st === 'cardio' ? '' : '<button class="btn block" data-act="cardioci">Fiz o cardio</button>'}</div>`;
  } else {
    hero = `<div class="hero dark">${ICON.moon.replace('<svg', '<svg class="deco"')}<div class="k" style="color:var(--lime)">Descanso</div><h3>Recuperação também é treino</h3>
      <p class="muted">Caminhe, beba água e durma bem.</p><button class="btn ghost block" data-act="checkin">Fui treinar mesmo assim (check-in)</button></div>`;
  }
  const wa = waterNow(), feed = feedItems().slice(0, 3);
  v.innerHTML = `<div class="card weekcard"><div class="row between"><b>Sua semana</b><span class="small"><b class="${done >= goal ? 'pos' : ''}">${done} de ${goal}</b> treinos${streak > 1 ? ` · 🔥 ${streak} semanas` : ''}</span></div>
      ${weekStrip()}<div class="bar"><span style="width:${Math.min(100, done / goal * 100)}%"></span></div></div>
    ${hero}
    ${state.period ? '' : phaseCard()}
    <div class="card"><div class="row between"><div><b>Água</b><div class="small muted">${kg(wa.count)} de ${wa.goalBottles} garrafas${wa.count >= wa.goalBottles ? ' · meta batida!' : ''}</div></div>
      <button class="btn lime sm" data-act="bottle">+ Garrafa completa</button></div>${bottlesRow(wa, 'sm')}</div>
    ${nextMealHtml(k)}
    ${feed.length ? `<h2>Atividade da galera <button class="btn sm ghost" data-go="perfil">Ver tudo</button></h2>${feed.map(feedCard).join('')}` : ''}
    <h2>Recado do seu personal</h2><div class="card tip-card"><div class="ex-ic">${ICON.chat}</div><p style="margin:0" class="small">${esc(TIPS[Math.floor(now / 864e5) % TIPS.length])}</p></div>`;
  v.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startWorkout(b.dataset.start));
  v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  v.querySelectorAll('[data-planner]').forEach(b => b.onclick = () => go('treino', { planner: true }));
  v.querySelectorAll('[data-nexteat]').forEach(b => b.onclick = () => { toggleMeal(k, b.dataset.nexteat); render(); });
  v.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'resume') go('ativo');
    if (a === 'checkin') { checkIn(k, 'presenca'); render(); }
    if (a === 'cardioci') { state.habits[k] = { ...(state.habits[k] || {}), cardio: true }; checkIn(k, 'cardio'); render(); }
    if (a === 'cardio') { const h = (state.habits[k] ||= {}); h.cardio = !h.cardio; save(); render(); }
    if (a === 'bottle') { addBottle(); render(); }
  });
  bindFeed(v);
}

/* ---------- TREINO ---------- */
function viewTraining(v) {
  if (plannerOpen) return viewPlanner(v);
  if (editing) return viewEdit(v);
  setHeader('Treino', `Plano: ${state.planName || 'personalizado'} · meta de ${weekGoal()} treinos por semana`);
  const tabs = { semana: 'Semana', plano: 'Plano', exercicios: 'Exercícios' };
  v.innerHTML = `<div class="pills">${Object.entries(tabs).map(([k, l]) => `<button data-tt="${k}" class="${treinoTab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="tt"></div>`;
  v.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => { treinoTab = b.dataset.tt; render(); });
  ({ semana: trainWeek, plano: trainPlan, exercicios: trainLibrary })[treinoTab]($('#tt'));
  v.querySelectorAll('[data-planner]').forEach(b => b.onclick = () => { plannerOpen = true; render(); scrollTo(0, 0); });
}

function trainWeek(el) {
  const mon = addDays(mondayOf(new Date()), weekOff * 7), goal = weekGoal(), done = weekCount(mon), today = dayKey();
  const label = `${fmtDate(mon, { day: 'numeric', month: 'short' })} – ${fmtDate(addDays(mon, 6), { day: 'numeric', month: 'short' })}`;
  const rows = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mon, i), k = dayKey(d), ds = dayStatus(k);
    const ic = { done: ICON.check, cardio: ICON.flame, missed: ICON.x }[ds.st] || '';
    let detail = '', action = '';
    if (ds.s) { const st = sessionStats(ds.s); detail = `${st.dur ? fmtDur(st.dur) + ' · ' : ''}${int(st.vol)} kg · ${st.sets} séries`; }
    else if (ds.st === 'done') detail = `Check-in${ds.ci?.at && ds.ci.at !== '—' ? ' às ' + ds.ci.at : ''}`;
    else if (ds.st === 'cardio') detail = 'Cardio feito';
    else if (ds.st === 'missed') { detail = 'Sem registro'; action = `<button class="btn sm ghost" data-ci="${k}">Fui, marcar</button>`; }
    else if (ds.st === 'today' && ds.sch?.kind === 'treino') action = `<button class="btn sm lime" data-start="${ds.sch.id}">Começar</button>`;
    else if (ds.st === 'today' && ds.sch?.kind === 'cardio') action = `<button class="btn sm lime" data-cardio="${k}">Fiz</button>`;
    else if (ds.st === 'today') action = `<button class="btn sm ghost" data-ci="${k}">Check-in</button>`;
    return `<div class="dayrow ${ds.st} ${k === today ? 'is-today' : ''}"><span class="dot">${ic}</span>
      <div class="grow"><b>${DOW[d.getDay()]} ${d.getDate()}</b> <span class="muted small">· ${esc(ds.s ? ds.s.name : ds.planned)}</span>${detail ? `<div class="xs muted">${detail}</div>` : ''}</div>${action}</div>`;
  }).join('');
  const base = new Date(new Date().getFullYear(), new Date().getMonth() + monthOff, 1);
  const first = mondayOf(base);
  let cells = '', trained = 0, planned = 0;
  for (let i = 0; i < 42; i++) {
    const d = addDays(first, i); if (i % 7 === 0 && i > 0 && d.getMonth() !== base.getMonth()) break;
    const k = dayKey(d), inMonth = d.getMonth() === base.getMonth(), ds = dayStatus(k);
    if (inMonth && k <= today) { if (ds.st === 'done') trained++; if (state.schedule[d.getDay()]?.kind === 'treino') planned++; }
    cells += `<div class="cal-c ${inMonth ? ds.st : 'out'} ${k === today ? 'is-today' : ''}">${d.getDate()}${inMonth && ds.st === 'done' ? `<i>${ICON.check}</i>` : ''}</div>`;
  }
  const weeks = Array.from({ length: 8 }, (_, i) => { const m = addDays(mondayOf(new Date()), (i - 7) * 7); return { m, c: weekCount(m) }; });
  const maxC = Math.max(goal, ...weeks.map(w => w.c));
  el.innerHTML = phaseCard() + `<div class="card">
      <div class="row between"><button class="btn icon" data-wk="-1" aria-label="Semana anterior">‹</button><div class="center"><b>${label}</b><div class="xs muted">${weekOff === 0 ? 'Esta semana' : weekOff === -1 ? 'Semana passada' : `${-weekOff} semanas atrás`}</div></div>
        <button class="btn icon" data-wk="1" aria-label="Próxima semana" ${weekOff >= 0 ? 'disabled' : ''}>›</button></div>
      <div class="row between" style="margin:14px 0 6px"><span class="small muted">Treinos na semana</span><b class="${done >= goal ? 'pos' : ''}">${done} de ${goal}${done >= goal ? ' ✓' : ''}</b></div>
      <div class="bar"><span style="width:${Math.min(100, done / goal * 100)}%"></span></div>
      <div style="margin-top:8px">${rows}</div></div>
    <h2>Calendário <span class="row" style="gap:6px"><button class="btn icon" data-mo="-1" aria-label="Mês anterior">‹</button><button class="btn icon" data-mo="1" aria-label="Próximo mês" ${monthOff >= 0 ? 'disabled' : ''}>›</button></span></h2>
    <div class="card"><div class="center" style="margin-bottom:10px"><b>${(m => m[0].toUpperCase() + m.slice(1))(base.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))}</b></div>
      <div class="cal">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(x => `<div class="cal-h">${x}</div>`).join('')}${cells}</div>
      <div class="legend"><span><i class="lgd done"></i>Treinou</span><span><i class="lgd missed"></i>Faltou</span><span><i class="lgd cardio"></i>Cardio</span></div>
      <div class="stats" style="margin:14px 0 0"><div class="stat"><span>Treinos</span><b>${trained}</b><em class="muted">no mês</em></div>
        <div class="stat"><span>Frequência</span><b>${planned ? Math.min(100, Math.round(trained / planned * 100)) : 0}%</b><em class="muted">do planejado</em></div>
        <div class="stat"><span>Sequência</span><b>${weekStreak()}</b><em class="muted">semanas na meta</em></div></div></div>
    <h2>Progressão <small>últimas 8 semanas</small></h2>
    <div class="card"><div class="wbars" style="grid-template-columns:repeat(8,1fr)">${weeks.map(w => `<div class="wcol" title="${fmtDate(w.m)}: ${w.c} de ${goal}"><span class="v">${w.c || ''}</span>
      <div class="fill ${w.c >= goal ? 'ok' : ''}" style="height:${Math.max(3, w.c / maxC * 82)}%"></div><div class="mark" style="bottom:${goal / maxC * 82}%"></div></div>`).join('')}</div>
      <div class="wlab" style="grid-template-columns:repeat(8,1fr)">${weeks.map((w, i) => `<span class="${i === 7 ? 't' : ''}">${fmtDate(w.m, { day: 'numeric', month: 'numeric' })}</span>`).join('')}</div>
      <p class="xs muted" style="margin:10px 0 0">Treinos por semana. Verde: meta de ${goal} batida. Tracejado: a meta.</p></div>`;
  el.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { weekOff = Math.min(0, weekOff + +b.dataset.wk); render(); });
  el.querySelectorAll('[data-mo]').forEach(b => b.onclick = () => { monthOff = Math.min(0, monthOff + +b.dataset.mo); render(); });
  el.querySelectorAll('[data-ci]').forEach(b => b.onclick = () => { checkIn(b.dataset.ci, 'presenca'); render(); });
  el.querySelectorAll('[data-cardio]').forEach(b => b.onclick = () => { const k = b.dataset.cardio; state.habits[k] = { ...(state.habits[k] || {}), cardio: true }; checkIn(k, 'cardio'); render(); });
  el.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startWorkout(b.dataset.start));
}

function trainPlan(el) {
  const lock = state.active ? 'disabled' : '';
  const opts = cur => [`<option value="descanso" ${cur.kind === 'descanso' ? 'selected' : ''}>Descanso</option>`, `<option value="cardio" ${cur.kind === 'cardio' ? 'selected' : ''}>Cardio</option>`,
    ...state.workouts.map(w => `<option value="w:${w.id}" ${cur.kind === 'treino' && cur.id === w.id ? 'selected' : ''}>${esc(w.name)}</option>`)].join('');
  el.innerHTML = phaseCard(true) + `<button class="btn lime block" data-planner ${lock} style="margin-bottom:12px">${ICON.bolt.replace('<svg', '<svg width="18" height="18"')} ${state.setup ? 'Remontar meu treino' : 'Montar meu treino com o app'}</button>
    ${state.workouts.map(w => `<div class="card">
      <div class="row between"><div class="grow"><h3>${esc(w.name)}</h3><div class="small muted">${esc(w.focus || '')} · ~${estMin(w)} min</div></div><span class="chip">${w.exercises.length} exerc.</span></div>
      <div style="margin-top:10px">${w.exercises.map(e => { const s = suggest(e), [c, l] = STATUS[s.status], info = exInfo(e.name), r = rx(e);
        return `<button class="ex-row" data-ex="${esc(e.name)}">${exThumb(e.name)}<span class="grow"><b>${esc(e.name)}</b>
          <span class="xs muted">${r.sets} × ${r.repMin}–${r.repMax} · pausa ${r.rest}s${s.w != null ? ` · ${kg(s.w)} kg` : ''}${info ? ' · ' + info.p.map(m => MUSCLES[m]).join(', ') : ''}</span></span><span class="chip ${c}">${l}</span></button>`; }).join('')}
      ${w.finisher ? `<div class="ex-row static"><span class="ex-ic">${ICON.flame}</span><span class="grow"><b>Finalizador</b><span class="xs muted">${esc(w.finisher)} · ${w.finMin || 10} min</span></span></div>` : ''}</div>
      <div class="g2" style="margin-top:12px"><button class="btn lime" data-start="${w.id}" ${lock}>Iniciar</button><button class="btn" data-edit="${w.id}" ${lock}>Editar</button></div></div>`).join('')}
    <button class="btn ghost block" id="addW" ${lock}>+ Nova ficha</button>
    <h2>Dias da semana</h2>
    <div class="card">${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="sched"><b>${DOW[d]}</b><select data-day="${d}" aria-label="${DOW[d]}" ${lock}>${opts(state.schedule[d] || { kind: 'descanso' })}</select></div>`).join('')}</div>
    <h2>Trocar de plano</h2>
    <div class="card"><p class="small muted" style="margin:0 0 10px">Substitui suas fichas e a semana. O histórico de treinos é mantido.</p>
      <div class="row"><select id="tpl" ${lock}>${Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select><button class="btn lime" id="useTpl" ${lock}>Usar</button></div></div>`;
  el.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => openExercise(b.dataset.ex));
  el.querySelectorAll('[data-day]').forEach(sel => sel.onchange = () => {
    const d = +sel.dataset.day, val = sel.value;
    state.schedule[d] = val === 'descanso' ? { kind: 'descanso' } : val === 'cardio' ? { kind: 'cardio', title: 'Cardio', text: CARDIO_TEXT } : { kind: 'treino', id: val.slice(2) };
    save(); toast('Semana atualizada');
  });
  el.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startWorkout(b.dataset.start));
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editing = b.dataset.edit; render(); scrollTo(0, 0); });
  $('#addW').onclick = () => { const w = wk(`Treino ${String.fromCharCode(65 + state.workouts.length)}`, '', '', 0, []); state.workouts.push(w); state.planName = 'personalizado'; save(); editing = w.id; render(); };
  $('#useTpl').onclick = () => {
    const t = TEMPLATES[$('#tpl').value];
    if (!confirm(`Trocar suas fichas pelo plano "${t.label}"?`)) return;
    const p = t.build(); state.workouts = p.workouts; state.schedule = p.schedule; state.planName = p.name; save(); toast('Plano aplicado'); render();
  };
}

function trainLibrary(el) {
  const list = EX_LIST.map(x => exInfo(x[0])).filter(i => !muscleFilter || i.p.includes(muscleFilter) || i.s.includes(muscleFilter))
    .sort((a, b) => (muscleFilter ? (b.p.includes(muscleFilter) - a.p.includes(muscleFilter)) : 0) || a.name.localeCompare(b.name));
  el.innerHTML = `<div class="chips">${[['', 'Todos'], ...Object.entries(MUSCLES)].map(([k, l]) => `<button data-mf="${k}" class="${muscleFilter === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="exgrid">${list.map(i => `<button class="excard" data-ex="${esc(i.name)}"><span class="frames md"><img src="${exImg(i, 0)}" alt="" loading="lazy"><img src="${exImg(i, 1)}" alt="" loading="lazy"></span>
      <b>${esc(i.name)}</b><span class="xs muted">${i.p.map(m => MUSCLES[m]).join(', ')}</span></button>`).join('')}</div>
    <p class="xs muted" style="margin:12px 2px 0">Fotos: Free Exercise DB (domínio público).</p>`;
  el.querySelectorAll('[data-mf]').forEach(b => b.onclick = () => { muscleFilter = b.dataset.mf; render(); });
  el.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => openExercise(b.dataset.ex));
}

function viewExercise(v) {
  const info = exInfo(exDetail), key = norm(exDetail);
  setHeader(exDetail, info ? 'Trabalha: ' + info.p.map(m => MUSCLES[m]).join(', ') : '');
  const inPlan = state.workouts.flatMap(w => w.exercises.filter(e => norm(e.name) === key).map(e => ({ w, e })));
  const hist = historyOf(key), all = hist.flatMap(h => h.sets);
  v.innerHTML = `<button class="btn sm ghost" id="back" style="margin-bottom:12px">${ICON.back} Voltar</button>
    ${info ? `<div class="card" style="padding:10px"><span class="frames lg"><img src="${exImg(info, 0)}" alt="Posição inicial: ${esc(info.name)}"><img src="${exImg(info, 1)}" alt="Posição final: ${esc(info.name)}"></span>
      <p class="xs muted center" style="margin:6px 0 0">Início e fim do movimento</p></div>
    <div class="card"><h3>Músculos trabalhados</h3><div class="row wrap" style="gap:6px;margin:10px 0">${muscleChips(info)}</div>${bodyMap(info.p, info.s, 'lg')}
      <p class="xs muted" style="margin:6px 0 0">Verde forte: músculo principal. Verde claro: ajuda no movimento.</p></div>
    <div class="card"><h3>Como fazer</h3><ol class="notes steps">${info.how.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <h3 style="margin-top:14px">Erros comuns</h3><ul class="notes">${info.errors.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="small muted" style="margin:12px 0 0">Ritmo: 2 a 3 segundos na descida, sem quicar, subida firme. Solte o ar na fase de força.</p></div>` : '<div class="card small muted">Este exercício ainda não tem foto e descrição na biblioteca.</div>'}
    ${inPlan.length ? `<div class="card"><h3>No seu plano</h3>${inPlan.map(({ w, e }) => { const r = rx(e); return `<div class="food"><span>${esc(w.name)}</span><span>${r.sets} × ${r.repMin}–${r.repMax} · pausa ${r.rest}s</span></div>
      <p class="small" style="margin:6px 0 10px">${esc(suggest(e).text)}</p>`; }).join('')}</div>` : ''}
    ${hist.length ? `<div class="card"><h3>Seu histórico</h3><div class="stats" style="margin:10px 0"><div class="stat"><span>Recorde</span><b>${kg(topWeight(all))}</b><em class="muted">kg</em></div>
      <div class="stat"><span>Força est.</span><b>${int(Math.max(...all.map(s => e1rm(s.w, s.r))))}</b><em class="muted">kg (1RM)</em></div><div class="stat"><span>Sessões</span><b>${hist.length}</b></div></div>
      ${hist.slice(0, 5).map(h => `<div class="food"><span>${fmtDate(h.date)}</span><span>${h.sets.map(s => `${kg(s.w)}×${s.r}`).join(' · ')}</span></div>`).join('')}</div>` : ''}`;
  $('#back').onclick = () => { exDetail = null; render(); };
}

function viewEdit(v) {
  const wi = state.workouts.findIndex(w => w.id === editing);
  if (wi < 0) { editing = null; return render(); }
  const w = state.workouts[wi];
  setHeader('Editar ficha', w.name);
  v.innerHTML = `<button class="btn sm ghost" id="back" style="margin-bottom:12px">${ICON.back} Voltar</button>
    <div class="card"><label class="f">Nome da ficha</label><input data-w="name" value="${esc(w.name)}">
      <div class="g2" style="margin-top:10px"><div><label class="f">Foco</label><input data-w="focus" value="${esc(w.focus || '')}"></div>
      <div><label class="f">Finalizador (min)</label><input data-w="finMin" inputmode="numeric" value="${w.finMin || ''}" placeholder="0"></div></div>
      <label class="f" style="margin-top:10px">Finalizador (cardio no fim)</label><input data-w="finisher" value="${esc(w.finisher || '')}">
      ${state.period ? '<p class="xs muted" style="margin:10px 0 0">Plano com periodização: repetições e pausas seguem a fase atual. Aqui você muda exercícios, séries e aumento de carga.</p>' : ''}
      ${w.exercises.map((e, ei) => `<div class="ex-edit" data-e="${ei}"><label class="f">Exercício ${ei + 1}</label><input list="exlib" data-k="name" value="${esc(e.name)}">
        <div class="g4" style="margin-top:8px"><div><label class="f">Séries</label><input inputmode="numeric" data-k="sets" value="${e.sets}"></div>
          <div><label class="f">Reps mín.</label><input inputmode="numeric" data-k="repMin" value="${e.repMin}"></div>
          <div><label class="f">Reps máx.</label><input inputmode="numeric" data-k="repMax" value="${e.repMax}"></div>
          <div><label class="f">Pausa (s)</label><input inputmode="numeric" data-k="rest" value="${e.rest}"></div></div>
        <div class="row" style="margin-top:8px"><div style="width:110px"><label class="f">Aumento (kg)</label><input inputmode="decimal" data-k="inc" value="${kg(e.inc)}"></div><div class="grow"></div>
          <button class="btn icon" data-up ${ei === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button class="btn icon" data-down ${ei === w.exercises.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
          <button class="btn sm danger" data-rmex>Remover</button></div></div>`).join('')}
      <button class="btn lime block" id="addEx" style="margin-top:16px">+ Exercício</button></div>
    <button class="btn danger ghost block" id="rmW">Apagar ficha</button>`;
  const back = () => { editing = null; render(); scrollTo(0, 0); };
  $('#back').onclick = back;
  v.querySelectorAll('[data-w]').forEach(inp => inp.onchange = () => {
    const k = inp.dataset.w;
    if (k === 'finMin') { const n = num(inp.value); w.finMin = n >= 0 ? Math.round(n) : 0; } else if (k === 'name') w.name = inp.value.trim() || w.name; else w[k] = inp.value.trim();
    state.planName = 'personalizado'; save();
  });
  v.querySelectorAll('.ex-edit').forEach(box => {
    const ei = +box.dataset.e, e = w.exercises[ei];
    box.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.k;
      if (k === 'name') { e.name = inp.value.trim() || e.name; inp.value = e.name; }
      else {
        let n = num(inp.value);
        if (!(n > 0) && !(k === 'rest' && n === 0)) { inp.value = k === 'inc' ? kg(e[k]) : e[k]; toast('Valor inválido'); return; }
        if (k !== 'inc') n = Math.round(n);
        e[k] = n;
        if (e.repMin > e.repMax) { [e.repMin, e.repMax] = [e.repMax, e.repMin]; save(); render(); return; }
      }
      state.planName = 'personalizado'; save();
    });
    const move = dir => { const a = w.exercises; [a[ei], a[ei + dir]] = [a[ei + dir], a[ei]]; save(); render(); };
    box.querySelector('[data-up]').onclick = () => move(-1);
    box.querySelector('[data-down]').onclick = () => move(1);
    box.querySelector('[data-rmex]').onclick = () => { if (confirm(`Remover "${e.name}"?`)) { w.exercises.splice(ei, 1); save(); render(); } };
  });
  $('#addEx').onclick = () => { w.exercises.push(ex('Novo exercício', 3, 8, 12, 2.5, 60)); save(); render(); const all = v.querySelectorAll('.ex-edit'); all[all.length - 1]?.scrollIntoView({ block: 'center' }); };
  $('#rmW').onclick = () => {
    if (!confirm(`Apagar a ficha "${w.name}"? O histórico continua salvo.`)) return;
    state.workouts.splice(wi, 1); state.schedule = state.schedule.map(s => s.kind === 'treino' && s.id === w.id ? { kind: 'descanso' } : s); save(); back();
  };
}

/* ---------- treino em andamento ---------- */
function startWorkout(id) {
  const w = workoutById(id);
  if (!w || !w.exercises.length) return toast('Adicione exercícios a esta ficha primeiro');
  if (state.active) return go('ativo');
  const ph = currentPhase();
  state.active = { id: uid(), workoutId: w.id, name: w.name, start: new Date().toISOString(), finisher: w.finisher || '', finMin: w.finMin || 0, phase: ph ? ph.id : null, phaseName: ph ? (ph.leve ? `${ph.name} · semana leve` : ph.name) : '',
    items: w.exercises.map(e => { const s = suggest(e), r = rx(e);
      return { name: e.name, cfg: { sets: r.sets, repMin: r.repMin, repMax: r.repMax, inc: r.inc, rest: r.rest }, sug: { status: s.status, text: s.text, w: s.w }, sets: s.reps.map(x => ({ w: s.w ?? '', r: x, done: false })) }; }) };
  if (!state.checkins[dayKey()]) state.checkins[dayKey()] = { at: nowHM(), kind: 'treino' };
  save(); go('ativo');
}
const heavy = info => info && ['quadriceps', 'peito', 'costas', 'posteriores', 'gluteos', 'lombar'].some(m => info.p.includes(m));
function viewActive(v) {
  const a = state.active;
  const done = a.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0), total = a.items.reduce((n, it) => n + it.sets.length, 0);
  setHeader(a.name, `${a.phaseName ? a.phaseName + ' · ' : ''}${done} de ${total} séries · começou ${new Date(a.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
  const h = (state.habits[dayKey(a.start)] ||= {});
  v.innerHTML = `<div class="progress-top"><span style="width:${total ? done / total * 100 : 0}%"></span></div>` + a.items.map((it, i) => {
    const [cls, lbl] = STATUS[it.sug.status], info = exInfo(it.name), last = historyOf(norm(it.name), a.id)[0];
    const allDone = it.sets.every(s => s.done);
    return `<div class="card ${allDone ? 'ex-done' : ''}" data-i="${i}">
      <div class="row" style="align-items:flex-start"><button class="linkish" data-ex="${esc(it.name)}" aria-label="Ver ${esc(it.name)}">${exThumb(it.name, 'md')}</button>
        <div class="grow"><div class="row between"><span class="xs muted">Exercício ${i + 1} de ${a.items.length}</span><span class="chip ${cls}">${lbl}</span></div>
          <div class="ex-title">${esc(it.name)}</div><div class="row wrap" style="gap:4px;margin-top:4px">${info ? info.p.map(m => `<span class="chip up">${MUSCLES[m]}</span>`).join('') : ''}</div></div></div>
      <div class="target"><span><b>${it.cfg.sets}</b> séries</span><span><b>${it.cfg.repMin}–${it.cfg.repMax}</b> reps</span><span><b>${it.cfg.rest}s</b> pausa</span><span><b>2–3 s</b> descida</span></div>
      ${(i === 0 || heavy(info)) && it.cfg.rest >= 75 && it.sug.w ? `<div class="warm">Aquecimento (não conta): 1 × 10 com ~${kg(roundTo(it.sug.w * 0.5, it.cfg.inc))} kg e 1 × 5 com ~${kg(roundTo(it.sug.w * 0.7, it.cfg.inc))} kg</div>` : ''}
      <div class="hint">${esc(it.sug.text)}${last ? `<br><span class="xs">Último: ${last.sets.map(s => `${kg(s.w)}×${s.r}`).join(' · ')}</span>` : ''}</div>
      ${info ? `<details class="how"><summary>Como fazer com precisão</summary><ol class="notes steps">${info.how.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <div class="xs muted" style="margin-top:8px"><b>Evite:</b> ${info.errors.map(esc).join(' ')}</div></details>` : ''}
      <div class="set-head"><span>#</span><span>Carga (kg)</span><span>Reps</span><span></span></div>
      ${it.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''}" data-j="${j}"><span class="n">${j + 1}</span>
        <input inputmode="decimal" data-f="w" value="${esc(s.w)}" placeholder="kg" aria-label="Carga da série ${j + 1}">
        <input inputmode="numeric" data-f="r" value="${esc(s.r)}" placeholder="reps" aria-label="Repetições da série ${j + 1}">
        <button class="check" data-check aria-label="Concluir série ${j + 1}">✓</button></div>`).join('')}
      <div class="row"><button class="btn sm" data-add>+ Série</button><button class="btn sm" data-rm ${it.sets.length <= 1 ? 'disabled' : ''}>− Série</button></div></div>`;
  }).join('') +
    (a.finisher ? `<div class="card"><div class="row"><span class="ex-ic">${ICON.flame}</span><div class="grow"><div class="ex-title">Finalizador</div><div class="small muted">${esc(a.finisher)} · ${a.finMin || 10} min</div></div>
      <button class="check" style="${h.cardio ? 'background:var(--lime);color:var(--lime-ink)' : ''}" id="finCheck" aria-label="Finalizador feito">✓</button></div></div>` : '') +
    `<button class="btn lime block" id="finish">Finalizar treino</button><button class="btn danger block" id="cancel" style="margin-top:10px;background:transparent">Descartar treino</button>`;
  v.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => openExercise(b.dataset.ex));
  v.querySelectorAll('.card[data-i]').forEach(card => {
    const it = a.items[+card.dataset.i];
    card.querySelectorAll('.set').forEach(row => {
      const s = it.sets[+row.dataset.j];
      row.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
        s[inp.dataset.f] = inp.value;
        if (inp.dataset.f === 'w' && +row.dataset.j === 0) it.sets.forEach((o, k) => { if (k > 0 && !o.done) { o.w = inp.value; const el = card.querySelector(`.set[data-j="${k}"] [data-f="w"]`); if (el) el.value = inp.value; } });
        save();
      }));
      row.querySelector('[data-check]').onclick = () => {
        if (!s.done) { if (!(num(s.w) >= 0) || !(num(s.r) > 0)) return toast('Preencha carga e repetições'); s.done = true; save(); render(); startRest(it.cfg.rest); }
        else { s.done = false; save(); render(); }
      };
    });
    card.querySelector('[data-add]').onclick = () => { const l = it.sets[it.sets.length - 1]; it.sets.push({ w: l?.w ?? '', r: l?.r ?? it.cfg.repMin, done: false }); save(); render(); };
    card.querySelector('[data-rm]').onclick = () => { if (it.sets.length > 1) { it.sets.pop(); save(); render(); } };
  });
  $('#finCheck', v)?.addEventListener('click', () => { h.cardio = !h.cardio; save(); render(); });
  $('#finish').onclick = finishWorkout;
  $('#cancel').onclick = () => { if (confirm('Descartar este treino? Nada será salvo.')) { state.active = null; save(); stopRest(); go('hoje'); } };
}
function finishWorkout() {
  const a = state.active;
  const items = a.items.map(it => ({ key: norm(it.name), name: it.name, sets: it.sets.filter(s => s.done).map(s => ({ w: num(s.w), r: Math.round(num(s.r)) })).filter(s => s.w >= 0 && s.r > 0) })).filter(it => it.sets.length);
  if (!items.length) { if (confirm('Nenhuma série foi concluída. Descartar o treino?')) { state.active = null; save(); go('hoje'); } return; }
  const pending = a.items.reduce((n, it) => n + it.sets.filter(s => !s.done).length, 0);
  if (pending && !confirm(`${pending} série(s) não marcada(s) como feita(s) serão ignoradas. Finalizar mesmo assim?`)) return;
  const prs = [];
  for (const it of items) { const prev = historyOf(it.key).flatMap(h => h.sets), best = Math.max(...it.sets.map(s => e1rm(s.w, s.r))); if (prev.length && best > Math.max(...prev.map(s => e1rm(s.w, s.r))) + 0.01) prs.push(it.name); }
  const end = new Date(), k = dayKey(a.start);
  state.sessions.push({ id: a.id, workoutId: a.workoutId, name: a.name, date: a.start, end: end.toISOString(), items, phase: a.phase ?? null });
  state.checkins[k] = { at: new Date(a.start).toTimeString().slice(0, 5), kind: 'treino' };
  state.active = null; save(); stopRest();
  const st = sessionStats(state.sessions[state.sessions.length - 1]), w = workoutById(a.workoutId);
  tab = 'hoje'; document.querySelectorAll('nav.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === 'hoje'));
  setHeader('Mandou bem! 💪', a.name);
  $('#view').innerHTML = `<div class="hero">${ICON.trophy.replace('<svg', '<svg class="deco"')}<div class="k">Check-in feito ✓</div><h3>${weekCount(mondayOf(new Date()))}º treino da semana</h3>
      <p>Meta da semana: ${weekGoal()} treinos. Agora é comer bem e descansar.</p></div>
    <div class="stats"><div class="stat"><span>Duração</span><b>${fmtDur(st.dur)}</b></div><div class="stat"><span>Séries</span><b>${st.sets}</b></div><div class="stat"><span>Volume</span><b>${int(st.vol)}</b><em class="muted">kg</em></div></div>
    ${prs.length ? `<div class="card tip-card"><div class="ex-ic">${ICON.trophy}</div><div><h3>Novo recorde!</h3><p class="small muted" style="margin:4px 0 0">${prs.map(esc).join(', ')}.</p></div></div>` : ''}
    ${w ? `<div class="card"><h3 style="margin-bottom:6px">Próxima vez nesta ficha</h3>${w.exercises.map(e => { const s = suggest(e), [c, l] = STATUS[s.status];
      return `<div class="food"><span>${esc(e.name)}</span><span>${s.w != null ? kg(s.w) + ' kg ' : ''}<span class="chip ${c}">${l}</span></span></div>`; }).join('')}</div>` : ''}
    <p class="small muted center">Seu treino já aparece no feed para a galera mandar força.</p>
    <button class="btn lime block" id="ok">Fechar</button>`;
  $('#ok').onclick = () => go('hoje');
  scrollTo(0, 0);
}

/* ---------- cronômetro de descanso ---------- */
let restEnd = 0, restTimer = null, audioCtx = null;
function showRest(on) { $('#rest').style.display = on ? 'block' : 'none'; document.body.classList.toggle('resting', on); }
function startRest(sec) {
  if (!sec) return;
  restEnd = Date.now() + sec * 1000; showRest(true);
  clearInterval(restTimer); restTimer = setInterval(tickRest, 250); tickRest();
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch { /* sem áudio */ }
}
function tickRest() {
  const left = Math.ceil((restEnd - Date.now()) / 1000);
  if (left <= 0) {
    $('#restT').textContent = 'Bora!'; clearInterval(restTimer); restTimer = null;
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (audioCtx) try { [0, 0.25].forEach(t => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(audioCtx.destination); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.15); }); } catch { /* ignora */ }
    setTimeout(() => { if (!restTimer) showRest(false); }, 4000); return;
  }
  $('#restT').textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
}
function stopRest() { clearInterval(restTimer); restTimer = null; showRest(false); }
$('#restPlus').onclick = () => { restEnd += 15000; if (!restTimer) { showRest(true); restTimer = setInterval(tickRest, 250); } tickRest(); };
$('#restMinus').onclick = () => { restEnd -= 15000; tickRest(); };
$('#restSkip').onclick = stopRest;

/* ---------- ÁGUA (garrafas completas) ---------- */
const BOTTLE = 'M9 2h6v5c3.5 1.6 5 4 5 8v27a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V15c0-4 1.5-6.4 5-8z';
const bottleMl = () => state.bottle > 0 ? state.bottle : 700;
const waterTotal = (k = dayKey()) => (state.water[k] || []).reduce((t, e) => t + e.ml, 0);
const bottlesOn = k => Math.round(waterTotal(k) / bottleMl() * 2) / 2;
function isTrainingDay(k = dayKey()) { const s = state.schedule[fromKey(k).getDay()]; return trainedOn(k) || !!state.habits[k]?.cardio || (k === dayKey() && !!s && s.kind !== 'descanso'); }
const waterGoal = (k = dayKey()) => (goals()?.water || 2500) + (isTrainingDay(k) ? 500 : 0);
const goalBottles = (k = dayKey()) => Math.ceil(waterGoal(k) / bottleMl());
function addBottle() {
  const k = dayKey(); (state.water[k] ||= []).push({ t: nowHM(), ml: bottleMl() }); save();
  const c = bottlesOn(k), g = goalBottles(k);
  toast(c >= g ? `${kg(c)}ª garrafa! Meta batida 🎉` : `${kg(c)}ª garrafa ✓ Faltam ${kg(g - c)}`);
}
function waterNow(k = dayKey()) {
  const count = bottlesOn(k), gb = goalBottles(k), now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  const expected = k === dayKey() ? Math.floor(gb * Math.min(1, Math.max(0, (mins - 7 * 60) / (15 * 60)))) : gb;
  return { count, goalBottles: gb, expected, ok: count >= expected };
}
function bottlesRow(wa, size = '') {
  const n = Math.max(wa.goalBottles, Math.ceil(wa.count));
  return `<div class="bottles ${size}">${Array.from({ length: n }, (_, i) => { const f = Math.min(1, Math.max(0, wa.count - i));
    return `<svg viewBox="0 0 24 48" aria-hidden="true"><defs><clipPath id="bc${size}${i}"><path d="${BOTTLE}"/></clipPath></defs><path d="${BOTTLE}" fill="var(--s2)"/>
      <rect x="0" y="${(46 - 38 * f).toFixed(1)}" width="24" height="48" fill="${i >= wa.goalBottles ? 'var(--keep)' : 'var(--lime)'}" clip-path="url(#bc${size}${i})"/></svg>`; }).join('')}</div>`;
}
function viewWater(v) {
  const k = dayKey(), wa = waterNow(k), log = state.water[k] || [];
  setHeader('Água', `Garrafa de ${int(bottleMl())} ml · meta de ${wa.goalBottles} garrafas${isTrainingDay(k) ? ' (dia de treino)' : ''}`);
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(new Date(), i - 6), dk = dayKey(d); return { d, dk, c: bottlesOn(dk), g: goalBottles(dk) }; });
  const top = Math.max(...days.map(x => Math.max(x.c, x.g)));
  const left = Math.max(0, wa.goalBottles - wa.count);
  const msg = wa.count >= wa.goalBottles ? 'Meta de hoje batida! 🎉' : wa.ok ? `No ritmo. Faltam ${kg(left)} garrafa${left > 1 ? 's' : ''}.` : `Atrasado: pelo horário você já deveria ter terminado ${wa.expected} garrafa${wa.expected > 1 ? 's' : ''}. Faltam ${kg(left)}.`;
  v.innerHTML = `<div class="card center water-main">
      <div class="big"><b>${kg(wa.count)}</b><span>de ${wa.goalBottles} garrafas</span></div>
      ${bottlesRow(wa)}
      <p class="small ${wa.count >= wa.goalBottles || wa.ok ? 'pos' : 'neg'}" style="margin:6px 0 14px;font-weight:650">${msg}</p>
      <button class="btn lime block xl" id="full">${ICON.drop.replace('<svg', '<svg width="22" height="22"')} Garrafa completa</button>
      ${log.length ? '<button class="btn ghost sm" id="undo" style="margin-top:10px">Desfazer a última</button>' : ''}</div>
    <h2>Hoje <small>${kg(waterTotal(k) / 1000)} L</small></h2>
    <div class="card">${log.length ? log.map((e, i) => `<div class="tl"><span class="dotn">${i + 1}</span><span class="grow">${e.ml === bottleMl() ? `${i + 1}ª garrafa` : `${int(e.ml)} ml`}</span><b class="muted small">${e.t}</b></div>`).reverse().join('')
      : '<p class="small muted" style="margin:0">Terminou uma garrafa? Toque em "Garrafa completa".</p>'}</div>
    <h2>Últimos 7 dias</h2>
    <div class="card"><div class="wbars">${days.map(x => `<div class="wcol" title="${fmtDate(x.dk)}: ${kg(x.c)} de ${x.g} garrafas"><span class="v">${x.c ? kg(x.c) : ''}</span>
      <div class="fill ${x.c >= x.g ? 'ok' : ''}" style="height:${Math.max(3, x.c / top * 82)}%"></div><div class="mark" style="bottom:${x.g / top * 82}%"></div></div>`).join('')}</div>
      <div class="wlab">${days.map(x => `<span class="${x.dk === k ? 't' : ''}">${DOW[x.d.getDay()]}</span>`).join('')}</div>
      <p class="xs muted" style="margin:10px 0 0">Garrafas por dia. Verde: meta batida. Tracejado: a meta (maior em dia de treino).</p></div>
    <div class="card"><div class="row" style="gap:8px"><span class="small grow">Minha garrafa tem</span>
      <input id="bml" inputmode="numeric" value="${int(bottleMl())}" style="width:90px;flex:none;text-align:center" aria-label="Tamanho da garrafa em ml"><span class="small">ml</span><button class="btn sm" id="bsave">Salvar</button></div>
      <p class="xs muted" style="margin:10px 0 0">Urina amarelo-clara é o melhor sinal de que você está bem hidratado(a).</p></div>`;
  $('#full').onclick = () => { addBottle(); render(); };
  $('#undo', v)?.addEventListener('click', () => { log.pop(); save(); render(); });
  $('#bsave').onclick = () => { const ml = Math.round(num($('#bml').value)); if (!(ml >= 200 && ml <= 3000)) return toast('Digite entre 200 e 3000 ml'); state.bottle = ml; save(); toast(`Garrafa de ${int(ml)} ml salva`); render(); };
}

/* ---------- PERFIL (estilo Strava) ---------- */
function viewProfile(v) {
  if (editProfile) return viewEditProfile(v);
  const p = viewingId ? personById(viewingId) : me();
  if (!p) { viewingId = null; return render(); }
  const pr = p.profile || {}, mine = p.id === doc.id;
  setHeader(mine ? 'Perfil' : (pr.name || 'Perfil'), mine ? 'Você e a galera' : '');
  const sess = p.sessions, hours = sess.reduce((t, s) => t + sessionStats(s).dur, 0) / 3600;
  const monthKey = dayKey().slice(0, 7), ciMonth = Object.keys(p.checkins || {}).filter(k => k.startsWith(monthKey) && trainedOn(k, p)).length;
  const head = `<div class="phead"><div class="cover"></div><div class="pav">${avatar(p, 92)}</div>
      <h3>${esc(pr.name || '')}</h3>
      <div class="small muted">${[pr.city && `${ICON.pin.replace('<svg', '<svg width="13" height="13"')} ${esc(pr.city)}`, pr.gym && esc(pr.gym)].filter(Boolean).join(' · ')}</div>
      ${pr.bio ? `<p class="small" style="margin:8px 0 0">${esc(pr.bio)}</p>` : ''}${pr.goal ? `<p class="small" style="margin:6px 0 0"><span class="chip up">Meta</span> ${esc(pr.goal)}</p>` : ''}
      ${mine ? `<div class="g2" style="margin-top:14px"><button class="btn sm" id="editP">Editar perfil</button><button class="btn sm ghost" id="switchP">Trocar de perfil</button></div>` : ''}</div>
    <div class="stats four"><div class="stat"><span>Treinos</span><b>${sess.length}</b></div><div class="stat"><span>Horas</span><b>${kg(Math.round(hours * 10) / 10)}</b></div>
      <div class="stat"><span>Semanas 🔥</span><b>${weekStreak(p)}</b></div><div class="stat"><span>No mês</span><b>${ciMonth}</b></div></div>
    <div class="card weekcard"><b class="small">Esta semana</b>${weekStrip(p)}</div>`;
  if (!mine) {
    const items = feedItems(p.id);
    v.innerHTML = `<button class="btn sm ghost" id="back" style="margin-bottom:12px">${ICON.back} Voltar</button>${head}
      <h2>Atividades</h2>${items.length ? items.map(feedCard).join('') : '<div class="empty">Nenhum treino registrado ainda.</div>'}`;
    $('#back').onclick = () => go('perfil'); bindFeed(v); return;
  }
  const tabs = { feed: 'Feed', evolucao: 'Evolução', conquistas: 'Conquistas' };
  v.innerHTML = head + (others.length ? `<div class="card"><b class="small">Treinando com você</b><div class="row wrap" style="gap:14px;margin-top:10px">${others.map(o => `<button class="linkish crew" data-person="${o.id}">${avatar(o, 52)}<span class="xs">${esc((o.profile.name || '').split(' ')[0])}</span></button>`).join('')}</div></div>`
    : `<div class="card small muted">Quando sua prima (ou outra pessoa) criar o perfil dela neste app, ela aparece aqui e vocês veem os treinos um do outro.</div>`) +
    `<div class="pills">${Object.entries(tabs).map(([k, l]) => `<button data-pt="${k}" class="${perfilTab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="pt"></div>`;
  $('#editP').onclick = openEditProfile; $('#switchP').onclick = logoutProfile;
  v.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { perfilTab = b.dataset.pt; render(); });
  const el = $('#pt');
  if (perfilTab === 'feed') { const items = feedItems(); el.innerHTML = items.length ? items.map(feedCard).join('') : '<div class="empty">Os treinos de todo mundo aparecem aqui.</div>'; }
  if (perfilTab === 'evolucao') viewEvolution(el);
  if (perfilTab === 'conquistas') evoBadges(el);
  bindFeed(v);
}
function readPhoto(file, size = 320, q = 0.82, square = true) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'), ctx = c.getContext('2d');
      if (square) { const m = Math.min(img.width, img.height); c.width = c.height = size; ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size); }
      else { const k = Math.min(1, size / img.width); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); ctx.drawImage(img, 0, 0, c.width, c.height); }
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = rej; img.src = url;
  });
}
function viewEditProfile(v) {
  const p = doc.profile, g = goals();
  setHeader('Editar perfil', '');
  v.innerHTML = `<button class="btn sm ghost" id="back" style="margin-bottom:12px">${ICON.back} Voltar</button>
    <div class="card center"><div class="pav static">${avatar(me(), 104)}</div>
      <div class="row" style="justify-content:center;gap:8px;margin-top:12px"><label class="btn sm">${ICON.camera.replace('<svg', '<svg width="16" height="16"')} Trocar foto<input type="file" id="photo" accept="image/*" hidden></label>
      ${p.photo ? '<button class="btn sm ghost" id="rmPhoto">Remover</button>' : ''}</div></div>
    <div class="card">
      <label class="f">Nome</label><input id="pn" value="${esc(p.name || '')}">
      <label class="f" style="margin-top:10px">Bio</label><textarea id="pbio" rows="2" maxlength="160" placeholder="Ex.: Focado em perder barriga em 2027 💪">${esc(p.bio || '')}</textarea>
      <div class="g2" style="margin-top:10px"><div><label class="f">Cidade</label><input id="pcity" value="${esc(p.city || '')}" placeholder="Ex.: Guanambi, BA"></div>
        <div><label class="f">Academia</label><input id="pgym" value="${esc(p.gym || '')}"></div></div>
      <label class="f" style="margin-top:10px">Meta principal</label><input id="pgoal" value="${esc(p.goal || '')}" placeholder="Ex.: Perder 8 cm de cintura até junho"></div>
    <div class="card"><h3 style="margin-bottom:4px">Dados para as metas</h3><p class="xs muted" style="margin:0 0 10px">Só você vê. Usados para calcular calorias, proteína, água e as porções das marmitas.</p>
      <div class="g2"><div><label class="f">Sexo</label><select id="ps"><option value="">—</option><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Masculino</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Feminino</option></select></div>
        <div><label class="f">Idade</label><input id="pa" inputmode="numeric" value="${p.age || ''}"></div>
        <div><label class="f">Altura (cm)</label><input id="ph" inputmode="numeric" value="${p.height || ''}"></div>
        <div><label class="f">Peso atual (kg)</label><input id="pw" inputmode="decimal" value="${currentWeight() ? kg(currentWeight()) : ''}"></div></div>
      <label class="f" style="margin-top:10px">Cintura no umbigo (cm) · opcional</label><input id="pc" inputmode="decimal">
      ${g ? `<div class="stats" style="margin:14px 0 0"><div class="stat"><span>Calorias</span><b>${int(g.kcal)}</b><em class="muted">kcal/dia</em></div><div class="stat"><span>Proteína</span><b>${g.prot}</b><em class="muted">g/dia</em></div><div class="stat"><span>Água</span><b>${kg(g.water / 1000)}</b><em class="muted">L + treino</em></div></div>` : ''}</div>
    <button class="btn lime block" id="psave">Salvar perfil</button>
    <h2>Conta</h2>
    <div class="card"><div class="g2"><button class="btn" id="exp">Exportar backup</button><button class="btn" id="switchP2">Trocar de perfil</button></div>
      ${/vercel\.app$/.test(location.hostname) ? '<a class="btn ghost block" href="/__logout" style="text-decoration:none;margin-top:10px">Sair do app (pedir senha)</a>' : ''}
      <p class="xs muted" style="margin:10px 0 0">Seu PIN protege seu perfil. As outras pessoas veem seu nome, foto, bio, treinos e check-ins, mas não veem peso, medidas, água nem alimentação.</p></div>`;
  $('#back').onclick = () => { editProfile = false; render(); };
  $('#photo').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { p.photo = await readPhoto(f); save(); render(); toast('Foto atualizada'); } catch { toast('Não consegui ler a imagem'); } };
  $('#rmPhoto', v)?.addEventListener('click', () => { p.photo = null; save(); render(); });
  $('#psave').onclick = () => {
    const age = num($('#pa').value), height = num($('#ph').value), weight = num($('#pw').value), waist = num($('#pc').value);
    if ($('#pa').value && !(age >= 12 && age <= 100)) return toast('Confira a idade');
    if ($('#ph').value && !(height >= 120 && height <= 230)) return toast('Confira a altura');
    if ($('#pw').value && !(weight >= 30 && weight <= 300)) return toast('Confira o peso');
    Object.assign(p, { name: $('#pn').value.trim() || p.name, bio: $('#pbio').value.trim(), city: $('#pcity').value.trim(), gym: $('#pgym').value.trim(), goal: $('#pgoal').value.trim(),
      sex: $('#ps').value, age: age > 0 ? Math.round(age) : null, height: height > 0 ? Math.round(height) : null });
    if (weight > 0 || waist > 0) { const k = dayKey(); let e = state.body.find(b => b.date === k); if (!e) { e = { date: k }; state.body.push(e); } if (weight > 0) { e.weight = Math.round(weight * 10) / 10; p.weight = e.weight; } if (waist > 0) e.waist = Math.round(waist * 10) / 10; }
    save(); toast('Perfil salvo'); editProfile = false; render();
  };
  $('#switchP2').onclick = logoutProfile;
  $('#exp').onclick = () => { const blob = new Blob([JSON.stringify({ profile: p, data: state }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `treino-${norm(p.name).replace(/ /g, '-')}-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
}

/* ---------- evolução (corpo, força, histórico) e conquistas ---------- */
function viewEvolution(el) {
  const tabs = { corpo: 'Corpo', forca: 'Força', historico: 'Histórico' };
  el.innerHTML = `<div class="pills" style="background:var(--s2)">${Object.entries(tabs).map(([k, l]) => `<button data-evo="${k}" class="${evoTab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="evo"></div>`;
  el.querySelectorAll('[data-evo]').forEach(b => b.onclick = () => { evoTab = b.dataset.evo; render(); });
  ({ corpo: evoBody, forca: evoStrength, historico: evoHistory })[evoTab]($('#evo'));
}
function evoBody(el) {
  const list = [...state.body].sort((a, b) => a.date.localeCompare(b.date));
  const series = key => list.filter(b => b[key] > 0).map(b => ({ date: b.date, y: b[key] }));
  const delta = s => s.length > 1 ? s[s.length - 1].y - s[0].y : null;
  const wS = series('weight'), cS = series('waist'), dW = delta(wS), dC = delta(cS);
  const dl = (d, u) => d == null ? '<em class="muted">—</em>' : `<em class="${d <= 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : ''}${kg(Math.round(d * 10) / 10)} ${u}</em>`;
  const waistNow = cS[cS.length - 1]?.y, lim = doc.profile.sex === 'f' ? [80, 88] : [94, 102];
  const risk = waistNow ? (waistNow < lim[0] ? ['pos', 'faixa saudável'] : waistNow < lim[1] ? ['neg', 'risco aumentado'] : ['neg', 'risco alto']) : null;
  el.innerHTML = `<div class="stats"><div class="stat"><span>Peso</span><b>${wS.length ? kg(wS[wS.length - 1].y) : '–'}</b>${dl(dW, 'kg')}</div>
      <div class="stat"><span>Cintura</span><b>${waistNow ? kg(waistNow) : '–'}</b>${dl(dC, 'cm')}</div><div class="stat"><span>Treinos</span><b>${state.sessions.length}</b><em class="muted">no total</em></div></div>
    ${risk ? `<div class="card small tip-card"><div class="ex-ic">${ICON.ruler}</div><div>Cintura de <b>${kg(waistNow)} cm</b>: <b class="${risk[0]}">${risk[1]}</b>. <span class="muted">Referência: abaixo de ${lim[0]} cm.</span></div></div>` : ''}
    <div class="card"><h3 style="margin-bottom:10px">Registrar medidas</h3><div class="g2"><div><label class="f">Peso (kg)</label><input id="bw" inputmode="decimal"></div><div><label class="f">Cintura (cm)</label><input id="bc" inputmode="decimal"></div></div>
      <button class="btn lime block" id="bsave2" style="margin-top:10px">Salvar medidas de hoje</button><p class="xs muted" style="margin:8px 0 0">Meça 1× por semana, no mesmo dia, de manhã e em jejum.</p></div>
    <div class="card"><div class="row between"><h3>Fotos de progresso</h3><label class="btn sm lime">${ICON.camera.replace('<svg', '<svg width="16" height="16"')} Adicionar<input type="file" id="ph" accept="image/*" hidden></label></div>
      <p class="xs muted" style="margin:6px 0 10px">Só você vê. Tire sempre no mesmo lugar, com a mesma luz, 1× por mês.</p>
      ${state.photos.length >= 2 ? `<div class="g2 cmp">${[state.photos[0], state.photos[state.photos.length - 1]].map(f => `<figure><img src="${f.img}" alt="Foto de ${fmtDate(f.date)}"><figcaption>${fmtDate(f.date, { day: '2-digit', month: 'short', year: 'numeric' })}</figcaption></figure>`).join('')}</div>` : ''}
      ${state.photos.length ? `<div class="photos">${[...state.photos].reverse().map(f => `<figure><img src="${f.img}" alt="Foto de ${fmtDate(f.date)}"><figcaption>${fmtDate(f.date)} <button class="linkish" data-delph="${f.id}" aria-label="Apagar foto">×</button></figcaption></figure>`).join('')}</div>`
        : '<p class="small muted" style="margin:0">Nenhuma foto ainda. A primeira foto vira o seu "antes".</p>'}</div>
    <div class="card"><div class="pills" style="background:var(--s2)"><button data-bm="weight" class="${bodyMetric === 'weight' ? 'on' : ''}">Peso</button><button data-bm="waist" class="${bodyMetric === 'waist' ? 'on' : ''}">Cintura</button></div><div class="chart" id="chart"></div></div>`;
  el.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { bodyMetric = b.dataset.bm; render(); });
  $('#bsave2').onclick = () => {
    const w = num($('#bw').value), c = num($('#bc').value);
    if (!(w > 0) && !(c > 0)) return toast('Preencha peso ou cintura');
    const k = dayKey(); let e = state.body.find(b => b.date === k); if (!e) { e = { date: k }; state.body.push(e); }
    if (w > 0) { e.weight = Math.round(w * 10) / 10; doc.profile.weight = e.weight; } if (c > 0) e.waist = Math.round(c * 10) / 10;
    save(); toast('Medidas salvas'); render();
  };
  $('#ph').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (state.photos.length >= 24) return toast('Limite de 24 fotos. Apague uma antiga para adicionar.');
    try { const img = await readPhoto(f, 540, 0.72, false); state.photos.push({ id: uid(), date: dayKey(), img }); state.photos.sort((a, b) => a.date.localeCompare(b.date)); save(); render(); toast('Foto salva'); }
    catch { toast('Não consegui ler a imagem'); }
  };
  el.querySelectorAll('[data-delph]').forEach(b => b.onclick = () => { if (confirm('Apagar esta foto?')) { state.photos = state.photos.filter(x => x.id !== b.dataset.delph); save(); render(); } });
  drawChart($('#chart'), bodyMetric === 'weight' ? wS : cS, bodyMetric === 'weight' ? 'kg' : 'cm', p => fmtDate(p.date, { day: '2-digit', month: 'short', year: 'numeric' }), 'Registre medidas em dias diferentes para ver o gráfico.');
}
const METRICS = { e1rm: { label: 'Força (1RM)', of: sets => Math.max(...sets.map(s => e1rm(s.w, s.r))) }, top: { label: 'Carga máx.', of: sets => topWeight(sets) }, vol: { label: 'Volume', of: sets => sets.reduce((t, s) => t + s.w * s.r, 0) } };
function evoStrength(el) {
  const names = new Map(); for (const s of state.sessions) for (const it of s.items) names.set(it.key, it.name);
  if (!names.size) { el.innerHTML = `<div class="empty">Conclua um treino para ver sua força evoluindo aqui.</div>`; return; }
  if (!names.has(progressKey)) progressKey = names.keys().next().value;
  const hist = historyOf(progressKey).reverse(), m = METRICS[progressMetric];
  const pts = hist.map(h => ({ date: h.date, y: m.of(h.sets), sets: h.sets }));
  el.innerHTML = `<select id="exSel" aria-label="Exercício">${[...names].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<option value="${esc(k)}" ${k === progressKey ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <div class="card" style="margin-top:12px"><div class="pills" style="background:var(--s2)">${Object.entries(METRICS).map(([k, x]) => `<button data-m="${k}" class="${k === progressMetric ? 'on' : ''}">${x.label}</button>`).join('')}</div><div class="chart" id="chart"></div></div>
    <div class="card" style="padding:6px 14px"><table><thead><tr><th>Data</th><th>Séries</th><th style="text-align:right">${m.label}</th></tr></thead>
      <tbody>${[...pts].reverse().map(p => `<tr><td>${fmtDate(p.date)}</td><td>${p.sets.map(s => `${kg(s.w)}×${s.r}`).join(', ')}</td><td style="text-align:right">${kg(Math.round(p.y * 10) / 10)}</td></tr>`).join('')}</tbody></table></div>`;
  $('#exSel').onchange = e => { progressKey = e.target.value; render(); };
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { progressMetric = b.dataset.m; render(); });
  drawChart($('#chart'), pts, 'kg', p => fmtDate(p.date, { day: '2-digit', month: 'short' }), 'Faça este exercício em mais um treino para ver o gráfico.');
}
function evoHistory(el) {
  const list = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) { el.innerHTML = `<div class="empty">Seus treinos concluídos aparecem aqui.</div>`; return; }
  el.innerHTML = list.map(s => { const st = sessionStats(s);
    return `<details class="card"><summary class="row"><span class="ex-ic">${ICON.dumbbell}</span><div class="grow"><b>${esc(s.name)}</b><div class="xs muted">${fmtDate(s.date, { weekday: 'short', day: '2-digit', month: 'short' })} · ${st.dur ? fmtDur(st.dur) + ' · ' : ''}${st.sets} séries · ${int(st.vol)} kg</div></div><span class="muted">▾</span></summary>
      <table style="margin-top:10px"><tbody>${s.items.map(it => `<tr><td>${esc(it.name)}</td><td>${it.sets.map(z => `${kg(z.w)}×${z.r}`).join(', ')}</td></tr>`).join('')}</tbody></table>
      <button class="btn sm danger ghost" style="margin-top:10px" data-del="${s.id}">Apagar treino</button></details>`; }).join('');
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Apagar este treino?')) { state.sessions = state.sessions.filter(s => s.id !== b.dataset.del); save(); render(); } });
}
function evoBadges(el) {
  const n = state.sessions.length, weeks = {};
  for (const k of Object.keys(state.checkins)) if (trainedOn(k)) { const m = dayKey(mondayOf(fromKey(k))); weeks[m] = (weeks[m] || 0) + 1; }
  const body = [...state.body].sort((a, b) => a.date.localeCompare(b.date));
  const drop = key => { const s = body.filter(b => b[key] > 0); return s.length > 1 ? s[0][key] - Math.min(...s.slice(1).map(b => b[key])) : 0; };
  const waterDays = Object.keys(state.water).filter(k => bottlesOn(k) >= goalBottles(k)).length;
  const kudosGot = others.reduce((t, o) => t + (o.social?.kudos || []).filter(k => k.o === doc.id).length, 0);
  const streak = weekStreak();
  const list = [
    ['Primeiro treino', 'Começou!', n >= 1, ICON.bolt], ['10 treinos', `${Math.min(n, 10)}/10`, n >= 10, ICON.dumbbell], ['25 treinos', `${Math.min(n, 25)}/25`, n >= 25, ICON.dumbbell],
    ['50 treinos', `${Math.min(n, 50)}/50`, n >= 50, ICON.trophy], ['Semana completa', `${weekGoal()} treinos na semana`, Object.values(weeks).some(c => c >= weekGoal()), ICON.calendar],
    ['4 semanas seguidas', `${Math.min(streak, 4)}/4`, streak >= 4, ICON.flame], ['Recorde pessoal', 'Bateu sua marca', Object.keys(prsOf(me())).length > 0, ICON.star],
    ['−2 cm de cintura', 'Barriga diminuindo', drop('waist') >= 2, ICON.ruler], ['−5 cm de cintura', 'Que evolução', drop('waist') >= 5, ICON.ruler], ['−3 kg', 'Na balança', drop('weight') >= 3, ICON.trophy],
    ['Hidratado', 'Meta de água', waterDays >= 1, ICON.drop], ['7 dias de água', `${Math.min(waterDays, 7)}/7`, waterDays >= 7, ICON.drop],
    ['Semana sem fast food', `${Math.min(daysWithoutFF(), 7)}/7 dias`, daysWithoutFF() >= 7, ICON.star], ['Recebeu força', 'Da galera', kudosGot > 0, ICON.fist]
  ];
  el.innerHTML = `<p class="small muted" style="margin:0 0 12px 2px">${list.filter(x => x[2]).length} de ${list.length} conquistas</p>
    <div class="badges">${list.map(([t, s, on, ic]) => `<div class="badge ${on ? 'on' : ''}"><div class="hex">${ic}</div><b>${t}</b><span>${s}</span></div>`).join('')}</div>`;
}

/* ---------- gráfico de linha (uma série) ---------- */
function niceStep(range, count) { const raw = range / count, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function drawChart(el, pts, unit, tipText, emptyMsg) {
  if (pts.length < 2) { el.innerHTML = `<p class="small muted" style="margin:6px 2px">${emptyMsg}</p>`; return; }
  const W = Math.max(300, Math.round(el.clientWidth || 640)), H = 220, L = 40, R = 10, T = 14, B = 28;
  let lo = Math.min(...pts.map(p => p.y)), hi = Math.max(...pts.map(p => p.y)); if (hi === lo) { hi += 2; lo -= 2; }
  const step = niceStep(hi - lo, 4); lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step;
  const t = p => new Date(typeof p.date === 'string' && p.date.length === 10 ? fromKey(p.date) : p.date).getTime();
  const t0 = t(pts[0]), t1 = t(pts[pts.length - 1]);
  const x = p => L + (t1 === t0 ? (W - L - R) / 2 : (t(p) - t0) / (t1 - t0) * (W - L - R)), y = v2 => T + (1 - (v2 - lo) / (hi - lo)) * (H - T - B);
  let grid = ''; for (let v2 = lo; v2 <= hi + 1e-9; v2 += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v2)}" y2="${y(v2)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v2) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${kg(v2)}</text>`;
  const nx = Math.min(4, pts.length), xl = []; for (let i = 0; i < nx; i++) xl.push(pts[Math.round(i * (pts.length - 1) / (nx - 1))]);
  const xlab = xl.map((p, i) => `<text x="${x(p)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === xl.length - 1 ? 'end' : 'middle'}" font-size="12" fill="var(--muted)">${fmtDate(p.date)}</text>`).join('');
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
  const area = `${path}L${x(pts[pts.length - 1]).toFixed(1)},${H - B}L${x(pts[0]).toFixed(1)},${H - B}Z`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução"><defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--lime)" stop-opacity=".22"/><stop offset="1" stop-color="var(--lime)" stop-opacity="0"/></linearGradient></defs>
    ${grid}${xlab}<path d="${area}" fill="url(#ga)"/><path d="${path}" fill="none" stroke="var(--lime)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.length <= 40 ? pts.map(p => `<circle cx="${x(p)}" cy="${y(p.y)}" r="4" fill="var(--lime)" stroke="var(--s1)" stroke-width="2"/>`).join('') : ''}
    <line id="cross" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="3 3" style="display:none"/><circle id="hot" r="6" fill="var(--lime)" stroke="var(--s1)" stroke-width="2" style="display:none"/>
    <rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent"/></svg><div class="tip"></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = el.querySelector('#cross'), hot = el.querySelector('#hot');
  const show = ev => {
    const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * W;
    let best = pts[0]; for (const p of pts) if (Math.abs(x(p) - sx) < Math.abs(x(best) - sx)) best = p;
    const px = x(best), py = y(best.y);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.style.display = ''; hot.setAttribute('cx', px); hot.setAttribute('cy', py); hot.style.display = '';
    tip.innerHTML = `<b>${kg(Math.round(best.y * 10) / 10)} ${unit}</b><br><span class="muted xs">${tipText(best)}</span>`;
    tip.style.display = 'block'; tip.style.left = Math.min(Math.max(px / W * r.width, 100), r.width - 100) + 'px'; tip.style.top = (py / H * r.height - 10) + 'px';
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => { tip.style.display = 'none'; cross.style.display = 'none'; hot.style.display = 'none'; });
}

/* ---------- início ---------- */
$('#exlib').innerHTML = EX_LIST.map(x => `<option value="${esc(x[0])}">`).join('');
if (state?.active) tab = 'ativo';
render();
if (doc) { if (doc.dirty) scheduleSync(); pullAll(); }
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
