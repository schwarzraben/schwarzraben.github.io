'use strict';
/* O app monta o treino: objetivo, nível, dias, foco e tempo → fichas + semana + periodização.
   Periodização em blocos (4 semanas; 6 para iniciantes). A última semana de cada bloco é mais leve
   (uma série a menos, mesma carga). Usa funções do app.js só dentro das funções. */

const GOALS = { gordura: 'Perder gordura', massa: 'Ganhar massa muscular', forca: 'Ganhar força', condicionamento: 'Condicionamento', saude: 'Saúde e bem-estar' };
const LEVELS = { ini: 'Iniciante', int: 'Intermediário', adv: 'Avançado' };
const FOCUS = { equilibrado: 'Equilibrado', bracos: 'Braços em destaque', gluteos: 'Glúteos e pernas' };
const MINUTES = { 45: '45 min', 60: '1 hora', 75: '1h15', 90: '1h30' };

// Fases por objetivo: c = repetições dos exercícios compostos, i = dos isolados, rc/ri = descanso (s)
const PH = (name, c, i, rc, ri, about) => ({ name, c, i, rc, ri, about });
const PHASES = {
  gordura: [PH('Base', [12, 15], [15, 20], 75, 45, 'Técnica, ritmo e volume. Cargas moderadas e pouco descanso.'),
    PH('Hipertrofia', [8, 12], [12, 15], 90, 60, 'Mais carga para manter e construir músculo no déficit.'),
    PH('Força', [6, 10], [10, 12], 120, 60, 'Cargas mais pesadas nos compostos. Descanse bem entre as séries.')],
  massa: [PH('Base', [10, 12], [12, 15], 90, 60, 'Adaptação e técnica com volume moderado.'),
    PH('Hipertrofia', [8, 12], [10, 15], 90, 60, 'Fase principal de crescimento: chegue perto da falha com técnica.'),
    PH('Força-hipertrofia', [6, 8], [8, 12], 150, 75, 'Mais carga nos compostos para ter força e crescer na próxima fase.')],
  forca: [PH('Base', [8, 10], [10, 12], 120, 60, 'Volume e técnica para preparar as fases pesadas.'),
    PH('Força', [5, 7], [8, 10], 180, 75, 'Cargas pesadas, poucas repetições, descanso longo.'),
    PH('Pico', [3, 5], [8, 10], 210, 75, 'As cargas mais altas do ciclo. Técnica perfeita sempre.')],
  condicionamento: [PH('Resistência', [15, 20], [15, 20], 45, 30, 'Muitas repetições e pouco descanso: fôlego e resistência.'),
    PH('Base', [12, 15], [15, 20], 60, 45, 'Equilíbrio entre força e fôlego.'),
    PH('Hipertrofia', [8, 12], [12, 15], 75, 45, 'Mais carga para ganhar músculo e proteger as articulações.')],
  saude: [PH('Base', [10, 15], [12, 15], 75, 60, 'Movimentos bem feitos, carga confortável.'),
    PH('Hipertrofia', [8, 12], [12, 15], 90, 60, 'Músculo forte é saúde: um pouco mais de carga.'),
    PH('Resistência', [15, 20], [15, 20], 60, 45, 'Mais repetições para variar o estímulo.')]
};
const blockLen = level => level === 'ini' ? 6 : 4;

function currentPhase(d = new Date()) {
  const P = state.period; if (!P) return null;
  const list = PHASES[P.goal] || PHASES.saude, len = blockLen(P.level);
  const weeks = Math.max(0, Math.floor((mondayOf(d) - fromKey(P.start)) / (7 * 864e5)));
  const block = Math.floor(weeks / len), wib = weeks % len;
  const ph = list[block % list.length];
  const daysLeft = (len - wib) * 7 - ((d.getDay() + 6) % 7);
  return { ...ph, id: String(block), block, week: wib + 1, len, leve: wib === len - 1, next: list[(block + 1) % list.length], daysLeft };
}
// Prescrição do dia para um exercício: segue a fase quando o plano foi montado pelo app.
function rx(e) {
  const ph = e.kind ? currentPhase() : null;
  if (!ph) return { sets: e.sets, repMin: e.repMin, repMax: e.repMax, rest: e.rest, inc: e.inc };
  const comp = e.kind === 'c', [a, b] = comp ? ph.c : ph.i;
  return { sets: Math.max(comp ? 2 : 1, e.sets - (ph.leve ? 1 : 0)), repMin: a, repMax: b, rest: comp ? ph.rc : ph.ri, inc: e.inc };
}

// Exercício por "função" no treino, escolhido pelo nível [iniciante, intermediário, avançado]
const SLOT = {
  squat: ['Leg press 45°', 'Agachamento livre', 'Agachamento livre'], legpress: ['Leg press 45°', 'Leg press 45°', 'Leg press 45°'],
  squat2: ['Cadeira extensora', 'Agachamento búlgaro', 'Hack machine'], lunge: ['Afundo com halteres', 'Agachamento búlgaro', 'Agachamento búlgaro'],
  quadIso: ['Cadeira extensora', 'Cadeira extensora', 'Cadeira extensora'], hinge: ['Elevação pélvica', 'Levantamento terra romeno', 'Levantamento terra romeno'],
  hinge2: ['Mesa flexora', 'Stiff', 'Levantamento terra'], hamIso: ['Mesa flexora', 'Mesa flexora', 'Cadeira flexora'],
  glute: ['Elevação pélvica', 'Elevação pélvica', 'Elevação pélvica'], gluteIso: ['Glúteo na polia', 'Glúteo na polia', 'Glúteo na polia'],
  abd: ['Cadeira abdutora', 'Cadeira abdutora', 'Cadeira abdutora'], add: ['Cadeira adutora', 'Cadeira adutora', 'Agachamento sumô'],
  calf: ['Panturrilha em pé', 'Panturrilha em pé', 'Panturrilha em pé'], calf2: ['Panturrilha sentado', 'Panturrilha sentado', 'Panturrilha sentado'],
  hpush: ['Supino reto com halteres', 'Supino reto com halteres', 'Supino reto com barra'], ipush: ['Supino inclinado com halteres', 'Supino inclinado com halteres', 'Supino inclinado com halteres'],
  chestIso: ['Peck deck', 'Crossover', 'Crossover'], vpush: ['Desenvolvimento com halteres', 'Desenvolvimento com halteres', 'Desenvolvimento militar'],
  lateral: ['Elevação lateral', 'Elevação lateral', 'Elevação lateral'], rear: ['Face pull', 'Face pull', 'Crucifixo invertido'],
  vpull: ['Puxada frontal', 'Puxada frontal', 'Barra fixa'], vpull2: ['Pulldown', 'Pulldown', 'Puxada frontal'],
  hpull: ['Remada baixa', 'Remada curvada com barra', 'Remada curvada com barra'], hpull2: ['Remada unilateral com halter', 'Remada unilateral com halter', 'Remada baixa'],
  bi: ['Rosca direta com barra', 'Rosca direta com barra', 'Rosca direta com barra'], bi2: ['Rosca martelo', 'Rosca martelo', 'Rosca martelo'], bi3: ['Rosca alternada', 'Rosca Scott', 'Rosca Scott'],
  tri: ['Tríceps corda', 'Tríceps corda', 'Tríceps corda'], tri2: ['Tríceps na polia', 'Tríceps testa', 'Tríceps testa'], tri3: ['Tríceps na polia', 'Tríceps na polia', 'Mergulho nas paralelas'],
  fore: ['Rosca inversa', 'Rosca inversa', 'Rosca inversa'], fore2: ['Rosca de punho', 'Rosca de punho', 'Rosca de punho'],
  core: ['Abdominal na polia', 'Abdominal na polia', 'Abdominal na polia'], core2: ['Pallof press na polia', 'Pallof press na polia', 'Elevação de pernas']
};
// Composto (c) ou isolado (i) e aumento de carga (kg)
const META = {
  'Agachamento livre': ['c', 5], 'Leg press 45°': ['c', 10], 'Agachamento búlgaro': ['c', 2], 'Afundo com halteres': ['c', 2], 'Hack machine': ['c', 5],
  'Levantamento terra romeno': ['c', 5], 'Levantamento terra': ['c', 5], 'Stiff': ['c', 5], 'Elevação pélvica': ['c', 5], 'Agachamento sumô': ['c', 2],
  'Supino reto com halteres': ['c', 2], 'Supino reto com barra': ['c', 2.5], 'Supino inclinado com halteres': ['c', 2], 'Desenvolvimento com halteres': ['c', 2],
  'Desenvolvimento militar': ['c', 2.5], 'Puxada frontal': ['c', 5], 'Barra fixa': ['c', 2.5], 'Pulldown': ['c', 5], 'Remada baixa': ['c', 5],
  'Remada curvada com barra': ['c', 2.5], 'Remada unilateral com halter': ['c', 2], 'Mergulho nas paralelas': ['c', 2.5]
};
const exMeta = name => META[name] || ['i', /Elevação lateral|Crucifixo invertido|Elevação frontal/.test(name) ? 1 : /Rosca|testa/.test(name) ? 2 : 2.5];

// Treinos por divisão (ordem = prioridade; o tempo disponível corta do fim)
const DAY = (name, focus, slots) => ({ name, focus, slots });
const ARMS = DAY('Braços e ombros', 'Bíceps, tríceps, antebraço e ombros', ['vpush', 'lateral', 'bi', 'tri', 'bi2', 'tri2', 'rear', 'fore', 'fore2']);
const SPLITS = {
  fb: [DAY('Corpo inteiro A', 'Agachar, empurrar e puxar', ['squat', 'hpush', 'hpull', 'hinge', 'lateral', 'core', 'bi', 'tri']),
    DAY('Corpo inteiro B', 'Quadril, ombros e costas', ['hinge', 'vpush', 'vpull', 'lunge', 'tri', 'bi2', 'calf', 'core2']),
    DAY('Corpo inteiro C', 'Variação dos movimentos', ['squat2', 'ipush', 'hpull2', 'glute', 'rear', 'core', 'bi3', 'tri3'])],
  ul: [DAY('Inferior A', 'Quadríceps e core', ['squat', 'lunge', 'quadIso', 'hamIso', 'calf', 'core']),
    DAY('Superior A', 'Peito, costas e braços', ['hpush', 'vpull', 'ipush', 'hpull2', 'lateral', 'bi', 'tri', 'fore']),
    DAY('Inferior B', 'Posterior, glúteo e core', ['hinge', 'glute', 'hamIso', 'abd', 'calf2', 'core2']),
    DAY('Superior B', 'Costas, ombros e braços', ['vpull2', 'hpull', 'vpush', 'rear', 'bi3', 'tri2', 'bi2', 'fore2'])],
  glu: [DAY('Glúteo A', 'Glúteo e posterior', ['glute', 'lunge', 'hinge2', 'abd', 'gluteIso', 'core']),
    DAY('Superior', 'Costas, ombros e braços', ['vpull', 'hpush', 'hpull', 'vpush', 'lateral', 'tri', 'bi3']),
    DAY('Pernas', 'Quadríceps e panturrilha', ['squat', 'legpress', 'quadIso', 'add', 'calf', 'core2']),
    DAY('Glúteo B', 'Glúteo, posterior e core', ['hinge', 'glute', 'hamIso', 'gluteIso', 'abd', 'core'])],
  ppl: [DAY('Empurrar', 'Peito, ombros e tríceps', ['hpush', 'ipush', 'vpush', 'lateral', 'chestIso', 'tri', 'tri2']),
    DAY('Puxar', 'Costas, bíceps e antebraço', ['vpull', 'hpull', 'hpull2', 'rear', 'bi', 'bi2', 'fore']),
    DAY('Pernas', 'Pernas completas e core', ['squat', 'hinge', 'lunge', 'quadIso', 'hamIso', 'calf', 'core'])]
};
const SLOTS_BY_DAYS = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };
const MAX_EX = { 45: 5, 60: 6, 75: 7, 90: 8 };

function chooseDays(s) {
  const n = s.days;
  if (n <= 3) return n === 2 ? SPLITS.fb.slice(0, 2) : SPLITS.fb;
  if (n === 4) return s.focus === 'gluteos' ? SPLITS.glu : SPLITS.ul;
  if (n === 5) return [...(s.focus === 'gluteos' ? SPLITS.glu : SPLITS.ul), s.focus === 'gluteos' ? DAY('Glúteo C', 'Glúteo e adutores', ['glute', 'lunge', 'gluteIso', 'add', 'abd', 'hinge2', 'core']) : s.focus === 'bracos' ? ARMS : SPLITS.fb[2]];
  const ppl = SPLITS.ppl; return [...ppl.map(d => ({ ...d, name: d.name + ' A' })), ...ppl.map(d => ({ ...d, name: d.name + ' B', slots: [d.slots[1], d.slots[0], ...d.slots.slice(2)] }))];
}
function buildPlan(s) {
  const li = { ini: 0, int: 1, adv: 2 }[s.level], days = chooseDays(s);
  const workouts = days.map(d => {
    let slots = [...d.slots];
    const upper = slots.some(x => /push|pull/.test(x));
    if (s.focus === 'bracos' && upper && !slots.includes('fore')) slots.push('fore');
    let max = MAX_EX[s.minutes] || 6; if (s.focus === 'bracos' && upper) max++;
    const names = []; for (const sl of slots) { const n = SLOT[sl][li]; if (!names.includes(n)) names.push(n); }
    const exs = names.slice(0, max).map((n, i) => {
      const [kind, inc] = exMeta(n);
      const sets = kind === 'c' ? (li === 0 ? 3 : i < 2 ? 4 : 3) : (li === 0 ? 2 : 3);
      const e = ex(n, sets, 8, 12, inc, 60); e.kind = kind; return e;
    });
    const fin = { gordura: ['Esteira inclinada · caminhada rápida', 12], condicionamento: ['Intervalado na bike · 10× (30 s forte + 60 s leve)', 15], saude: ['Caminhada ou bike leve', 10] }[s.goal];
    return wk(d.name, d.focus, fin ? fin[0] : '', fin ? fin[1] : 0, exs);
  });
  const schedule = Array.from({ length: 7 }, () => ({ kind: 'descanso' }));
  (SLOTS_BY_DAYS[s.days] || [1, 3, 5]).forEach((d, i) => { schedule[d] = { kind: 'treino', id: workouts[i % workouts.length].id }; });
  const cardioDays = { gordura: 2, condicionamento: 3, saude: 2, massa: 1, forca: 0 }[s.goal];
  let added = 0;
  for (const d of [3, 6, 2, 4]) if (added < cardioDays && schedule[d].kind === 'descanso') { schedule[d] = { kind: 'cardio', title: added ? 'Cardio livre' : 'Cardio contínuo', text: CARDIO_TEXT }; added++; }
  return { name: `${GOALS[s.goal]} · ${s.days}×/semana`, workouts, schedule };
}

/* ---------- telas ---------- */
let plannerDraft = null;
function viewPlanner(v) {
  const s = plannerDraft ||= { ...(state.setup || { goal: 'gordura', level: 'int', days: 4, focus: 'equilibrado', minutes: 60 }) };
  setHeader('Montar meu treino', 'Responda e o app monta o plano');
  const plan = buildPlan(s), ph = PHASES[s.goal];
  const opt = (key, map, cast = String) => `<div class="chips wrapc">${Object.entries(map).map(([k, l]) => `<button data-k="${key}" data-v="${k}" class="${String(s[key]) === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  v.innerHTML = `<button class="btn sm ghost" id="back" style="margin-bottom:12px">${ICON.back} Voltar</button>
    <div class="card"><h3>Objetivo</h3>${opt('goal', GOALS)}
      <h3 style="margin-top:14px">Nível</h3>${opt('level', LEVELS)}
      <h3 style="margin-top:14px">Dias de musculação por semana</h3>${opt('days', { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6' })}
      <h3 style="margin-top:14px">Foco</h3>${opt('focus', FOCUS)}
      <h3 style="margin-top:14px">Tempo por treino</h3>${opt('minutes', MINUTES)}</div>
    <h2>Periodização <small>${blockLen(s.level)} semanas por fase</small></h2>
    <div class="card">${ph.map((p, i) => `<div class="phase-row"><span class="pn">${i + 1}</span><div class="grow"><b>${p.name}</b>
      <div class="xs muted">${p.c[0]}–${p.c[1]} reps nos compostos · ${p.i[0]}–${p.i[1]} nos isolados · pausa ${p.rc}s</div><div class="xs" style="margin-top:2px">${esc(p.about)}</div></div></div>`).join('')}
      <p class="xs muted" style="margin:10px 0 0">Depois da fase ${ph.length}, o ciclo recomeça com cargas maiores. A última semana de cada fase é mais leve: uma série a menos, mesma carga, para o corpo recuperar.</p></div>
    <h2>Seu plano <small>${plan.workouts.length} fichas</small></h2>
    <div class="card"><div class="week mini">${[1, 2, 3, 4, 5, 6, 0].map(d => { const x = plan.schedule[d], w = x.kind === 'treino' ? plan.workouts.find(y => y.id === x.id) : null;
      return `<div class="day ${x.kind === 'treino' ? 'done' : x.kind === 'cardio' ? 'cardio' : ''}">${DOW[d]}<b class="xs">${w ? esc(w.name.split(' ').map(t => t[0]).join('')) : x.kind === 'cardio' ? 'Cardio' : '—'}</b></div>`; }).join('')}</div>
      ${plan.workouts.map(w => `<div class="pw"><b>${esc(w.name)}</b> <span class="xs muted">· ${esc(w.focus)}</span><div class="xs muted" style="margin-top:3px">${w.exercises.map(e => esc(e.name)).join(' · ')}</div></div>`).join('')}</div>
    <button class="btn lime block" id="usePlan">Usar este plano</button>
    <p class="xs muted center" style="margin-top:8px">Seu histórico de treinos continua salvo. As cargas que você já usa servem de ponto de partida.</p>`;
  $('#back').onclick = () => { plannerOpen = false; plannerDraft = null; render(); };
  v.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; s[k] = ['days', 'minutes'].includes(k) ? +b.dataset.v : b.dataset.v; render(); });
  $('#usePlan').onclick = () => {
    if (state.sessions.length && state.setup && !confirm('Trocar o seu plano atual por este?')) return;
    const p = buildPlan(s);
    state.workouts = p.workouts; state.schedule = p.schedule; state.planName = p.name; state.setup = { ...s };
    state.period = { start: dayKey(mondayOf(new Date())), goal: s.goal, level: s.level };
    plannerOpen = false; plannerDraft = null; save(); treinoTab = 'plano'; toast('Plano montado ✓ Fase 1 começa esta semana'); render(); scrollTo(0, 0);
  };
}
function phaseCard(compact = false) {
  const ph = currentPhase();
  if (!ph) return `<div class="card tip-card"><div class="ex-ic">${ICON.bolt}</div><div class="grow"><h3>Deixe o app montar seu treino</h3>
    <p class="small muted" style="margin:4px 0 12px">Com objetivo, nível, dias e tempo, o app cria as fichas e a periodização (fases que mudam a cada ${blockLen('int')} semanas).</p>
    <button class="btn lime sm" data-planner>Montar meu treino</button></div></div>`;
  return `<div class="card phase"><div class="row between"><div><div class="time">FASE ${ph.block + 1} · ${ph.name.toUpperCase()}</div>
      <h3>${ph.leve ? 'Semana leve 🌿' : `Semana ${ph.week} de ${ph.len}`}</h3></div><span class="chip up">${ph.c[0]}–${ph.c[1]} reps</span></div>
    <div class="phbar">${Array.from({ length: ph.len }, (_, i) => `<i class="${i < ph.week - 1 ? 'past' : i === ph.week - 1 ? 'cur' : ''} ${i === ph.len - 1 ? 'leve' : ''}"></i>`).join('')}</div>
    ${compact ? '' : `<p class="small muted" style="margin:8px 0 0">${ph.leve ? 'Esta semana: uma série a menos em cada exercício, com a mesma carga. Recuperar também faz crescer.' : esc(ph.about)}</p>`}
    <p class="xs muted" style="margin:6px 0 0">Próxima fase: <b>${ph.next.name}</b> (${ph.next.c[0]}–${ph.next.c[1]} reps) em ${ph.daysLeft} dia${ph.daysLeft === 1 ? '' : 's'}.</p></div>`;
}
