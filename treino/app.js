'use strict';
/* Progressão · Treino
   Personal no bolso: plano semanal, metas do dia, progressão automática de carga
   (dupla progressão) e acompanhamento de peso e cintura.
   Os dados ficam apenas neste aparelho (localStorage). */

const STORE = 'progressao.v1';

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const kg = n => Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '–';
const int = n => Math.round(n).toLocaleString('pt-BR');
const roundTo = (x, step) => { const s = step > 0 ? step : 1; return Math.round(Math.round(x / s) * s * 100) / 100; };
const e1rm = (w, r) => r <= 1 ? w : w * (1 + r / 30); // fórmula de Epley
const pad = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDate = (d, opts = { day: '2-digit', month: '2-digit' }) => (typeof d === 'string' && d.length === 10 ? fromKey(d) : new Date(d)).toLocaleDateString('pt-BR', opts);
const fmtDur = sec => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h${pad(m % 60)}` : `${m} min`; };
const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DOW1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

const ICON = {
  dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c4 0 7-2.7 7-7 0-4-3-6.5-4-10-2 1.5-3 3.5-3 5.5C10.5 9 9.5 8 9 6.5 6.8 8.7 5 11.6 5 15c0 4.3 3 7 7 7z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M9 17h6"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  ruler: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 12c0-3 3.6-5 8-5s8 2 8 5-3.6 5-8 5-8-2-8-5zM8 12v2M12 12v3M16 12v2"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/></svg>',
  steps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM6 16h4v2a2 2 0 0 1-4 0zM16 7c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM14 20h4"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'
};

/* ---------- planos ---------- */
const ex = (name, sets, repMin, repMax, inc, rest) => ({ id: uid(), name, sets, repMin, repMax, inc, rest });
const wk = (name, focus, finisher, finMin, exercises) => ({ id: uid(), name, focus, finisher, finMin, exercises });

function autoSchedule(workouts) {
  const slots = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] }[Math.min(6, workouts.length)] || [];
  const s = Array.from({ length: 7 }, () => ({ kind: 'descanso' }));
  slots.forEach((d, i) => { s[d] = { kind: 'treino', id: workouts[i].id }; });
  for (const d of [3, 6]) if (s[d].kind === 'descanso') s[d] = { kind: 'cardio', title: 'Cardio', text: '30–40 min de caminhada inclinada, bike ou elíptico em ritmo moderado.' };
  return s;
}

const TEMPLATES = {
  seca: {
    label: 'Seca barriga · 4×/semana (recomendado)',
    build() {
      const IA = wk('Inferior A', 'Quadríceps e core', 'Esteira inclinada · caminhada rápida', 12, [
        ex('Agachamento livre', 4, 6, 10, 5, 120), ex('Leg press 45°', 3, 10, 15, 10, 90),
        ex('Agachamento búlgaro', 3, 8, 12, 2, 75), ex('Cadeira extensora', 3, 12, 15, 5, 60),
        ex('Panturrilha em pé', 4, 12, 20, 5, 45), ex('Abdominal na polia', 3, 12, 15, 2.5, 45)]);
      const SA = wk('Superior A', 'Peito, ombro e braços', 'Bike ou elíptico · ritmo moderado', 10, [
        ex('Supino reto com halteres', 4, 8, 12, 2, 90), ex('Supino inclinado com halteres', 3, 10, 12, 2, 75),
        ex('Desenvolvimento com halteres', 3, 8, 12, 2, 75), ex('Elevação lateral', 3, 12, 15, 1, 45),
        ex('Rosca direta com barra', 3, 8, 12, 2, 60), ex('Tríceps corda', 3, 10, 15, 2.5, 60),
        ex('Rosca martelo', 2, 10, 12, 2, 45)]);
      const IB = wk('Inferior B', 'Posterior, glúteo e core', 'Esteira inclinada · caminhada rápida', 12, [
        ex('Levantamento terra romeno', 4, 8, 12, 5, 120), ex('Elevação pélvica', 3, 10, 12, 5, 90),
        ex('Mesa flexora', 3, 10, 15, 5, 60), ex('Cadeira abdutora', 3, 12, 20, 5, 45),
        ex('Panturrilha sentado', 3, 12, 20, 5, 45), ex('Pallof press na polia', 3, 10, 12, 2.5, 45)]);
      const SB = wk('Superior B', 'Costas e braços', 'Intervalado na bike · 8× (30 s forte + 60 s leve)', 12, [
        ex('Puxada frontal', 4, 8, 12, 5, 90), ex('Remada baixa', 3, 10, 12, 5, 75),
        ex('Remada unilateral com halter', 3, 10, 12, 2, 60), ex('Face pull', 3, 12, 15, 2.5, 45),
        ex('Rosca Scott', 3, 8, 12, 2, 60), ex('Tríceps testa', 3, 8, 12, 2, 60),
        ex('Rosca alternada', 2, 10, 12, 2, 45)]);
      const workouts = [IA, SA, IB, SB];
      const schedule = [
        { kind: 'descanso' },
        { kind: 'treino', id: IA.id }, { kind: 'treino', id: SA.id },
        { kind: 'cardio', title: 'Cardio contínuo', text: '30–40 min de caminhada inclinada, bike ou elíptico num ritmo em que dá para conversar.' },
        { kind: 'treino', id: IB.id }, { kind: 'treino', id: SB.id },
        { kind: 'cardio', title: 'Cardio livre', text: '30–45 min de algo que você goste: caminhada, bike, futebol, natação. Opcional, mas acelera o resultado.' }
      ];
      return { name: 'Seca barriga', workouts, schedule };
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
  },
  fullbody: {
    label: 'Full body A/B · iniciante, 3×/semana',
    build() {
      const workouts = [
        wk('Full body A', 'Corpo inteiro', 'Esteira · 10 min', 10, [ex('Agachamento livre', 3, 5, 8, 2.5, 150), ex('Supino reto com barra', 3, 5, 8, 2.5, 120), ex('Remada curvada com barra', 3, 6, 10, 2.5, 120), ex('Desenvolvimento militar', 2, 8, 12, 2.5, 90)]),
        wk('Full body B', 'Corpo inteiro', 'Bike · 10 min', 10, [ex('Levantamento terra', 3, 3, 6, 5, 180), ex('Supino inclinado com halteres', 3, 8, 12, 2, 90), ex('Puxada frontal', 3, 8, 12, 5, 90), ex('Leg press 45°', 3, 10, 15, 10, 120)])
      ];
      const schedule = Array.from({ length: 7 }, () => ({ kind: 'descanso' }));
      schedule[1] = { kind: 'treino', id: workouts[0].id }; schedule[3] = { kind: 'treino', id: workouts[1].id }; schedule[5] = { kind: 'treino', id: workouts[0].id };
      schedule[6] = { kind: 'cardio', title: 'Cardio', text: '30–40 min de caminhada ou bike.' };
      return { name: 'Full body', workouts, schedule };
    }
  }
};
const LIBRARY = [
  'Agachamento livre', 'Agachamento no smith', 'Agachamento búlgaro', 'Hack machine', 'Leg press 45°', 'Cadeira extensora',
  'Mesa flexora', 'Cadeira flexora', 'Levantamento terra', 'Levantamento terra romeno', 'Stiff', 'Elevação pélvica',
  'Cadeira abdutora', 'Cadeira adutora', 'Panturrilha em pé', 'Panturrilha sentado', 'Supino reto com barra',
  'Supino reto com halteres', 'Supino inclinado com barra', 'Supino inclinado com halteres', 'Supino declinado',
  'Crucifixo', 'Crossover', 'Peck deck', 'Mergulho nas paralelas', 'Puxada frontal', 'Barra fixa',
  'Remada curvada com barra', 'Remada unilateral com halter', 'Remada baixa', 'Remada cavalinho', 'Pulldown',
  'Desenvolvimento militar', 'Desenvolvimento com halteres', 'Elevação lateral', 'Elevação frontal', 'Crucifixo invertido',
  'Face pull', 'Encolhimento', 'Rosca direta com barra', 'Rosca alternada', 'Rosca martelo', 'Rosca Scott', 'Rosca concentrada',
  'Tríceps na polia', 'Tríceps corda', 'Tríceps testa', 'Tríceps francês', 'Abdominal na polia', 'Pallof press na polia'
];

const TIPS = [
  'Não dá para perder gordura só da barriga. Ela diminui junto com o resto do corpo quando você mantém o déficit calórico com constância.',
  'Coloque proteína em todas as refeições. Ela ajuda a manter o músculo no déficit e segura a fome.',
  'Passos contam muito: 8 a 10 mil por dia gastam mais, no fim da semana, do que um cardio puxado feito de vez em quando.',
  'Durma de 7 a 9 horas. Dormir mal aumenta a fome e atrapalha a recuperação do treino.',
  'Meça a cintura uma vez por semana, no mesmo dia, em jejum, com a fita na altura do umbigo.',
  'O peso oscila dia a dia com água e sal. Olhe a tendência das semanas, não o número de hoje.',
  'Abdominal fortalece o core, mas não queima a gordura da barriga. Quem faz isso é o conjunto: alimentação, treino e passos.',
  'Refrigerante, suco e álcool somam muitas calorias sem saciar. Cortá-los é um dos jeitos mais fáceis de criar déficit.',
  'Braço forte + menos gordura = definição aparecendo. Mantenha a carga subindo mesmo no déficit.',
  'Pernas são os maiores músculos do corpo: treiná-las pesado gasta mais energia e equilibra o físico.',
  'Se a carga travar por 3 treinos, o app sugere reduzir um pouco. Isso não é regredir: é recuperar para voltar a subir.',
  'Prepare as refeições da semana com antecedência. Quem planeja come melhor nos dias corridos.',
  'Da nutri: monte o prato com metade de salada e legumes, um quarto de proteína e um quarto de arroz, cuscuz ou aipim.',
  'Da nutri: sentiu vontade de fast food? Beba um copo de água, espere 15 minutos e veja a aba Dieta › Trocas.',
  'Da nutri: deixe frutas lavadas e à vista. O que está fácil de pegar é o que a gente come.',
  'Da nutri: sede às vezes parece fome. Antes de beliscar, registre um copo de água.'
];

/* ---------- estado ---------- */
let state = load();
function blank() {
  const p = TEMPLATES.seca.build();
  return { version: 2, planName: p.name, workouts: p.workouts, schedule: p.schedule, sessions: [], active: null, profile: null, body: [], habits: {}, water: {}, meals: {}, fastfood: [], roadmap: {}, bottle: 700 };
}
function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* dados corrompidos */ }
  if (!s || !Array.isArray(s.sessions)) return blank();
  if (s.version !== 2) { // migração da versão 1: mantém o histórico e aplica o plano novo
    const b = blank();
    return { ...b, sessions: s.sessions, active: null };
  }
  const st = { ...blank(), ...s };
  // água antiga (só o total do dia) vira um registro
  for (const [k, h] of Object.entries(st.habits || {})) if (h.water > 0 && !st.water[k]) { st.water[k] = [{ t: '12:00', ml: h.water }]; h.water = 0; }
  return st;
}
function save() { localStorage.setItem(STORE, JSON.stringify(state)); }
const H = (k = dayKey()) => (state.habits[k] ||= { water: 0, steps: 0, kcal: 0, prot: 0, cardio: false });
const workoutById = id => state.workouts.find(w => w.id === id);

/* ---------- metas ---------- */
function currentWeight() {
  const b = [...state.body].filter(x => x.weight).sort((a, b) => b.date.localeCompare(a.date))[0];
  return b?.weight ?? state.profile?.weight;
}
function goals() {
  const p = state.profile;
  if (!p) return null;
  const w = currentWeight() || p.weight, h = p.height, a = p.age, male = p.sex === 'm';
  const bmr = 10 * w + 6.25 * h - 5 * a + (male ? 5 : -161); // Mifflin-St Jeor
  const tdee = bmr * 1.55; // musculação 4×/semana + cardio
  const kcal = Math.max(male ? 1500 : 1200, Math.round(tdee * 0.8 / 50) * 50); // déficit de ~20%
  const bmi = w / Math.pow(h / 100, 2);
  return {
    kcal, tdee: Math.round(tdee / 50) * 50,
    prot: Math.round(w * (bmi >= 30 ? 1.6 : 2)),
    water: Math.max(2000, Math.round(w * 35 / 250) * 250),
    steps: 9000, bmi
  };
}

/* ---------- motor de progressão ---------- */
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
      text: `Primeira vez: escolha uma carga que permita ${repMin} a ${repMax} repetições com boa técnica, parando 1 ou 2 antes da falha.` };
  }
  const work = hist[0].sets.slice(0, sets);
  const W = topWeight(work);
  const complete = work.length >= sets && work.every(s => s.w >= W);
  const allMax = complete && work.every(s => s.r >= repMax);
  const allMin = complete && work.every(s => s.r >= repMin);
  const stalls = stallCount(hist, W, sets);
  if (allMax) {
    const w = Math.round((W + inc) * 100) / 100;
    return { status: 'up', w, reps: Array(sets).fill(repMin),
      text: `Você fez ${sets}×${repMax} com ${kg(W)} kg. Suba para ${kg(w)} kg e recomece em ${repMin} repetições.` };
  }
  if (stalls >= 2) {
    const w = Math.max(inc, roundTo(W * 0.9, inc));
    return { status: 'down', w, reps: Array(sets).fill(repMax),
      text: `${stalls + 1} treinos seguidos sem evoluir com ${kg(W)} kg. Reduza para ${kg(w)} kg e reconstrua a partir daí.` };
  }
  if (allMin) {
    const reps = Array.from({ length: sets }, (_, i) => Math.min(repMax, (work[i]?.r ?? repMin) + 1));
    return { status: 'keep', w: W, reps,
      text: `Mantenha ${kg(W)} kg e tente 1 repetição a mais por série. Ao fazer ${sets}×${repMax}, a carga sobe.` };
  }
  return { status: 'keep', w: W, reps: Array(sets).fill(repMin),
    text: `No último treino alguma série ficou abaixo de ${repMin} repetições. Mantenha ${kg(W)} kg e busque ${repMin} em todas.` };
}
const STATUS = { up: ['up', '▲ Subir'], keep: ['keep', '● Manter'], down: ['down', '▼ Deload'], new: ['new', 'Novo'] };
const estMin = w => Math.round(5 + w.exercises.reduce((t, e) => t + e.sets * (40 + e.rest), 0) / 60 + (w.finMin || 0));

/* ---------- navegação ---------- */
let tab = 'hoje', editing = null, evoTab = 'corpo', progressKey = null, progressMetric = 'e1rm', bodyMetric = 'weight';
function go(t) { tab = t; editing = null; render(); scrollTo(0, 0); }
document.querySelectorAll('nav.tabs [data-tab]').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
$('#avatar').onclick = () => go('perfil');

function render() {
  if (tab === 'ativo' && !state.active) tab = 'hoje';
  document.querySelectorAll('nav.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const name = state.profile?.name?.trim();
  $('#avatar').textContent = name ? name[0].toUpperCase() : '?';
  ({ hoje: viewToday, treinos: viewWorkouts, evolucao: viewEvolution, perfil: viewProfile, ativo: viewActive, agua: viewWater, dieta: viewDiet })[tab]($('#view'));
}
function setHeader(t, s) { $('#title').textContent = t; $('#subtitle').textContent = s || ''; }

function sessionsOn(k) { return state.sessions.filter(s => dayKey(s.date) === k); }
function trainedOn(k, workoutId) { return sessionsOn(k).some(s => !workoutId || s.workoutId === workoutId); }
function activeOn(k) { return trainedOn(k) || !!state.habits[k]?.cardio; }

/* ---------- HOJE ---------- */
function viewToday(v) {
  const now = new Date(), k = dayKey(now), h = H(k), g = goals();
  const name = state.profile?.name?.trim();
  setHeader(name ? `Olá, ${name.split(' ')[0]}` : 'Hoje', now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));

  // semana (segunda a domingo)
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const weekHtml = `<div class="week">${week.map(d => { const dk = dayKey(d);
    return `<div class="day ${dk === k ? 'today' : ''} ${activeOn(dk) ? 'done' : ''}">${DOW1[d.getDay()]}<b>${d.getDate()}</b><i></i></div>`; }).join('')}</div>`;

  // card principal do dia
  const sch = state.schedule[now.getDay()] || { kind: 'descanso' };
  let hero = '';
  const deco = ICON.dumbbell.replace('<svg', '<svg class="deco"');
  if (state.active) {
    const done = state.active.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0);
    const total = state.active.items.reduce((n, it) => n + it.sets.length, 0);
    hero = `<div class="hero">${deco}<div class="k">Em andamento</div><h3>${esc(state.active.name)}</h3><p>${done} de ${total} séries feitas</p>
      <button class="btn block" data-act="resume">Continuar treino</button></div>`;
  } else if (sch.kind === 'treino' && workoutById(sch.id)) {
    const w = workoutById(sch.id);
    const doneS = sessionsOn(k).find(s => s.workoutId === w.id);
    if (doneS) {
      hero = `<div class="hero dark"><div class="k" style="color:var(--lime)">Treino concluído ✓</div><h3>${esc(w.name)}</h3>
        <p class="muted">${esc(w.focus || '')}</p>
        ${w.finisher ? `<button class="btn block ${h.cardio ? '' : 'lime'}" data-act="cardio">${h.cardio ? '✓ Finalizador feito' : 'Marcar finalizador: ' + esc(w.finisher)}</button>` : ''}</div>`;
    } else {
      const ups = w.exercises.filter(e => suggest(e).status === 'up').length;
      hero = `<div class="hero">${deco}<div class="k">Treino de hoje</div><h3>${esc(w.name)}</h3><p>${esc(w.focus || '')}</p>
        <div class="meta"><span>${w.exercises.length} exercícios</span><span>~${estMin(w)} min</span>${ups ? `<span>▲ ${ups} para subir carga</span>` : ''}</div>
        <button class="btn block" data-start="${w.id}">Começar treino</button></div>`;
    }
  } else if (sch.kind === 'cardio') {
    hero = `<div class="hero ${h.cardio ? 'dark' : ''}">${ICON.flame.replace('<svg', '<svg class="deco"')}<div class="k" ${h.cardio ? 'style="color:var(--lime)"' : ''}>${h.cardio ? 'Cardio feito ✓' : 'Dia de cardio'}</div>
      <h3>${esc(sch.title || 'Cardio')}</h3><p ${h.cardio ? 'class="muted"' : ''}>${esc(sch.text || '')}</p>
      <button class="btn block" data-act="cardio">${h.cardio ? 'Desmarcar' : 'Marcar como feito'}</button></div>`;
  } else {
    hero = `<div class="hero dark">${ICON.moon.replace('<svg', '<svg class="deco"')}<div class="k" style="color:var(--lime)">Descanso</div><h3>Recuperação também é treino</h3>
      <p class="muted">Bata a meta de passos, beba água e durma bem. Amanhã tem mais.</p>
      <button class="btn ghost block" data-go="treinos">Quero treinar mesmo assim</button></div>`;
  }

  // metas
  let tiles;
  if (!g) {
    tiles = `<div class="card tip-card"><div class="ex-ic">${ICON.star}</div><div class="grow"><h3>Calcule suas metas</h3>
      <p class="small muted" style="margin:4px 0 12px">Com peso, altura e idade eu calculo suas calorias, proteína e água do dia.</p>
      <button class="btn lime sm" data-go="perfil">Completar perfil</button></div></div>`;
  } else {
    const wa = waterAnalysis(k), inn = intake(k);
    const pct = (a, b) => Math.min(100, Math.round(a / b * 100));
    tiles = `<div class="tiles">
      <div class="tile"><div class="lbl">Água <span class="${wa.tone}">${wa.status}</span></div>
        <div class="val">${kg(toBottles(wa.total))}<small> / ${kg(toBottles(wa.goal))} garrafas</small></div><div class="bar"><span style="width:${pct(wa.total, wa.goal)}%"></span></div>
        <div class="add"><button class="btn lime" data-wq="0.25" style="flex:1;width:auto;padding:0">+¼</button><button class="btn lime" data-wq="0.5" style="flex:1;width:auto;padding:0">+½</button><button class="btn" id="wopen" aria-label="Abrir aba Água">›</button></div></div>
      <div class="tile"><div class="lbl">Passos <span>${pct(h.steps, g.steps)}%</span></div>
        <div class="val">${int(h.steps)}<small> / ${int(g.steps)}</small></div><div class="bar"><span style="width:${pct(h.steps, g.steps)}%"></span></div>
        <div class="add"><input inputmode="numeric" placeholder="Total hoje" id="stepsIn" aria-label="Passos de hoje"><button class="btn lime" id="stepsOk" aria-label="Salvar passos">✓</button></div></div>
      <div class="tile"><div class="lbl">Calorias <span>meta ${int(g.kcal)}</span></div>
        <div class="val">${int(inn.kcal)}<small> kcal</small></div><div class="bar"><span style="width:${pct(inn.kcal, g.kcal)}%;${inn.kcal > g.kcal ? 'background:var(--down)' : ''}"></span></div>
        <div class="add"><input inputmode="numeric" placeholder="+ kcal" id="kcalIn" aria-label="Adicionar calorias"><button class="btn lime" id="kcalOk" aria-label="Adicionar">+</button></div></div>
      <div class="tile"><div class="lbl">Proteína <span>meta ${g.prot} g</span></div>
        <div class="val">${int(inn.prot)}<small> g</small></div><div class="bar"><span style="width:${pct(inn.prot, g.prot)}%"></span></div>
        <div class="add"><input inputmode="numeric" placeholder="+ g" id="protIn" aria-label="Adicionar proteína"><button class="btn lime" id="protOk" aria-label="Adicionar">+</button></div></div>
    </div>
    ${h.kcal || h.prot ? `<button class="btn ghost sm" style="margin-top:10px" id="zeroFood">Zerar extras digitados hoje</button>` : ''}`;
  }

  const tip = TIPS[Math.floor(now / 864e5) % TIPS.length];
  v.innerHTML = weekHtml + hero + nextMealHtml(k) +
    `<h2>Metas de hoje ${g ? `<small>déficit de ~${int(g.tdee - g.kcal)} kcal</small>` : ''}</h2>${tiles}
    <h2>Recado do seu personal</h2>
    <div class="card tip-card"><div class="ex-ic">${ICON.chat}</div><p style="margin:0" class="small">${esc(tip)}</p></div>`;

  v.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startWorkout(b.dataset.start));
  v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  v.querySelector('[data-act="resume"]')?.addEventListener('click', () => go('ativo'));
  v.querySelectorAll('[data-act="cardio"]').forEach(b => b.onclick = () => { h.cardio = !h.cardio; save(); render(); if (h.cardio) toast('Cardio registrado 🔥'); });
  v.querySelectorAll('[data-wq]').forEach(b => b.onclick = () => { const ml = Math.round(bottleMl() * +b.dataset.wq); addWater(ml); toast(`+ ${fmtBottles(ml)} 💧`); render(); });
  $('#wopen', v)?.addEventListener('click', () => go('agua'));
  v.querySelectorAll('[data-nexteat]').forEach(b => b.onclick = () => { toggleMeal(k, b.dataset.nexteat); render(); });
  const bindAdd = (inp, btn, fn) => { const el = $(inp, v), bt = $(btn, v); if (!el) return;
    const go2 = () => { const n = num(el.value); if (!(n > 0)) { toast('Digite um número'); return; } fn(Math.round(n)); save(); render(); };
    bt.onclick = go2; el.onkeydown = e => { if (e.key === 'Enter') go2(); }; };
  bindAdd('#stepsIn', '#stepsOk', n => { h.steps = n; });
  bindAdd('#kcalIn', '#kcalOk', n => { h.kcal += n; });
  bindAdd('#protIn', '#protOk', n => { h.prot += n; });
  $('#zeroFood', v)?.addEventListener('click', () => { h.kcal = 0; h.prot = 0; save(); render(); });
}

/* ---------- TREINOS ---------- */
function viewWorkouts(v) {
  if (editing) return viewEdit(v);
  setHeader('Treinos', `Plano: ${state.planName || 'personalizado'}`);
  const lock = state.active ? 'disabled' : '';
  const opts = cur => [`<option value="descanso" ${cur.kind === 'descanso' ? 'selected' : ''}>Descanso</option>`,
    `<option value="cardio" ${cur.kind === 'cardio' ? 'selected' : ''}>Cardio</option>`,
    ...state.workouts.map(w => `<option value="w:${w.id}" ${cur.kind === 'treino' && cur.id === w.id ? 'selected' : ''}>${esc(w.name)}</option>`)].join('');
  const order = [1, 2, 3, 4, 5, 6, 0];

  v.innerHTML = `<div class="card">
      <div class="row" style="margin-bottom:10px"><div class="ex-ic" style="background:var(--lime);color:var(--lime-ink)">${ICON.chat}</div>
      <div class="grow"><h3>Seu plano para perder barriga</h3><div class="small muted">Como o seu personal pensou a semana</div></div></div>
      <ul class="small" style="margin:0;padding-left:18px;line-height:1.6">
        <li><b>4 treinos de musculação:</b> 2 de superiores com braços em destaque e 2 de inferiores com core, para equilibrar o físico.</li>
        <li><b>Cardio:</b> 10 a 12 min de finalizador depois de cada treino, mais 2 sessões na semana.</li>
        <li><b>O que mais seca a barriga:</b> déficit calórico moderado, proteína alta e 8 a 10 mil passos por dia. As metas estão na tela Hoje.</li>
        <li><b>Carga:</b> o app sobe sozinho quando você completa a faixa de repetições. Pare 1 ou 2 repetições antes da falha.</li>
      </ul></div>
    <h2>Semana</h2>
    <div class="card">${order.map(d => `<div class="sched"><b>${DOW[d]}</b><select data-day="${d}" aria-label="${DOW[d]}" ${lock}>${opts(state.schedule[d] || { kind: 'descanso' })}</select></div>`).join('')}</div>
    <h2>Fichas <small>${state.workouts.length}</small></h2>
    ${state.workouts.map(w => `<div class="card">
      <div class="row between"><div class="grow"><h3>${esc(w.name)}</h3><div class="small muted">${esc(w.focus || '')} · ~${estMin(w)} min</div></div>
      <span class="chip">${w.exercises.length} exerc.</span></div>
      <div style="margin-top:10px">${w.exercises.map(e => { const s = suggest(e); const [c, l] = STATUS[s.status];
        return `<div class="ex-row"><div class="ex-ic">${ICON.dumbbell}</div><div class="grow"><div style="font-weight:600">${esc(e.name)}</div>
          <div class="xs muted">${e.sets} × ${e.repMin}–${e.repMax} reps${s.w != null ? ` · ${kg(s.w)} kg` : ''}</div></div><span class="chip ${c}">${l}</span></div>`; }).join('')}
      ${w.finisher ? `<div class="ex-row"><div class="ex-ic">${ICON.flame}</div><div class="grow"><div style="font-weight:600">Finalizador</div><div class="xs muted">${esc(w.finisher)} · ${w.finMin || 10} min</div></div></div>` : ''}</div>
      <div class="g2" style="margin-top:12px"><button class="btn lime" data-start="${w.id}" ${lock}>Iniciar</button><button class="btn" data-edit="${w.id}" ${lock}>Editar</button></div>
    </div>`).join('')}
    <button class="btn ghost block" id="addW" ${lock}>+ Nova ficha</button>
    <h2>Trocar de plano</h2>
    <div class="card"><p class="small muted" style="margin:0 0 10px">Substitui suas fichas e a semana. O histórico de treinos é mantido.</p>
      <div class="row"><select id="tpl" ${lock}>${Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select>
      <button class="btn lime" id="useTpl" ${lock}>Usar</button></div></div>`;

  v.querySelectorAll('[data-day]').forEach(sel => sel.onchange = () => {
    const d = +sel.dataset.day, val = sel.value;
    state.schedule[d] = val === 'descanso' ? { kind: 'descanso' } : val === 'cardio'
      ? { kind: 'cardio', title: 'Cardio', text: '30–40 min de caminhada inclinada, bike ou elíptico em ritmo moderado.' }
      : { kind: 'treino', id: val.slice(2) };
    save(); toast('Semana atualizada');
  });
  v.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startWorkout(b.dataset.start));
  v.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editing = b.dataset.edit; render(); scrollTo(0, 0); });
  $('#addW').onclick = () => {
    const w = wk(`Treino ${String.fromCharCode(65 + state.workouts.length)}`, '', '', 0, []);
    state.workouts.push(w); state.planName = 'personalizado'; save(); editing = w.id; render();
  };
  $('#useTpl').onclick = () => {
    const t = TEMPLATES[$('#tpl').value];
    if (!confirm(`Trocar suas fichas pelo plano "${t.label}"?`)) return;
    const p = t.build(); state.workouts = p.workouts; state.schedule = p.schedule; state.planName = p.name; save(); toast('Plano aplicado'); render();
  };
}

function viewEdit(v) {
  const wi = state.workouts.findIndex(w => w.id === editing);
  if (wi < 0) { editing = null; return render(); }
  const w = state.workouts[wi];
  setHeader('Editar ficha', w.name);
  v.innerHTML = `<button class="btn sm ghost" id="back" style="margin-bottom:12px">${ICON.back} Voltar</button>
    <div class="card">
      <label class="f">Nome da ficha</label><input data-w="name" value="${esc(w.name)}">
      <div class="g2" style="margin-top:10px"><div><label class="f">Foco</label><input data-w="focus" value="${esc(w.focus || '')}" placeholder="Ex.: costas e braços"></div>
      <div><label class="f">Finalizador (min)</label><input data-w="finMin" inputmode="numeric" value="${w.finMin || ''}" placeholder="0"></div></div>
      <label class="f" style="margin-top:10px">Finalizador (cardio no fim)</label><input data-w="finisher" value="${esc(w.finisher || '')}" placeholder="Ex.: esteira inclinada">
      ${w.exercises.map((e, ei) => `<div class="ex-edit" data-e="${ei}">
        <label class="f">Exercício ${ei + 1}</label><input list="exlib" data-k="name" value="${esc(e.name)}">
        <div class="g4" style="margin-top:8px">
          <div><label class="f">Séries</label><input inputmode="numeric" data-k="sets" value="${e.sets}"></div>
          <div><label class="f">Reps mín.</label><input inputmode="numeric" data-k="repMin" value="${e.repMin}"></div>
          <div><label class="f">Reps máx.</label><input inputmode="numeric" data-k="repMax" value="${e.repMax}"></div>
          <div><label class="f">Pausa (s)</label><input inputmode="numeric" data-k="rest" value="${e.rest}"></div>
        </div>
        <div class="row" style="margin-top:8px"><div style="width:110px"><label class="f">Aumento (kg)</label><input inputmode="decimal" data-k="inc" value="${kg(e.inc)}"></div>
          <div class="grow"></div>
          <button class="btn icon" data-up aria-label="Mover para cima" ${ei === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn icon" data-down aria-label="Mover para baixo" ${ei === w.exercises.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn sm danger" data-rmex>Remover</button></div>
      </div>`).join('')}
      <button class="btn lime block" id="addEx" style="margin-top:16px">+ Exercício</button>
    </div>
    <button class="btn danger ghost block" id="rmW">Apagar ficha</button>`;
  const back = () => { editing = null; render(); scrollTo(0, 0); };
  $('#back').onclick = back;
  v.querySelectorAll('[data-w]').forEach(inp => inp.onchange = () => {
    const k = inp.dataset.w;
    if (k === 'finMin') { const n = num(inp.value); w.finMin = n >= 0 ? Math.round(n) : 0; }
    else if (k === 'name') { w.name = inp.value.trim() || w.name; setHeader('Editar ficha', w.name); }
    else w[k] = inp.value.trim();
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
    box.querySelector('[data-rmex]').onclick = () => { if (confirm(`Remover "${e.name}"? O histórico continua salvo.`)) { w.exercises.splice(ei, 1); save(); render(); } };
  });
  $('#addEx').onclick = () => {
    w.exercises.push(ex('Novo exercício', 3, 8, 12, 2.5, 60)); save(); render();
    const all = v.querySelectorAll('.ex-edit'); const last = all[all.length - 1];
    last?.scrollIntoView({ block: 'center' }); last?.querySelector('input')?.select();
  };
  $('#rmW').onclick = () => {
    if (!confirm(`Apagar a ficha "${w.name}"? O histórico continua salvo.`)) return;
    state.workouts.splice(wi, 1);
    state.schedule = state.schedule.map(s => s.kind === 'treino' && s.id === w.id ? { kind: 'descanso' } : s);
    save(); back();
  };
}

/* ---------- treino em andamento ---------- */
function startWorkout(id) {
  const w = workoutById(id);
  if (!w || !w.exercises.length) { toast('Adicione exercícios a esta ficha primeiro'); return; }
  if (state.active) { go('ativo'); return; }
  state.active = {
    id: uid(), workoutId: w.id, name: w.name, start: new Date().toISOString(), finisher: w.finisher || '', finMin: w.finMin || 0,
    items: w.exercises.map(e => {
      const s = suggest(e);
      return { name: e.name, cfg: { sets: e.sets, repMin: e.repMin, repMax: e.repMax, inc: e.inc, rest: e.rest },
        sug: { status: s.status, text: s.text, w: s.w }, sets: s.reps.map(r => ({ w: s.w ?? '', r, done: false })) };
    })
  };
  save(); go('ativo');
}

function viewActive(v) {
  const a = state.active;
  const done = a.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0);
  const total = a.items.reduce((n, it) => n + it.sets.length, 0);
  setHeader(a.name, `${done} de ${total} séries · começou ${new Date(a.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
  const h = H(dayKey(a.start));
  v.innerHTML = `<div class="progress-top"><span style="width:${total ? done / total * 100 : 0}%"></span></div>` +
    a.items.map((it, i) => {
      const [cls, lbl] = STATUS[it.sug.status];
      const last = historyOf(norm(it.name), a.id)[0];
      return `<div class="card" data-i="${i}">
        <div class="row between"><div class="ex-title grow">${esc(it.name)}</div><span class="chip ${cls}">${lbl}</span></div>
        <div class="small muted">${it.cfg.sets} séries · ${it.cfg.repMin}–${it.cfg.repMax} reps · pausa ${it.cfg.rest}s</div>
        <div class="hint">${esc(it.sug.text)}${last ? `<br><span class="xs">Último: ${last.sets.map(s => `${kg(s.w)}×${s.r}`).join(' · ')}</span>` : ''}</div>
        <div class="set-head"><span>#</span><span>Carga (kg)</span><span>Reps</span><span></span></div>
        ${it.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''}" data-j="${j}">
          <span class="n">${j + 1}</span>
          <input inputmode="decimal" data-f="w" value="${esc(s.w)}" placeholder="kg" aria-label="Carga da série ${j + 1}">
          <input inputmode="numeric" data-f="r" value="${esc(s.r)}" placeholder="reps" aria-label="Repetições da série ${j + 1}">
          <button class="check" data-check aria-label="Concluir série ${j + 1}">✓</button></div>`).join('')}
        <div class="row"><button class="btn sm" data-add>+ Série</button><button class="btn sm" data-rm ${it.sets.length <= 1 ? 'disabled' : ''}>− Série</button></div>
      </div>`;
    }).join('') +
    (a.finisher ? `<div class="card"><div class="row"><div class="ex-ic">${ICON.flame}</div><div class="grow"><div class="ex-title">Finalizador</div>
      <div class="small muted">${esc(a.finisher)} · ${a.finMin || 10} min</div></div>
      <button class="check" style="${h.cardio ? 'background:var(--lime);color:var(--lime-ink)' : ''}" id="finCheck" aria-label="Finalizador feito">✓</button></div></div>` : '') +
    `<button class="btn lime block" id="finish">Finalizar treino</button>
    <button class="btn danger block" id="cancel" style="margin-top:10px;background:transparent">Descartar treino</button>`;

  v.querySelectorAll('.card[data-i]').forEach(card => {
    const it = a.items[+card.dataset.i];
    card.querySelectorAll('.set').forEach(row => {
      const s = it.sets[+row.dataset.j];
      row.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
        s[inp.dataset.f] = inp.value;
        if (inp.dataset.f === 'w' && +row.dataset.j === 0) { // copia a carga da 1ª série para as próximas
          it.sets.forEach((o, k) => { if (k > 0 && !o.done) { o.w = inp.value; const el = card.querySelector(`.set[data-j="${k}"] [data-f="w"]`); if (el) el.value = inp.value; } });
        }
        save();
      }));
      row.querySelector('[data-check]').onclick = () => {
        if (!s.done) {
          if (!(num(s.w) >= 0) || !(num(s.r) > 0)) { toast('Preencha carga e repetições'); return; }
          s.done = true; save(); render(); startRest(it.cfg.rest);
        } else { s.done = false; save(); render(); }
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
  const items = a.items.map(it => ({
    key: norm(it.name), name: it.name,
    sets: it.sets.filter(s => s.done).map(s => ({ w: num(s.w), r: Math.round(num(s.r)) })).filter(s => s.w >= 0 && s.r > 0)
  })).filter(it => it.sets.length);
  if (!items.length) {
    if (confirm('Nenhuma série foi concluída. Descartar o treino?')) { state.active = null; save(); go('hoje'); }
    return;
  }
  const pending = a.items.reduce((n, it) => n + it.sets.filter(s => !s.done).length, 0);
  if (pending && !confirm(`${pending} série(s) não marcada(s) como feita(s) serão ignoradas. Finalizar mesmo assim?`)) return;

  const prs = [];
  for (const it of items) {
    const prev = historyOf(it.key).flatMap(h => h.sets);
    const best = Math.max(...it.sets.map(s => e1rm(s.w, s.r)));
    if (prev.length && best > Math.max(...prev.map(s => e1rm(s.w, s.r))) + 0.01) prs.push(it.name);
  }
  const end = new Date();
  state.sessions.push({ id: a.id, workoutId: a.workoutId, name: a.name, date: a.start, end: end.toISOString(), items });
  state.active = null; save(); stopRest();

  const vol = items.reduce((t, it) => t + it.sets.reduce((x, s) => x + s.w * s.r, 0), 0);
  const nsets = items.reduce((t, it) => t + it.sets.length, 0);
  tab = 'hoje';
  document.querySelectorAll('nav.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === 'hoje'));
  setHeader('Mandou bem! 💪', a.name);
  const w = workoutById(a.workoutId);
  $('#view').innerHTML = `<div class="hero">${ICON.trophy.replace('<svg', '<svg class="deco"')}<div class="k">Treino concluído</div><h3>${state.sessions.length}º treino registrado</h3>
      <p>Constância é o que seca a barriga. Agora é comer bem e descansar.</p></div>
    <div class="stats">
      <div class="stat"><b>${fmtDur((end - new Date(a.start)) / 1000)}</b><span>duração</span></div>
      <div class="stat"><b>${nsets}</b><span>séries</span></div>
      <div class="stat"><b>${int(vol)}</b><span>kg de volume</span></div></div>
    ${prs.length ? `<div class="card tip-card"><div class="ex-ic">${ICON.trophy}</div><div><h3>Novo recorde!</h3><p class="small muted" style="margin:4px 0 0">Sua força estimada nunca foi tão alta em: ${prs.map(esc).join(', ')}.</p></div></div>` : ''}
    ${w ? `<div class="card"><h3 style="margin-bottom:6px">Próxima vez nesta ficha</h3>${w.exercises.map(e => { const s = suggest(e); const [c, l] = STATUS[s.status];
      return `<div class="ex-row"><span class="grow">${esc(e.name)}</span><span class="small num">${s.w != null ? kg(s.w) + ' kg' : ''}</span><span class="chip ${c}">${l}</span></div>`; }).join('')}</div>` : ''}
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
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* sem áudio */ }
}
function tickRest() {
  const left = Math.ceil((restEnd - Date.now()) / 1000);
  if (left <= 0) {
    $('#restT').textContent = 'Bora!';
    clearInterval(restTimer); restTimer = null;
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    beep();
    setTimeout(() => { if (!restTimer) showRest(false); }, 4000);
    return;
  }
  $('#restT').textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
}
function stopRest() { clearInterval(restTimer); restTimer = null; showRest(false); }
function beep() {
  if (!audioCtx) return;
  try {
    [0, 0.25].forEach(t => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(audioCtx.destination);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.15);
    });
  } catch (e) { /* ignora */ }
}
$('#restPlus').onclick = () => { restEnd += 15000; if (!restTimer) { showRest(true); restTimer = setInterval(tickRest, 250); } tickRest(); };
$('#restMinus').onclick = () => { restEnd -= 15000; tickRest(); };
$('#restSkip').onclick = stopRest;

/* ---------- EVOLUÇÃO ---------- */
function viewEvolution(v) {
  setHeader('Evolução', 'Corpo, força e conquistas');
  const tabs = { corpo: 'Corpo', forca: 'Força', historico: 'Histórico', conquistas: 'Conquistas' };
  v.innerHTML = `<div class="pills">${Object.entries(tabs).map(([k, l]) => `<button data-evo="${k}" class="${evoTab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="evo"></div>`;
  v.querySelectorAll('[data-evo]').forEach(b => b.onclick = () => { evoTab = b.dataset.evo; render(); });
  ({ corpo: evoBody, forca: evoStrength, historico: evoHistory, conquistas: evoBadges })[evoTab]($('#evo'));
}

function evoBody(el) {
  const list = [...state.body].sort((a, b) => a.date.localeCompare(b.date));
  const series = key => list.filter(b => b[key] > 0).map(b => ({ date: b.date, y: b[key] }));
  const delta = s => s.length > 1 ? s[s.length - 1].y - s[0].y : null;
  const wS = series('weight'), cS = series('waist');
  const dW = delta(wS), dC = delta(cS);
  const dl = (d, u) => d == null ? '<em class="muted">—</em>' : `<em class="${d <= 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : ''}${kg(Math.round(d * 10) / 10)} ${u}</em>`;
  const p = state.profile;
  const waistNow = cS[cS.length - 1]?.y;
  const lim = p?.sex === 'f' ? [80, 88] : [94, 102];
  const risk = waistNow ? (waistNow < lim[0] ? ['pos', 'faixa saudável'] : waistNow < lim[1] ? ['neg', 'risco aumentado'] : ['neg', 'risco alto']) : null;
  const cur = bodyMetric === 'weight' ? wS : cS;

  el.innerHTML = `<div class="stats">
      <div class="stat"><span>Peso</span><b>${wS.length ? kg(wS[wS.length - 1].y) : '–'}</b>${dl(dW, 'kg')}</div>
      <div class="stat"><span>Cintura</span><b>${waistNow ? kg(waistNow) : '–'}</b>${dl(dC, 'cm')}</div>
      <div class="stat"><span>Treinos</span><b>${state.sessions.length}</b><em class="muted">${thisWeekCount()} nesta semana</em></div></div>
    ${risk ? `<div class="card small tip-card"><div class="ex-ic">${ICON.ruler}</div><div>Cintura de <b>${kg(waistNow)} cm</b>: <b class="${risk[0]}">${risk[1]}</b>.
      <span class="muted">Referência de saúde para ${p?.sex === 'f' ? 'mulheres' : 'homens'}: abaixo de ${lim[0]} cm. A cintura mostra a perda de barriga melhor do que a balança.</span></div></div>` : ''}
    <div class="card"><h3 style="margin-bottom:10px">Registrar medidas</h3>
      <div class="g2"><div><label class="f">Peso (kg)</label><input id="bw" inputmode="decimal" placeholder="${wS.length ? kg(wS[wS.length - 1].y) : 'ex.: 82,5'}"></div>
      <div><label class="f">Cintura (cm)</label><input id="bc" inputmode="decimal" placeholder="${waistNow ? kg(waistNow) : 'ex.: 92'}"></div></div>
      <button class="btn lime block" id="bsave" style="margin-top:10px">Salvar medidas de hoje</button>
      <p class="xs muted" style="margin:8px 0 0">Dica: meça 1× por semana, no mesmo dia, de manhã e em jejum.</p></div>
    <div class="card"><div class="pills" style="background:var(--s2)">
      <button data-bm="weight" class="${bodyMetric === 'weight' ? 'on' : ''}">Peso</button><button data-bm="waist" class="${bodyMetric === 'waist' ? 'on' : ''}">Cintura</button></div>
      <div class="chart" id="chart"></div></div>
    ${list.length ? `<h2>Registros</h2><div class="card" style="padding:6px 14px"><table><thead><tr><th>Data</th><th>Peso</th><th>Cintura</th><th></th></tr></thead><tbody>
      ${[...list].reverse().map(b => `<tr><td>${fmtDate(b.date)}</td><td>${b.weight ? kg(b.weight) + ' kg' : '–'}</td><td>${b.waist ? kg(b.waist) + ' cm' : '–'}</td>
      <td style="text-align:right"><button class="btn sm ghost" data-delb="${b.date}" aria-label="Apagar registro">×</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;

  el.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { bodyMetric = b.dataset.bm; render(); });
  $('#bsave').onclick = () => {
    const w = num($('#bw').value), c = num($('#bc').value);
    if (!(w > 0) && !(c > 0)) { toast('Preencha peso ou cintura'); return; }
    const k = dayKey(); let e = state.body.find(b => b.date === k);
    if (!e) { e = { date: k }; state.body.push(e); }
    if (w > 0) e.weight = Math.round(w * 10) / 10;
    if (c > 0) e.waist = Math.round(c * 10) / 10;
    save(); toast('Medidas salvas'); render();
  };
  el.querySelectorAll('[data-delb]').forEach(b => b.onclick = () => { if (confirm('Apagar este registro?')) { state.body = state.body.filter(x => x.date !== b.dataset.delb); save(); render(); } });
  const unit = bodyMetric === 'weight' ? 'kg' : 'cm';
  drawChart($('#chart'), cur, unit, p2 => `${fmtDate(p2.date, { day: '2-digit', month: 'short', year: 'numeric' })}`,
    'Registre medidas em dias diferentes para ver o gráfico.');
}
function thisWeekCount() {
  const now = new Date(), monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return state.sessions.filter(s => new Date(s.date) >= monday).length;
}

const METRICS = {
  e1rm: { label: 'Força (1RM est.)', of: sets => Math.max(...sets.map(s => e1rm(s.w, s.r))) },
  top: { label: 'Carga máx.', of: sets => topWeight(sets) },
  vol: { label: 'Volume', of: sets => sets.reduce((t, s) => t + s.w * s.r, 0) }
};
function evoStrength(el) {
  const names = new Map();
  for (const s of state.sessions) for (const it of s.items) names.set(it.key, it.name);
  if (!names.size) { el.innerHTML = `<div class="empty">Conclua um treino para ver sua força evoluindo aqui.</div>`; return; }
  if (!names.has(progressKey)) progressKey = names.keys().next().value;
  const hist = historyOf(progressKey).reverse();
  const m = METRICS[progressMetric];
  const pts = hist.map(h => ({ date: h.date, y: m.of(h.sets), sets: h.sets }));
  const all = hist.flatMap(h => h.sets);
  const first = pts[0], last = pts[pts.length - 1], d = pts.length > 1 ? last.y - first.y : 0;
  el.innerHTML = `<select id="exSel" aria-label="Exercício">${[...names].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<option value="${esc(k)}" ${k === progressKey ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <div class="stats" style="margin-top:12px">
      <div class="stat"><span>Recorde</span><b>${kg(topWeight(all))}</b><em class="muted">kg</em></div>
      <div class="stat"><span>1RM est.</span><b>${int(Math.max(...all.map(s => e1rm(s.w, s.r))))}</b><em class="muted">kg</em></div>
      <div class="stat"><span>Sessões</span><b>${pts.length}</b>${pts.length > 1 ? `<em class="${d >= 0 ? 'pos' : 'neg'}">${d >= 0 ? '+' : ''}${first.y ? Math.round(d / first.y * 100) : 0}%</em>` : '<em class="muted">—</em>'}</div></div>
    <div class="card"><div class="pills" style="background:var(--s2)">${Object.entries(METRICS).map(([k, x]) => `<button data-m="${k}" class="${k === progressMetric ? 'on' : ''}">${x.label}</button>`).join('')}</div>
      <div class="chart" id="chart"></div></div>
    <div class="card" style="padding:6px 14px"><table><thead><tr><th>Data</th><th>Séries (kg × reps)</th><th style="text-align:right">${m.label}</th></tr></thead>
      <tbody>${[...pts].reverse().map(p => `<tr><td>${fmtDate(p.date)}</td><td>${p.sets.map(s => `${kg(s.w)}×${s.r}`).join(', ')}</td><td style="text-align:right">${kg(Math.round(p.y * 10) / 10)}</td></tr>`).join('')}</tbody></table></div>`;
  $('#exSel').onchange = e => { progressKey = e.target.value; render(); };
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { progressMetric = b.dataset.m; render(); });
  drawChart($('#chart'), pts, 'kg', p => {
    const t = p.sets.reduce((a, s) => e1rm(s.w, s.r) > e1rm(a.w, a.r) ? s : a);
    return `${fmtDate(p.date, { day: '2-digit', month: 'short' })} · melhor série ${kg(t.w)}×${t.r}`;
  }, 'Faça este exercício em mais um treino para ver o gráfico.');
}

function evoHistory(el) {
  const list = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) { el.innerHTML = `<div class="empty">Seus treinos concluídos aparecem aqui.</div>`; return; }
  el.innerHTML = list.map(s => {
    const vol = s.items.reduce((t, it) => t + it.sets.reduce((x, z) => x + z.w * z.r, 0), 0);
    const nsets = s.items.reduce((t, it) => t + it.sets.length, 0);
    return `<details class="card"><summary class="row"><div class="ex-ic">${ICON.dumbbell}</div><div class="grow"><b>${esc(s.name)}</b>
      <div class="xs muted">${fmtDate(s.date, { weekday: 'short', day: '2-digit', month: 'short' })} · ${s.end ? fmtDur((new Date(s.end) - new Date(s.date)) / 1000) + ' · ' : ''}${nsets} séries · ${int(vol)} kg</div></div><span class="muted">▾</span></summary>
      <table style="margin-top:10px"><tbody>${s.items.map(it => `<tr><td>${esc(it.name)}</td><td>${it.sets.map(z => `${kg(z.w)}×${z.r}`).join(', ')}</td></tr>`).join('')}</tbody></table>
      <button class="btn sm danger ghost" style="margin-top:10px" data-del="${s.id}">Apagar treino</button></details>`;
  }).join('');
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (confirm('Apagar este treino? As sugestões de carga serão recalculadas.')) { state.sessions = state.sessions.filter(s => s.id !== b.dataset.del); save(); render(); }
  });
}

function badges() {
  const n = state.sessions.length;
  const weeks = {};
  for (const s of state.sessions) { const d = new Date(s.date); const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); weeks[dayKey(m)] = (weeks[dayKey(m)] || 0) + 1; }
  let pr = false; const best = {};
  for (const s of [...state.sessions].sort((a, b) => a.date.localeCompare(b.date))) for (const it of s.items) {
    const b = Math.max(...it.sets.map(z => e1rm(z.w, z.r)));
    if (best[it.key] != null && b > best[it.key] + 0.01) pr = true;
    best[it.key] = Math.max(best[it.key] ?? 0, b);
  }
  const body = [...state.body].sort((a, b) => a.date.localeCompare(b.date));
  const drop = key => { const s = body.filter(b => b[key] > 0); return s.length > 1 ? s[0][key] - Math.min(...s.slice(1).map(b => b[key])) : 0; };
  const hab = Object.values(state.habits), g = goals();
  const cardioDays = hab.filter(x => x.cardio).length;
  return [
    ['Primeiro treino', 'Começou!', n >= 1, ICON.bolt],
    ['10 treinos', `${Math.min(n, 10)}/10`, n >= 10, ICON.dumbbell],
    ['25 treinos', `${Math.min(n, 25)}/25`, n >= 25, ICON.dumbbell],
    ['50 treinos', `${Math.min(n, 50)}/50`, n >= 50, ICON.trophy],
    ['Semana completa', '4 treinos na semana', Object.values(weeks).some(c => c >= 4), ICON.calendar],
    ['Recorde pessoal', 'Bateu sua marca', pr, ICON.star],
    ['−2 cm de cintura', 'Barriga diminuindo', drop('waist') >= 2, ICON.ruler],
    ['−5 cm de cintura', 'Que evolução', drop('waist') >= 5, ICON.ruler],
    ['−3 kg', 'Na balança', drop('weight') >= 3, ICON.trophy],
    ['Hidratado', 'Meta de água', Object.keys(state.water).some(d => waterTotal(d) >= waterGoal(d)), ICON.drop],
    ['Hidratação em dia', `${Math.min(waterStreak(), 7)}/7 dias seguidos`, waterStreak() >= 7, ICON.drop],
    ['Semana sem fast food', `${Math.min(daysWithoutFF(), 7)}/7 dias`, daysWithoutFF() >= 7, ICON.star],
    ['10 mil passos', 'Em um dia', hab.some(x => x.steps >= 10000), ICON.steps],
    ['Cardio em dia', `${Math.min(cardioDays, 10)}/10 dias`, cardioDays >= 10, ICON.flame]
  ];
}
function evoBadges(el) {
  const b = badges(), got = b.filter(x => x[2]).length;
  el.innerHTML = `<p class="small muted" style="margin:0 0 12px 2px">${got} de ${b.length} conquistas</p>
    <div class="badges">${b.map(([t, s, on, ic]) => `<div class="badge ${on ? 'on' : ''}"><div class="hex">${ic}</div><b>${t}</b><span>${s}</span></div>`).join('')}</div>`;
}

/* gráfico de linha (uma série) */
function niceStep(range, count) {
  const raw = range / count, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function drawChart(el, pts, unit, tipText, emptyMsg) {
  if (pts.length < 2) { el.innerHTML = `<p class="small muted" style="margin:6px 2px">${emptyMsg}</p>`; return; }
  const W = Math.max(300, Math.round(el.clientWidth || 640)), H = 220, L = 40, R = 10, T = 14, B = 28;
  let lo = Math.min(...pts.map(p => p.y)), hi = Math.max(...pts.map(p => p.y));
  if (hi === lo) { hi += 2; lo -= 2; }
  const step = niceStep(hi - lo, 4);
  lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step;
  const t = p => new Date(typeof p.date === 'string' && p.date.length === 10 ? fromKey(p.date) : p.date).getTime();
  const t0 = t(pts[0]), t1 = t(pts[pts.length - 1]);
  const x = p => L + (t1 === t0 ? (W - L - R) / 2 : (t(p) - t0) / (t1 - t0) * (W - L - R));
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let grid = '';
  for (let v = lo; v <= hi + 1e-9; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>
    <text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${kg(v)}</text>`;
  const nx = Math.min(4, pts.length), xl = [];
  for (let i = 0; i < nx; i++) xl.push(pts[Math.round(i * (pts.length - 1) / (nx - 1))]);
  const xlab = xl.map((p, i) => `<text x="${x(p)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === xl.length - 1 ? 'end' : 'middle'}" font-size="12" fill="var(--muted)">${fmtDate(p.date)}</text>`).join('');
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
  const area = `${path}L${x(pts[pts.length - 1]).toFixed(1)},${H - B}L${x(pts[0]).toFixed(1)},${H - B}Z`;
  const dots = pts.length <= 40 ? pts.map(p => `<circle cx="${x(p)}" cy="${y(p.y)}" r="4" fill="var(--lime)" stroke="var(--s1)" stroke-width="2"/>`).join('') : '';
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução ao longo do tempo">
    <defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--lime)" stop-opacity=".22"/><stop offset="1" stop-color="var(--lime)" stop-opacity="0"/></linearGradient></defs>
    ${grid}${xlab}<path d="${area}" fill="url(#ga)"/>
    <path d="${path}" fill="none" stroke="var(--lime)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}
    <line id="cross" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="3 3" style="display:none"/>
    <circle id="hot" r="6" fill="var(--lime)" stroke="var(--s1)" stroke-width="2" style="display:none"/>
    <rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent"/></svg><div class="tip"></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = el.querySelector('#cross'), hot = el.querySelector('#hot');
  const show = ev => {
    const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * W;
    let best = pts[0];
    for (const p of pts) if (Math.abs(x(p) - sx) < Math.abs(x(best) - sx)) best = p;
    const px = x(best), py = y(best.y);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.style.display = '';
    hot.setAttribute('cx', px); hot.setAttribute('cy', py); hot.style.display = '';
    tip.innerHTML = `<b>${kg(Math.round(best.y * 10) / 10)} ${unit}</b><br><span class="muted xs">${tipText(best)}</span>`;
    tip.style.display = 'block';
    tip.style.left = Math.min(Math.max(px / W * r.width, 100), r.width - 100) + 'px';
    tip.style.top = (py / H * r.height - 10) + 'px';
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => { tip.style.display = 'none'; cross.style.display = 'none'; hot.style.display = 'none'; });
}

/* ---------- PERFIL ---------- */
function viewProfile(v) {
  const p = state.profile || {}, g = goals();
  setHeader('Perfil', 'Seus dados e metas');
  const onVercel = /vercel\.app$/.test(location.hostname);
  v.innerHTML = `<div class="card">
      <label class="f">Nome</label><input id="pn" value="${esc(p.name || '')}" placeholder="Como quer ser chamado?">
      <div class="g2" style="margin-top:10px">
        <div><label class="f">Sexo</label><select id="ps"><option value="m" ${p.sex !== 'f' ? 'selected' : ''}>Masculino</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Feminino</option></select></div>
        <div><label class="f">Idade</label><input id="pa" inputmode="numeric" value="${p.age || ''}" placeholder="anos"></div>
        <div><label class="f">Altura (cm)</label><input id="ph" inputmode="numeric" value="${p.height || ''}" placeholder="ex.: 175"></div>
        <div><label class="f">Peso (kg)</label><input id="pw" inputmode="decimal" value="${currentWeight() ? kg(currentWeight()) : ''}" placeholder="ex.: 85"></div>
      </div>
      <label class="f" style="margin-top:10px">Cintura na altura do umbigo (cm) · opcional</label><input id="pc" inputmode="decimal" placeholder="ex.: 95">
      <button class="btn lime block" id="psave" style="margin-top:14px">Salvar e calcular metas</button></div>
    ${g ? `<h2>Suas metas diárias</h2>
    <div class="stats"><div class="stat"><span>Calorias</span><b>${int(g.kcal)}</b><em class="muted">kcal</em></div>
      <div class="stat"><span>Proteína</span><b>${g.prot}</b><em class="muted">g</em></div>
      <div class="stat"><span>Água</span><b>${kg(g.water / 1000)}</b><em class="muted">L · +0,5 se treinar</em></div></div>
    <div class="card small muted">Você gasta cerca de <b style="color:var(--ink)">${int(g.tdee)} kcal</b> por dia com o treino. A meta tira ~20% disso:
      um déficit que tira gordura sem derrubar seu rendimento, cerca de 0,5 a 1% do peso por semana. Se o peso e a cintura não caírem em 3 semanas,
      reduza mais 150 a 200 kcal. Estas metas são estimativas e não substituem um nutricionista.</div>` : ''}
    <h2>Backup</h2>
    <div class="card"><p class="small muted" style="margin:0 0 10px">Os dados ficam só neste aparelho. Exporte de vez em quando para não perder nada.</p>
      <div class="g2"><button class="btn" id="exp">Exportar</button><button class="btn" id="imp">Importar</button></div>
      <input type="file" id="impFile" accept="application/json,.json" hidden>
      <button class="btn danger ghost block" id="wipe" style="margin-top:10px">Apagar todos os dados</button></div>
    ${onVercel ? `<a class="btn ghost block" href="/__logout" style="text-decoration:none">Sair (pedir senha de novo)</a>` : ''}`;

  $('#psave').onclick = () => {
    const name = $('#pn').value.trim(), sex = $('#ps').value, age = num($('#pa').value), height = num($('#ph').value), weight = num($('#pw').value), waist = num($('#pc').value);
    if (!(age >= 12 && age <= 100) || !(height >= 120 && height <= 230) || !(weight >= 30 && weight <= 300)) { toast('Confira idade, altura e peso'); return; }
    state.profile = { name, sex, age: Math.round(age), height: Math.round(height), weight: Math.round(weight * 10) / 10 };
    const k = dayKey(); let e = state.body.find(b => b.date === k);
    if (!e) { e = { date: k }; state.body.push(e); }
    e.weight = state.profile.weight; if (waist > 0) e.waist = Math.round(waist * 10) / 10;
    save(); toast('Metas calculadas'); render();
  };
  $('#exp').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `treino-backup-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#imp').onclick = () => $('#impFile').click();
  $('#impFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (!Array.isArray(s.sessions)) throw new Error('formato');
      if (!confirm(`Importar ${s.sessions.length} treinos? Isso substitui os dados atuais.`)) return;
      localStorage.setItem(STORE, JSON.stringify(s)); state = load(); state.active = null; save(); toast('Backup importado'); render();
    } catch (err) { toast('Arquivo inválido'); }
  };
  $('#wipe').onclick = () => { if (confirm('Apagar TODOS os dados deste aparelho? Não dá para desfazer.')) { localStorage.removeItem(STORE); state = load(); stopRest(); go('hoje'); toast('Dados apagados'); } };
}

/* ---------- ÁGUA ---------- */
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const hmToMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const waterLog = (k = dayKey()) => (state.water[k] ||= []);
const waterTotal = (k = dayKey()) => (state.water[k] || []).reduce((t, e) => t + e.ml, 0);
// Tudo em garrafas: a garrafa do usuário (padrão 700 ml), arredondando para ¼ de garrafa.
const bottleMl = () => state.bottle > 0 ? state.bottle : 700;
const toBottles = ml => Math.round(ml / bottleMl() * 4) / 4;
function fmtBottles(ml) {
  const q = toBottles(ml), w = Math.floor(q), fr = q - w;
  const part = { 0.25: '¼', 0.5: 'meia', 0.75: '¾' }[fr];
  if (!w) return fr === 0.5 ? 'meia garrafa' : fr ? `${part} de garrafa` : 'uns goles';
  const base = `${w} garrafa${w > 1 ? 's' : ''}`;
  return fr ? `${base} e ${part}` : base;
}
function isTrainingDay(k = dayKey()) {
  const s = state.schedule[fromKey(k).getDay()];
  return trainedOn(k) || !!state.habits[k]?.cardio || (k === dayKey() && !!s && s.kind !== 'descanso');
}
function waterGoal(k = dayKey()) {
  const g = goals();
  return (g ? g.water : 2500) + (isTrainingDay(k) ? 500 : 0);
}
function addWater(ml, t = nowHM(), k = dayKey()) {
  const log = waterLog(k); log.push({ t, ml }); log.sort((a, b) => a.t.localeCompare(b.t)); save();
}
function waterStreak() {
  const d = new Date(); let n = waterTotal(dayKey(d)) >= waterGoal(dayKey(d)) ? 1 : 0;
  for (let i = 0; i < 400; i++) { d.setDate(d.getDate() - 1); const k = dayKey(d); if (waterTotal(k) >= waterGoal(k)) n++; else break; }
  return n;
}
// A "análise da nutri": ritmo do dia, intervalo entre copos, distribuição e excesso.
function waterAnalysis(k = dayKey()) {
  const log = state.water[k] || [], total = waterTotal(k), goal = waterGoal(k), today = k === dayKey();
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), START = 7 * 60, END = 22 * 60;
  const expected = today ? Math.round(goal * Math.min(1, Math.max(0, (mins - START) / (END - START))) / 50) * 50 : goal;
  let status, tone;
  if (total >= goal) { status = 'Meta batida!'; tone = 'pos'; }
  else if (!today) { status = `Faltou ${fmtBottles(goal - total)}`; tone = 'neg'; }
  else if (total - expected <= -500) { status = 'Atrasado'; tone = 'neg'; }
  else if (total - expected < -150) { status = 'Um pouco atrás'; tone = 'neg'; }
  else { status = 'No ritmo'; tone = 'pos'; }
  const notes = [];
  if (today && total < goal) {
    if (mins < START) notes.push(`Ao acordar, beba ¼ da garrafa (${int(bottleMl() / 4)} ml). Já adianta a meta e ajuda a despertar.`);
    else if (total < expected) {
      const need = Math.max(bottleMl() / 4, Math.min(bottleMl() * 0.75, expected - total));
      notes.push(`Pelo horário, o ideal seria ter tomado ${fmtBottles(expected)} e você está em ${fmtBottles(total)}. Tome ${fmtBottles(need)} (${int(toBottles(need) * bottleMl())} ml) nos próximos 30 minutos.`);
    } else notes.push(`Você está à frente do ritmo: ${fmtBottles(total)}, quando o esperado até agora era ${fmtBottles(expected)}. Continue assim.`);
    if (mins < END) {
      const left = goal - total, hours = Math.max(1, (END - Math.max(mins, START)) / 60);
      notes.push(`Faltam ${fmtBottles(left)} (${int(left)} ml) até a meta: cerca de ${fmtBottles(left / hours)} por hora até as 22h.`);
    }
  }
  if (today && log.length && mins >= START && mins <= END) {
    const since = mins - hmToMin(log[log.length - 1].t);
    if (since >= 120) notes.push(`Seu último registro foi há ${Math.floor(since / 60)}h${since % 60 ? pad(since % 60) : ''}. Hora de tomar ¼ da garrafa.`);
  }
  if (today && !log.length && mins >= 10 * 60) notes.push('Nenhum registro hoje ainda. Encha a garrafa e comece agora com ¼ dela.');
  if (total >= 1000) {
    const night = log.filter(e => hmToMin(e.t) >= 19 * 60).reduce((t, e) => t + e.ml, 0);
    if (night / total > 0.4) notes.push('Mais de 40% da água ficou para depois das 19h. Espalhe ao longo do dia: muita água à noite atrapalha o sono.');
  }
  if (today) {
    const lastHour = log.filter(e => mins - hmToMin(e.t) >= 0 && mins - hmToMin(e.t) <= 60).reduce((t, e) => t + e.ml, 0);
    if (lastHour > 1000) notes.push('Mais de 1 litro na última hora. Vá com calma: o corpo elimina menos de 1 litro por hora.');
  }
  if (total > goal * 1.6) notes.push('Você passou bem da meta. Não precisa forçar mais, a não ser que esteja suando muito.');
  if (isTrainingDay(k)) notes.push('Dia de treino: a meta já inclui +500 ml para repor o suor.');
  return { total, goal, expected, status, tone, notes };
}

function viewWater(v) {
  const k = dayKey(), a = waterAnalysis(k), log = waterLog(k);
  setHeader('Água', `Meta de hoje: ${kg(toBottles(a.goal))} garrafas de ${int(bottleMl())} ml${isTrainingDay(k) ? ' · dia de treino' : ''}`);
  const R = 84, C = 2 * Math.PI * R, pct = Math.min(1, a.total / a.goal);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const dk = dayKey(d); return { dk, d, total: waterTotal(dk), goal: waterGoal(dk) }; });
  const logged = days.filter(x => x.total > 0);
  const avg = logged.length ? logged.reduce((t, x) => t + x.total, 0) / logged.length : 0;
  const top = Math.max(...days.map(x => Math.max(x.total, x.goal)));
  const drop = ICON.drop;
  v.innerHTML = `
    <div class="water-hero">
      <svg viewBox="0 0 200 200" role="img" aria-label="${int(a.total)} de ${int(a.goal)} ml">
        <circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--s1)" stroke-width="16"/>
        <circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--lime)" stroke-width="16" stroke-linecap="round"
          stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}" transform="rotate(-90 100 100)" style="transition:stroke-dashoffset .4s"/>
      </svg>
      <div class="wcenter"><b>${kg(toBottles(a.total))}</b><span>de ${kg(toBottles(a.goal))} garrafas</span><span>${kg(a.total / 1000)} L de ${kg(a.goal / 1000)} L · ${Math.round(pct * 100)}%</span><em class="${a.tone}">${a.status}</em></div>
    </div>
    <div class="bottles">${Array.from({ length: Math.ceil(a.goal / bottleMl()) }, (_, i) => {
      const fill = Math.min(1, Math.max(0, a.total / bottleMl() - i));
      return `<svg viewBox="0 0 24 48" aria-hidden="true"><defs><clipPath id="bc${i}"><path d="${BOTTLE}"/></clipPath></defs>
        <path d="${BOTTLE}" fill="var(--s2)"/><rect x="0" y="${(46 - 38 * fill).toFixed(1)}" width="24" height="48" fill="var(--lime)" clip-path="url(#bc${i})"/></svg>`; }).join('')}</div>
    <div class="qadd">
      ${[[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, '1']].map(([f, l]) => `<button data-ml="${Math.round(bottleMl() * f)}">${drop}<b>${l}</b><span>garrafa · ${int(bottleMl() * f)} ml</span></button>`).join('')}
    </div>
    <div class="card"><div class="row" style="gap:8px">
      <input id="wml" inputmode="numeric" placeholder="ml" aria-label="Outra quantidade em ml">
      <input id="wt" type="time" value="${nowHM()}" style="width:124px;flex:none" aria-label="Horário">
      <button class="btn lime" id="wadd" style="flex:none">Adicionar</button></div>
      <p class="xs muted" style="margin:8px 2px 0">Esqueceu de registrar? Ajuste o horário antes de adicionar.</p>
      <div class="row" style="margin-top:12px;gap:8px"><span class="small grow">Minha garrafa tem</span>
        <input id="bml" inputmode="numeric" value="${int(bottleMl())}" style="width:90px;flex:none;text-align:center" aria-label="Tamanho da garrafa em ml"><span class="small">ml</span>
        <button class="btn sm" id="bsave2">Salvar</button></div></div>
    <h2>Análise da sua nutri</h2>
    <div class="card tip-card"><div class="ex-ic">${ICON.chat}</div><ul class="notes">${a.notes.map(n => `<li>${esc(n)}</li>`).join('') || '<li>Tudo certo por aqui.</li>'}</ul></div>
    <h2>Hoje <small>${log.length} registro${log.length === 1 ? '' : 's'}</small></h2>
    <div class="card">${log.length ? [...log].map((e, i) => ({ e, i })).reverse().map(({ e, i }) => `<div class="tl"><b>${e.t}</b><span class="grow">${fmtBottles(e.ml)} <span class="muted small">· ${int(e.ml)} ml</span></span>
      <button class="btn sm ghost" data-wdel="${i}" aria-label="Apagar registro das ${e.t}">×</button></div>`).join('') : '<p class="small muted" style="margin:0">Cada vez que tomar um pouco da garrafa, toque em ¼, ½, ¾ ou 1 acima.</p>'}</div>
    <h2>Últimos 7 dias</h2>
    <div class="stats">
      <div class="stat"><span>Média</span><b>${avg ? kg(toBottles(avg)) : '–'}</b><em class="muted">garrafas/dia</em></div>
      <div class="stat"><span>Na meta</span><b>${days.filter(x => x.total >= x.goal).length}/7</b><em class="muted">dias</em></div>
      <div class="stat"><span>Sequência</span><b>${waterStreak()}</b><em class="muted">dias</em></div></div>
    <div class="card">
      <div class="wbars">${days.map(x => `<div class="wcol" title="${fmtDate(x.dk)}: ${int(x.total)} ml de ${int(x.goal)} ml">
        <span class="v">${x.total ? kg(toBottles(x.total)) : ''}</span>
        <div class="fill ${x.total >= x.goal ? 'ok' : ''}" style="height:${Math.max(2, x.total / top * 100 * 0.82)}%"></div>
        <div class="mark" style="bottom:${x.goal / top * 100 * 0.82}%"></div></div>`).join('')}</div>
      <div class="wlab">${days.map(x => `<span class="${x.dk === k ? 't' : ''}">${DOW[x.d.getDay()]}</span>`).join('')}</div>
      <p class="xs muted" style="margin:10px 0 0">Números em garrafas. Barra verde: meta batida. Linha tracejada: a meta do dia (maior em dia de treino).</p></div>
    <div class="card small muted"><b style="color:var(--ink)">Como saber se está bem hidratado:</b> urina amarelo-clara é o melhor sinal.
      Escura indica pouca água. Transparente o dia todo indica que pode diminuir um pouco.
      Café e chá contam, mas refrigerante e bebida alcoólica não substituem a água.</div>`;

  v.querySelectorAll('[data-ml]').forEach(b => b.onclick = () => { addWater(+b.dataset.ml); toast(`+ ${fmtBottles(+b.dataset.ml)} 💧`); render(); });
  $('#bsave2').onclick = () => {
    const ml = Math.round(num($('#bml').value));
    if (!(ml >= 200 && ml <= 3000)) { toast('Digite entre 200 e 3000 ml'); return; }
    state.bottle = ml; save(); toast(`Garrafa de ${int(ml)} ml salva`); render();
  };
  const add = () => {
    const ml = Math.round(num($('#wml').value)), t = $('#wt').value || nowHM();
    if (!(ml >= 20 && ml <= 2000)) { toast('Digite entre 20 e 2000 ml'); return; }
    addWater(ml, t); toast(`+${ml} ml 💧`); render();
  };
  $('#wadd').onclick = add; $('#wml').onkeydown = e => { if (e.key === 'Enter') add(); };
  v.querySelectorAll('[data-wdel]').forEach(b => b.onclick = () => { log.splice(+b.dataset.wdel, 1); save(); render(); });
}

/* ---------- DIETA (nutricionista) ---------- */
// Alimento: nome, quantidade, unidade, kcal, proteína (g), se a porção varia com a meta de calorias.
// Valores aproximados (tabela TACO e rótulos comuns).
const F = (name, qty, unit, kcal, prot, scale = false) => ({ name, qty, unit, kcal, prot, scale });
const FREE = name => ({ name, qty: 0, unit: '', kcal: 0, prot: 0, scale: false });
const MEALS = [
  { id: 'cafe', name: 'Café da manhã', time: '07:00', opts: [
    { title: 'Cuscuz com ovos e queijo', items: [F('Cuscuz de milho', 150, 'g', 170, 4, true), F('Ovos mexidos', 3, 'un', 210, 18), F('Queijo coalho', 30, 'g', 100, 7), FREE('Café sem açúcar')] },
    { title: 'Tapioca de frango', items: [F('Goma de tapioca', 40, 'g', 140, 0, true), F('Frango desfiado', 80, 'g', 130, 25), F('Muçarela', 20, 'g', 60, 5), F('Mamão', 150, 'g', 60, 1, true), FREE('Café sem açúcar')] },
    { title: 'Pão integral com ovos', items: [F('Pão integral', 2, 'fatia', 140, 6, true), F('Ovos', 2, 'un', 140, 12), F('Banana', 1, 'un', 90, 1, true), F('Iogurte natural', 170, 'g', 110, 7)] }] },
  { id: 'lanche1', name: 'Lanche da manhã', time: '10:00', opts: [
    { title: 'Fruta com castanhas', items: [F('Fruta (maçã, pera ou laranja)', 1, 'un', 70, 0, true), F('Castanha de caju ou amendoim', 25, 'g', 150, 5, true)] },
    { title: 'Shake de whey', items: [F('Whey protein', 30, 'g', 120, 24), F('Banana', 1, 'un', 90, 1, true), F('Leite desnatado', 200, 'ml', 70, 7)] },
    { title: 'Ovos cozidos e fruta', items: [F('Ovos cozidos', 2, 'un', 140, 12), F('Fruta', 1, 'un', 70, 0, true)] }] },
  { id: 'almoco', name: 'Almoço', time: '12:30', opts: [
    { title: 'Frango com arroz e feijão', items: [F('Arroz', 120, 'g', 155, 3, true), F('Feijão', 100, 'g', 75, 5, true), F('Frango grelhado', 150, 'g', 240, 45), F('Legumes cozidos', 100, 'g', 40, 2), FREE('Salada verde à vontade'), F('Azeite', 5, 'ml', 45, 0, true)] },
    { title: 'Carne moída com aipim', items: [F('Arroz integral', 100, 'g', 125, 3, true), F('Feijão', 100, 'g', 75, 5, true), F('Patinho moído', 130, 'g', 260, 35), F('Aipim cozido', 80, 'g', 100, 1, true), FREE('Salada verde à vontade')] },
    { title: 'Peixe com purê', items: [F('Tilápia grelhada', 180, 'g', 200, 40), F('Purê de batata', 150, 'g', 130, 3, true), F('Feijão', 100, 'g', 75, 5, true), FREE('Salada verde à vontade'), F('Azeite', 5, 'ml', 45, 0, true)] }] },
  { id: 'lanche2', name: 'Lanche da tarde / pré-treino', time: '16:00', opts: [
    { title: 'Sanduíche de atum', items: [F('Pão integral', 2, 'fatia', 140, 6, true), F('Atum em água', 80, 'g', 90, 20), F('Requeijão light', 15, 'g', 30, 2), F('Fruta', 1, 'un', 70, 0, true)] },
    { title: 'Shake com aveia', items: [F('Whey protein', 30, 'g', 120, 24), F('Banana', 1, 'un', 90, 1, true), F('Aveia', 30, 'g', 110, 4, true)] },
    { title: 'Cuscuz com ovo', items: [F('Cuscuz de milho', 100, 'g', 115, 3, true), F('Ovos', 2, 'un', 140, 12), F('Queijo coalho', 30, 'g', 100, 7)] }] },
  { id: 'jantar', name: 'Jantar', time: '20:00', opts: [
    { title: 'Omelete com batata-doce', items: [F('Omelete de 3 ovos com tomate e cebola', 1, 'un', 210, 18), F('Muçarela', 30, 'g', 90, 7), F('Batata-doce', 120, 'g', 105, 1, true), FREE('Salada verde à vontade')] },
    { title: 'Frango com legumes', items: [F('Frango grelhado', 130, 'g', 210, 39), F('Arroz', 80, 'g', 105, 2, true), F('Legumes refogados', 150, 'g', 60, 3), FREE('Salada verde à vontade')] },
    { title: 'Crepioca de frango', items: [F('Ovo (para a crepioca)', 1, 'un', 70, 6), F('Goma de tapioca', 30, 'g', 105, 0, true), F('Frango desfiado', 100, 'g', 160, 31), FREE('Salada verde à vontade')] }] }
];
const BOTTLE = 'M9 2h6v5c3.5 1.6 5 4 5 8v27a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V15c0-4 1.5-6.4 5-8z';
const roundQty = (q, u) => u === 'g' || u === 'ml' ? Math.max(10, Math.round(q / 10) * 10) : u === 'fatia' ? Math.max(1, Math.round(q)) : Math.max(0.5, Math.round(q * 2) / 2);
function fmtQty(x) {
  if (!x.qty) return '';
  const q = x.q ?? x.qty;
  if (x.unit === 'g' || x.unit === 'ml') return `${int(q)} ${x.unit}`;
  if (x.unit === 'fatia') return `${kg(q)} fatia${q > 1 ? 's' : ''}`;
  return q === 1 ? '1 unidade' : `${kg(q)} unidades`;
}
// Cardápio do dia: a opção de cada refeição muda a cada dia; as porções de carboidrato e gordura
// se ajustam para o dia somar perto da sua meta de calorias. A proteína fica fixa.
function dayPlan(k = dayKey()) {
  const st = state.meals[k] || {};
  const doy = Math.floor(fromKey(k).getTime() / 864e5);
  const chosen = MEALS.map((m, i) => { const s = st[m.id] || {}; const opt = s.opt ?? (doy + i) % m.opts.length; return { m, opt, o: m.opts[opt], eaten: !!s.eaten }; });
  const g = goals();
  let fixed = 0, scal = 0;
  chosen.forEach(c => c.o.items.forEach(x => { if (x.scale) scal += x.kcal; else fixed += x.kcal; }));
  const f = g ? Math.min(1.8, Math.max(0.6, (g.kcal - fixed) / scal)) : 1;
  const meals = chosen.map(c => ({
    ...c,
    items: c.o.items.map(x => ({ ...x, q: x.scale ? roundQty(x.qty * f, x.unit) : x.qty })),
    kcal: Math.round(c.o.items.reduce((t, x) => t + x.kcal * (x.scale ? f : 1), 0)),
    prot: Math.round(c.o.items.reduce((t, x) => t + x.prot * (x.scale ? f : 1), 0))
  }));
  return { meals, f, kcal: meals.reduce((t, m) => t + m.kcal, 0), prot: meals.reduce((t, m) => t + m.prot, 0) };
}
function toggleMeal(k, id) {
  const p = dayPlan(k), m = p.meals.find(x => x.m.id === id);
  const st = (state.meals[k] ||= {});
  st[id] = { opt: m.opt, eaten: !m.eaten }; save();
  if (!m.eaten) toast(`${m.m.name} registrado ✓`);
}
const ffOn = k => state.fastfood.filter(f => f.date === k);
function intake(k = dayKey()) {
  const h = state.habits[k] || {}, p = dayPlan(k), eaten = p.meals.filter(m => m.eaten);
  return {
    kcal: (h.kcal || 0) + eaten.reduce((t, m) => t + m.kcal, 0) + ffOn(k).reduce((t, f) => t + f.kcal, 0),
    prot: (h.prot || 0) + eaten.reduce((t, m) => t + m.prot, 0) + ffOn(k).reduce((t, f) => t + (f.prot || 0), 0)
  };
}
function nextMealHtml(k) {
  if (k !== dayKey()) return '';
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  const p = dayPlan(k), next = p.meals.find(m => !m.eaten && hmToMin(m.m.time) + 90 >= mins);
  if (!next) return '';
  return `<div class="card meal"><div class="row between"><div class="grow"><div class="time">PRÓXIMA REFEIÇÃO · ${next.m.time}</div>
    <h3>${esc(next.m.name)}</h3><div class="small muted">${esc(next.o.title)} · ~${next.kcal} kcal · ${next.prot} g de proteína</div></div></div>
    <div class="g2" style="margin-top:12px"><button class="btn lime" data-nexteat="${next.m.id}">Comi</button><button class="btn" data-go="dieta">Ver cardápio</button></div></div>`;
}

/* fast food */
const FF_PRESETS = [['Hambúrguer + batata + refri', 1200, 40], ['Pizza (3 fatias)', 850, 35], ['Pastel + refrigerante', 700, 15],
  ['Açaí 500 ml com complementos', 700, 8], ['2 salgados + refri', 750, 15], ['Cachorro-quente', 600, 20], ['Outro', 700, 15]];
const weekStartKey = (d = new Date()) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
const ffThisWeek = () => state.fastfood.filter(f => f.date >= weekStartKey()).length;
const ffLimit = (d = new Date()) => (d.getFullYear() > 2027 || (d.getFullYear() === 2027 && d.getMonth() >= 3)) ? 1 : 2;
function firstUseKey() {
  const keys = [...state.sessions.map(s => dayKey(s.date)), ...state.body.map(b => b.date), ...Object.keys(state.habits), ...Object.keys(state.water), ...state.fastfood.map(f => f.date)];
  return keys.length ? keys.sort()[0] : dayKey();
}
function daysWithoutFF() {
  const last = state.fastfood.map(f => f.date).sort().pop();
  return Math.max(0, Math.round((fromKey(dayKey()) - fromKey(last || firstUseKey())) / 864e5));
}

/* trocas, equivalências e plano 2027 */
const SWAPS = [
  ['Hambúrguer de lanchonete + batata', '~1.200 kcal', 'Hambúrguer caseiro: pão integral, 150 g de patinho, queijo, salada e batata na airfryer', '~650 kcal · 45 g de proteína'],
  ['Pizza delivery (3 fatias)', '~850 kcal', 'Pizza de rap10 ou pão sírio com frango, tomate, orégano e muçarela', '~450 kcal · 35 g de proteína'],
  ['Pastel + refrigerante', '~700 kcal', 'Tapioca de frango com queijo + água com gás e limão', '~400 kcal · 30 g de proteína'],
  ['Açaí 500 ml com leite em pó e granola', '~700 kcal', 'Açaí 300 ml puro com banana e 1 dose de whey', '~400 kcal · 25 g de proteína'],
  ['Coxinha, esfirra, enroladinho', '~300 kcal cada', '2 ovos cozidos + 1 fruta, ou crepioca de frango', '~250 kcal · 15 a 30 g de proteína'],
  ['Batata frita', '~450 kcal a porção', 'Batata, aipim ou batata-doce na airfryer com sal e alecrim', '~200 kcal'],
  ['Refrigerante comum (lata)', '~140 kcal de açúcar', 'Água com gás e limão, chá gelado sem açúcar ou, na transição, refri zero', '0 kcal'],
  ['Biscoito recheado / salgadinho', '~250 kcal por pacotinho', 'Pipoca de panela (sem manteiga) ou fruta com pasta de amendoim', '~150 kcal']
];
const CARB_EQ = [['Arroz branco ou integral', '120 g'], ['Cuscuz de milho', '130 g'], ['Aipim (macaxeira)', '100 g'], ['Batata-doce', '170 g'],
  ['Batata inglesa', '200 g'], ['Macarrão cozido', '110 g'], ['Pão integral', '2 fatias'], ['Goma de tapioca', '40 g']];
const PROT_EQ = [['Peito de frango grelhado', '100 g'], ['Patinho ou carne magra', '100 g'], ['Tilápia ou peixe branco', '130 g'],
  ['Atum em água (escorrido)', '1 lata (120 g)'], ['Ovos', '4 unidades'], ['Whey protein', '1 dose (30 g)']];
const SHOPPING = [
  ['Proteínas', 'Peito de frango (1,5 kg), patinho moído (1 kg), tilápia (700 g), 2 dúzias de ovos, 3 latas de atum em água, queijo coalho, muçarela, iogurte natural, leite desnatado, whey'],
  ['Carboidratos', 'Arroz, feijão, flocão de milho para cuscuz, goma de tapioca, pão integral, aveia, aipim, batata-doce, batata'],
  ['Frutas e verduras', 'Banana, maçã, laranja, mamão, alface, tomate, pepino, cenoura, abobrinha, brócolis, cebola, alho, limão'],
  ['Outros', 'Azeite, castanha de caju ou amendoim, requeijão light, temperos naturais (cheiro-verde, colorau, cominho)']
];
const ROADMAP = [
  ['Jan', 'Bater a meta de água todo dia', 'Use a aba Água. Hidratação é o hábito mais fácil de começar e melhora a fome e o treino.'],
  ['Fev', 'Café da manhã com proteína', 'Ovos, frango, queijo ou iogurte todo dia de manhã. Segura a fome até o almoço.'],
  ['Mar', 'Adeus refrigerante e suco de caixinha', 'Troque por água com gás e limão. Se precisar, use refri zero só na transição.'],
  ['Abr', 'Fast food no máximo 1× por semana', 'A partir de abril o limite do app cai para 1. Escolha o dia e aproveite sem culpa.'],
  ['Mai', 'Marmitas no domingo', 'Prepare almoços da semana: frango, carne moída, arroz, feijão e legumes. Quem planeja não pede delivery.'],
  ['Jun', 'Metade do prato com vegetais', 'Em almoço e jantar: salada e legumes ocupam meio prato antes de servir o resto.'],
  ['Jul', '3 frutas por dia', 'Uma no café, uma no lanche e uma de sobremesa. Fibra, vitaminas e doce natural.'],
  ['Ago', 'Jantar em casa 5× por semana', 'Omelete, crepioca, frango com legumes: jantares de 15 minutos.'],
  ['Set', 'Doce só no fim de semana', 'Durante a semana, a sobremesa é fruta. No sábado ou domingo, um doce sem culpa.'],
  ['Out', 'Ler rótulos e cortar ultraprocessados', 'Menos embutidos, biscoito recheado e salgadinho. Se a lista tem mais de 5 nomes estranhos, deixe na prateleira.'],
  ['Nov', 'Álcool no máximo 1× por semana', 'Bebida alcoólica tem muitas calorias, abre o apetite e atrapalha o sono e o treino.'],
  ['Dez', 'Revisar o ano', 'Compare peso e cintura de janeiro e dezembro, veja o que funcionou e ajuste o plano.']
];

let dietTab = 'hoje';
function viewDiet(v) {
  setHeader('Dieta', 'Sua nutri no bolso');
  const tabs = { hoje: 'Hoje', cardapio: 'Cardápio', trocas: 'Trocas', ano: '2027' };
  v.innerHTML = `<div class="pills">${Object.entries(tabs).map(([k, l]) => `<button data-dt="${k}" class="${dietTab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="dt"></div>`;
  v.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { dietTab = b.dataset.dt; render(); });
  ({ hoje: dietToday, cardapio: dietMenu, trocas: dietSwaps, ano: dietYear })[dietTab]($('#dt'));
}

function mealCard(m, k, interactive) {
  return `<div class="card meal ${m.eaten ? 'eaten' : ''}">
    <div class="row between" style="align-items:flex-start"><div class="grow"><div class="time">${m.m.time}</div><h3>${esc(m.m.name)}</h3>
      <div class="small muted">${esc(m.o.title)}</div></div><span class="chip">${m.kcal} kcal · ${m.prot} g prot.</span></div>
    <div style="margin-top:10px">${m.items.map(x => `<div class="food"><span>${esc(x.name)}</span><span>${fmtQty(x)}</span></div>`).join('')}</div>
    ${interactive ? `<div class="g2" style="margin-top:12px"><button class="btn ${m.eaten ? '' : 'lime'}" data-eat="${m.m.id}">${m.eaten ? '✓ Comi' : 'Comi'}</button>
      <button class="btn" data-swap="${m.m.id}">Trocar (${m.opt + 1}/${m.m.opts.length})</button></div>` : ''}</div>`;
}

function dietToday(el) {
  const k = dayKey(), p = dayPlan(k), g = goals(), inn = intake(k);
  const n = ffThisWeek(), lim = ffLimit(), dwf = daysWithoutFF(), ffs = ffOn(k);
  const pct = (a, b) => Math.min(100, Math.round(a / b * 100));
  el.innerHTML = (g ? `<div class="stats">
      <div class="stat"><span>Consumido</span><b>${int(inn.kcal)}</b><em class="muted">de ${int(g.kcal)} kcal</em></div>
      <div class="stat"><span>Proteína</span><b>${int(inn.prot)}</b><em class="muted">de ${g.prot} g</em></div>
      <div class="stat"><span>Cardápio</span><b>${int(p.kcal)}</b><em class="muted">kcal planejadas</em></div></div>
      <div class="bar" style="margin:-2px 2px 14px"><span style="width:${pct(inn.kcal, g.kcal)}%;${inn.kcal > g.kcal ? 'background:var(--down)' : ''}"></span></div>`
    : `<div class="card tip-card"><div class="ex-ic">${ICON.star}</div><div><h3>Ajuste o cardápio a você</h3>
      <p class="small muted" style="margin:4px 0 12px">Preencha o perfil e eu ajusto as porções para a sua meta de calorias.</p>
      <button class="btn lime sm" data-go="perfil">Completar perfil</button></div></div>`) +
    `<div class="card"><div class="row between"><div class="grow"><h3>Fast food na semana</h3>
      <div class="small muted">Limite atual: ${lim}× por semana · ${dwf} dia${dwf === 1 ? '' : 's'} sem fast food</div></div>
      <span class="chip ${n > lim ? 'down' : n === lim ? 'keep' : 'up'}" style="font-size:14px">${n}/${lim}</span></div>
      ${n >= lim ? `<p class="small" style="margin:10px 0 0;color:var(--down)">Cota da semana usada. Na próxima vontade, abra a aba Trocas: tem versão caseira de quase tudo.</p>` : ''}
      ${ffs.length ? `<div style="margin-top:10px">${ffs.map(f => `<div class="tl"><span class="grow small">${esc(f.what)} · ~${int(f.kcal)} kcal</span><button class="btn sm ghost" data-ffdel="${f.id}" aria-label="Apagar">×</button></div>`).join('')}</div>` : ''}
      <details style="margin-top:10px"><summary class="btn sm ghost">Registrar fast food de hoje</summary>
        <div class="ffbtns">${FF_PRESETS.map((x, i) => `<button class="btn sm" data-ff="${i}">${esc(x[0])} · ~${int(x[1])}</button>`).join('')}</div>
        <p class="xs muted" style="margin:8px 2px 0">Registrar com honestidade é o que faz a meta funcionar. As calorias entram no seu total do dia.</p></details></div>
    <h2>Cardápio de hoje <small>${p.meals.filter(m => m.eaten).length}/${p.meals.length} feitas</small></h2>
    ${p.meals.map(m => mealCard(m, k, true)).join('')}
    <p class="xs muted" style="margin:4px 2px 0">Porções aproximadas, ajustadas à sua meta. Comeu algo fora do cardápio? Some em Hoje › Calorias.
      Este cardápio é educativo e não substitui a consulta com um nutricionista (CRN), principalmente se você tiver alguma condição de saúde.</p>`;

  el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  el.querySelectorAll('[data-eat]').forEach(b => b.onclick = () => { toggleMeal(k, b.dataset.eat); render(); });
  el.querySelectorAll('[data-swap]').forEach(b => b.onclick = () => {
    const m = p.meals.find(x => x.m.id === b.dataset.swap), st = (state.meals[k] ||= {});
    st[m.m.id] = { opt: (m.opt + 1) % m.m.opts.length, eaten: m.eaten }; save(); render();
  });
  el.querySelectorAll('[data-ff]').forEach(b => b.onclick = () => {
    const [what, kcal, prot] = FF_PRESETS[+b.dataset.ff];
    state.fastfood.push({ id: uid(), date: k, what, kcal, prot }); save();
    toast(ffThisWeek() > lim ? 'Registrado. Passou da cota: amanhã volta ao plano 💪' : 'Registrado. Bola pra frente!'); render();
  });
  el.querySelectorAll('[data-ffdel]').forEach(b => b.onclick = () => { state.fastfood = state.fastfood.filter(f => f.id !== b.dataset.ffdel); save(); render(); });
}

function dietMenu(el) {
  const p = dayPlan(), g = goals();
  el.innerHTML = `<div class="card"><div class="row" style="margin-bottom:10px"><div class="ex-ic" style="background:var(--lime);color:var(--lime-ink)">${ICON.chat}</div>
      <div class="grow"><h3>Como montar seu prato</h3><div class="small muted">As regras que valem para qualquer refeição</div></div></div>
      <ul class="small" style="margin:0;padding-left:18px;line-height:1.6">
        <li><b>Metade do prato</b> com salada e legumes, <b>um quarto</b> com proteína e <b>um quarto</b> com arroz, cuscuz, aipim ou batata.</li>
        <li><b>Proteína em todas as refeições:</b> ovos, frango, carne magra, peixe, queijo ou iogurte. Ela segura a fome e protege o músculo.</li>
        <li><b>5 refeições</b> com intervalo de 3 a 4 horas. Chegar faminto na refeição é o caminho do exagero e do delivery.</li>
        <li><b>Bebida é água.</b> Café e chá sem açúcar. Refrigerante, suco de caixinha e álcool ficam para ocasiões especiais.</li>
        <li><b>Fritura só na airfryer.</b> Na panela, use 1 colher de chá de azeite.</li>
        <li><b>Regra 80/20:</b> siga o plano em 80% das refeições. A refeição livre é planejada, não acidental.</li>
      </ul></div>
    <p class="small muted" style="margin:0 2px 12px">${g ? `Porções ajustadas para cerca de ${int(g.kcal)} kcal por dia.` : 'Complete o perfil para ajustar as porções à sua meta.'}
      Cada dia o app escolhe uma opção de cada refeição. Você pode trocar na aba Hoje.</p>
    ${MEALS.map(m => `<h2>${esc(m.name)} <small>${m.time}</small></h2>${m.opts.map((o, i) => {
      const fake = { m, o, opt: i, eaten: false,
        items: o.items.map(x => ({ ...x, q: x.scale ? roundQty(x.qty * p.f, x.unit) : x.qty })),
        kcal: Math.round(o.items.reduce((t, x) => t + x.kcal * (x.scale ? p.f : 1), 0)),
        prot: Math.round(o.items.reduce((t, x) => t + x.prot * (x.scale ? p.f : 1), 0)) };
      return mealCard(fake, null, false); }).join('')}`).join('')}`;
}

function dietSwaps(el) {
  el.innerHTML = `<div class="card tip-card"><div class="ex-ic">${ICON.flame}</div><p class="small" style="margin:0">Fast food não é proibido: o problema é a frequência.
      Estas trocas matam a vontade com metade das calorias e o dobro de proteína.</p></div>
    <h2>Trocas inteligentes</h2>
    <div class="card">${SWAPS.map(([a, ak, b, bk]) => `<div class="swap"><div>${esc(a)}<small>${ak}</small></div><div class="arrow">→</div><div><b>${esc(b)}</b><small>${bk}</small></div></div>`).join('')}</div>
    <h2>Equivalências de carboidrato <small>~150 kcal</small></h2>
    <div class="card" style="padding:6px 14px"><table><tbody>${CARB_EQ.map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right">${b}</td></tr>`).join('')}</tbody></table></div>
    <h2>Equivalências de proteína <small>~25 a 30 g</small></h2>
    <div class="card" style="padding:6px 14px"><table><tbody>${PROT_EQ.map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right">${b}</td></tr>`).join('')}</tbody></table></div>
    <h2>Lista de compras da semana</h2>
    <div class="card">${SHOPPING.map(([t, l]) => `<div style="margin-bottom:10px"><b class="small">${t}</b><div class="small muted">${l}</div></div>`).join('')}
      <p class="xs muted" style="margin:0">Compre no sábado e prepare marmitas no domingo: frango e carne temperados, arroz, feijão e legumes cozidos.</p></div>`;
}

function dietYear(el) {
  const now = new Date(), y = now.getFullYear(), cur = y === 2027 ? now.getMonth() : y < 2027 ? -1 : 12;
  const done = ROADMAP.filter((_, i) => state.roadmap[i]).length;
  el.innerHTML = `<div class="hero">${ICON.star.replace('<svg', '<svg class="deco"')}<div class="k">Meta 2027</div><h3>Um hábito novo por mês</h3>
      <p>Em vez de mudar tudo em janeiro e desistir em fevereiro, cada mês soma um hábito aos anteriores. Em dezembro, são 12 hábitos.</p>
      <div class="meta"><span>${done}/12 conquistados</span><span>Fast food: até 2×/sem até março, 1×/sem a partir de abril</span></div></div>
    ${cur === -1 ? `<div class="card small"><b>Dezembro é o aquecimento.</b> <span class="muted">Comece já pelo hábito de janeiro (água) para entrar em 2027 com ele pronto.</span></div>` : ''}
    <div class="card">${ROADMAP.map(([m, t, d], i) => `<div class="month ${i === cur ? 'cur' : ''} ${state.roadmap[i] ? 'done' : ''}">
      <div class="m">${m}</div><div class="grow"><b class="small">${esc(t)}</b><div class="xs muted">${esc(d)}</div></div>
      <button class="check" data-rm="${i}" aria-label="Marcar ${m} como feito">✓</button></div>`).join('')}</div>`;
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const i = +b.dataset.rm; state.roadmap[i] = !state.roadmap[i]; save(); render(); });
}

/* ---------- início ---------- */
$('#exlib').innerHTML = LIBRARY.map(n => `<option value="${esc(n)}">`).join('');
if (state.active) tab = 'ativo';
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
