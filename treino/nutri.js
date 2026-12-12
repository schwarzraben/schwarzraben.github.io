'use strict';
/* Nutrição: refeições do dia, marmitas da semana (4 semanas), mercado do mês, fast food,
   trocas e plano 2027. Valores aproximados (tabela TACO e rótulos comuns).
   Usa funções do app.js (state, goals, save, render…) só dentro das funções. */

/* ---------- café e lanches (3 opções cada, porções que variam com a meta) ---------- */
const F = (name, qty, unit, kcal, prot, scale = false) => ({ name, qty, unit, kcal, prot, scale });
const FREE = name => ({ name, qty: 0, unit: '', kcal: 0, prot: 0, scale: false });
const SNACKS = [
  { id: 'cafe', name: 'Café da manhã', time: '07:00', opts: [
    { title: 'Cuscuz com ovos e queijo', items: [F('Cuscuz de milho', 150, 'g', 170, 4, true), F('Ovos mexidos', 3, 'un', 210, 18), F('Queijo coalho', 30, 'g', 100, 7), FREE('Café sem açúcar')] },
    { title: 'Tapioca de frango', items: [F('Goma de tapioca', 40, 'g', 140, 0, true), F('Frango desfiado', 80, 'g', 130, 25), F('Muçarela', 20, 'g', 60, 5), F('Mamão', 150, 'g', 60, 1, true), FREE('Café sem açúcar')] },
    { title: 'Pão integral com ovos', items: [F('Pão integral', 2, 'fatia', 140, 6, true), F('Ovos', 2, 'un', 140, 12), F('Banana', 1, 'un', 90, 1, true), F('Iogurte natural', 170, 'g', 110, 7)] }] },
  { id: 'lanche1', name: 'Lanche da manhã', time: '10:00', opts: [
    { title: 'Fruta com castanhas', items: [F('Fruta (maçã, pera ou laranja)', 1, 'un', 70, 0, true), F('Castanha de caju ou amendoim', 25, 'g', 150, 5, true)] },
    { title: 'Shake de whey', items: [F('Whey protein', 30, 'g', 120, 24), F('Banana', 1, 'un', 90, 1, true), F('Leite desnatado', 200, 'ml', 70, 7)] },
    { title: 'Ovos cozidos e fruta', items: [F('Ovos cozidos', 2, 'un', 140, 12), F('Fruta (maçã, pera ou laranja)', 1, 'un', 70, 0, true)] }] },
  { id: 'lanche2', name: 'Lanche da tarde / pré-treino', time: '16:00', opts: [
    { title: 'Sanduíche de atum', items: [F('Pão integral', 2, 'fatia', 140, 6, true), F('Atum em água', 80, 'g', 90, 20), F('Requeijão light', 15, 'g', 30, 2), F('Fruta (maçã, pera ou laranja)', 1, 'un', 70, 0, true)] },
    { title: 'Shake com aveia', items: [F('Whey protein', 30, 'g', 120, 24), F('Banana', 1, 'un', 90, 1, true), F('Aveia', 30, 'g', 110, 4, true)] },
    { title: 'Cuscuz com ovo', items: [F('Cuscuz de milho', 100, 'g', 115, 3, true), F('Ovos', 2, 'un', 140, 12), F('Queijo coalho', 30, 'g', 100, 7)] }] }
];

/* ---------- marmitas: 4 semanas, 2 receitas por semana (5 de almoço + 5 de jantar) ---------- */
// mistura: proteína/100 g cozida, kcal/100 g cozida, rendimento (cozido ÷ cru)
const MISTURA = {
  frango: { name: 'Peito de frango', p: 32, kcal: 165, y: 0.75 },
  patinho: { name: 'Patinho moído', p: 27, kcal: 220, y: 0.75 },
  tilapia: { name: 'Filé de tilápia', p: 26, kcal: 128, y: 0.8 },
  musculo: { name: 'Músculo bovino em cubos', p: 30, kcal: 210, y: 0.65 }
};
// carboidrato: kcal/100 g cozido, proteína/100 g, cru = cozido × fator
const CARBO = {
  arroz: { name: 'Arroz', cooked: 'Arroz', kcal: 130, p: 2.5, raw: 1 / 2.7 },
  arroz_int: { name: 'Arroz integral', cooked: 'Arroz integral', kcal: 124, p: 2.6, raw: 1 / 2.5 },
  macarrao_int: { name: 'Macarrão integral', cooked: 'Macarrão integral', kcal: 124, p: 5, raw: 1 / 2.2 },
  aipim: { name: 'Aipim (macaxeira)', cooked: 'Purê / aipim cozido', kcal: 125, p: 0.6, raw: 1.15 },
  batata_doce: { name: 'Batata-doce', cooked: 'Batata-doce', kcal: 86, p: 0.6, raw: 1.15 }
};
const M = (name, mistura, carbo, feijao, veg, extras, steps) => ({ name, mistura, carbo, feijao, veg, extras, steps });
const MARMITAS = [
  { week: 'Semana 1', A: M('Frango grelhado, arroz, feijão e legumes', 'frango', 'arroz', true, ['Cenoura', 'Abobrinha', 'Brócolis'], [],
      ['Tempere o frango com alho, limão, sal e colorau. Grelhe em frigideira antiaderente com 1 fio de azeite.', 'Cozinhe o arroz e o feijão (panela de pressão: 25 min após pegar pressão).', 'Cozinhe os legumes no vapor por 6 a 8 minutos: ficam firmes e verdes.', 'Monte as 5 marmitas e deixe esfriar destampadas antes de fechar.']),
    B: M('Carne moída com abóbora e arroz integral', 'patinho', 'arroz_int', false, ['Abóbora cabotiá', 'Cebola e tomate'], [],
      ['Refogue cebola e alho, junte o patinho e deixe dourar sem mexer muito.', 'Acrescente tomate picado e a abóbora em cubos, tampe e cozinhe 12 min.', 'Arroz integral: 1 xícara de arroz para 2,5 de água, 35 a 40 min.', 'Divida em 5 marmitas.']) },
  { week: 'Semana 2', A: M('Strogonoff fit de frango, arroz e brócolis', 'frango', 'arroz', false, ['Brócolis', 'Cebola e cogumelo'], [['Creme de leite light', 30, 'g', 40], ['Extrato de tomate', 20, 'g', 15]],
      ['Corte o frango em cubos, tempere e doure na panela.', 'Junte cebola, cogumelo e o extrato de tomate. Desligue o fogo e misture o creme de leite light.', 'Arroz branco normal e brócolis no vapor.', 'Monte as 5 marmitas.']),
    B: M('Escondidinho de aipim com carne moída', 'patinho', 'aipim', false, ['Vagem', 'Cebola e tomate'], [['Queijo muçarela (gratinar)', 15, 'g', 45]],
      ['Cozinhe o aipim até desmanchar e amasse com um pouco da água do cozimento (sem manteiga).', 'Refogue o patinho com cebola, alho e tomate.', 'Na marmita: carne embaixo, purê por cima e uma camada fina de muçarela.', 'Vagem cozida no vapor ao lado.']) },
  { week: 'Semana 3', A: M('Frango desfiado, purê de batata-doce, feijão e vagem', 'frango', 'batata_doce', true, ['Vagem', 'Cenoura'], [],
      ['Cozinhe o frango na pressão por 15 min com cebola, alho e louro. Desfie e refogue com tomate.', 'Cozinhe a batata-doce e amasse com sal e um pouco de leite desnatado.', 'Feijão e legumes como na semana 1.', 'Monte as 5 marmitas.']),
    B: M('Peixe assado, arroz e legumes', 'tilapia', 'arroz', false, ['Abobrinha', 'Tomate e cebola', 'Pimentão'], [],
      ['Tempere a tilápia com limão, alho, sal e cheiro-verde.', 'Asse a 200 °C por 20 min sobre rodelas de tomate, cebola e pimentão.', 'Abobrinha grelhada ou no vapor. Arroz normal.', 'Peixe dura menos: congele as marmitas de quinta e sexta.']) },
  { week: 'Semana 4', A: M('Carne de panela, arroz, feijão e cenoura', 'musculo', 'arroz', true, ['Cenoura', 'Chuchu'], [],
      ['Doure o músculo em cubos na pressão, junte cebola, alho, tomate e água até cobrir.', 'Cozinhe 35 min na pressão. Junte cenoura e chuchu nos últimos 8 min.', 'Arroz e feijão normais.', 'Monte as 5 marmitas com um pouco do caldo.']),
    B: M('Frango ao molho de tomate com macarrão integral', 'frango', 'macarrao_int', false, ['Abobrinha', 'Espinafre'], [['Molho de tomate caseiro', 60, 'g', 25]],
      ['Doure o frango em cubos e junte molho de tomate caseiro (tomate, cebola, alho, manjericão).', 'Cozinhe o macarrão integral al dente (fica melhor ao requentar).', 'Refogue abobrinha e espinafre com alho.', 'Monte as 5 marmitas.']) }
];
const VEG_G = 130, FEIJAO_G = 100, OIL_ML = 5;
const r10 = x => Math.max(10, Math.round(x / 10) * 10);

// Porção de uma marmita para a pessoa: proteína ≈ 27% da meta do dia, calorias ≈ 28% da meta.
function marmitaPortion(rec, g) {
  const mi = MISTURA[rec.mistura], ca = CARBO[rec.carbo];
  const protTarget = g.prot * 0.27, kcalTarget = g.kcal * 0.28;
  const mistG = r10(Math.max(80, protTarget / mi.p * 100));
  const extrasK = rec.extras.reduce((t, e) => t + e[3], 0);
  const fixedK = mistG * mi.kcal / 100 + (rec.feijao ? 76 : 0) + 35 + OIL_ML * 9 + extrasK;
  const carbG = r10(Math.min(320, Math.max(60, (kcalTarget - fixedK) / ca.kcal * 100)));
  const kcal = Math.round(fixedK + carbG * ca.kcal / 100);
  const prot = Math.round(mistG * mi.p / 100 + carbG * ca.p / 100 + (rec.feijao ? 5 : 0) + 2);
  const items = [[`${mi.name} (cozido)`, mistG, 'g'], [ca.cooked, carbG, 'g']];
  if (rec.feijao) items.push(['Feijão', FEIJAO_G, 'g']);
  items.push([rec.veg.join(', '), VEG_G, 'g']);
  rec.extras.forEach(e => items.push([e[0], e[1], e[2]]));
  // ingredientes crus para comprar (por marmita)
  const raw = [[rec.mistura, mi.name, mistG / mi.y, 'g', 'mistura'], [rec.carbo, ca.name, carbG * ca.raw, 'g', 'carbo']];
  if (rec.feijao) raw.push(['feijao', 'Feijão', FEIJAO_G / 2.5, 'g', 'carbo']);
  rec.veg.forEach(v => raw.push(['veg:' + v, v, VEG_G * 1.1 / rec.veg.length, 'g', 'hort']));
  rec.extras.forEach(e => raw.push(['x:' + e[0], e[0], e[1], e[2], 'outros']));
  raw.push(['azeite', 'Azeite', OIL_ML, 'ml', 'outros'], ['cebola', 'Cebola', 0.25, 'un', 'hort'], ['alho', 'Alho (dentes)', 1, 'un', 'hort']);
  return { items, kcal, prot, raw };
}
function marmitaWeekIdx(d = new Date()) {
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return Math.floor((mon.getDate() - 1) / 7) % 4;
}
const goalsOrDefault = () => goals() || { kcal: 2000, prot: 120, water: 2500, tdee: 2500 };

/* ---------- plano do dia ---------- */
const roundQty = (q, u) => u === 'g' || u === 'ml' ? Math.max(10, Math.round(q / 10) * 10) : u === 'fatia' ? Math.max(1, Math.round(q)) : Math.max(0.5, Math.round(q * 2) / 2);
function fmtQty(x) {
  if (!x.qty) return '';
  const q = x.q ?? x.qty;
  if (x.unit === 'g' || x.unit === 'ml') return `${int(q)} ${x.unit}`;
  if (x.unit === 'fatia') return `${kg(q)} fatia${q > 1 ? 's' : ''}`;
  return q === 1 ? '1 unidade' : `${kg(q)} unidades`;
}
function dayPlan(k = dayKey()) {
  const st = state.meals[k] || {}, g = goalsOrDefault(), d = fromKey(k);
  const doy = Math.floor(d.getTime() / 864e5);
  const week = MARMITAS[marmitaWeekIdx(d)];
  const lunch = marmitaPortion(week.A, g), dinner = marmitaPortion(week.B, g);
  const snacks = SNACKS.map((m, i) => { const s = st[m.id] || {}; const opt = s.opt ?? (doy + i) % m.opts.length; return { m, opt, o: m.opts[opt], eaten: !!s.eaten }; });
  let fixed = 0, scal = 0;
  snacks.forEach(c => c.o.items.forEach(x => { if (x.scale) scal += x.kcal; else fixed += x.kcal; }));
  const f = Math.min(1.8, Math.max(0.6, (g.kcal - lunch.kcal - dinner.kcal - fixed) / scal));
  const snackMeals = snacks.map(c => ({
    ...c, kind: 'snack',
    items: c.o.items.map(x => ({ ...x, q: x.scale ? roundQty(x.qty * f, x.unit) : x.qty })),
    kcal: Math.round(c.o.items.reduce((t, x) => t + x.kcal * (x.scale ? f : 1), 0)),
    prot: Math.round(c.o.items.reduce((t, x) => t + x.prot * (x.scale ? f : 1), 0))
  }));
  const weekend = d.getDay() === 0 || d.getDay() === 6;
  const mk = (id, name, time, rec, por) => ({
    kind: 'marmita', m: { id, name, time }, o: { title: rec.name }, opt: 0, eaten: !!st[id]?.eaten, weekend,
    items: por.items.map(([n, q, u]) => ({ name: n, qty: q, q, unit: u })), kcal: por.kcal, prot: por.prot
  });
  const meals = [snackMeals[0], snackMeals[1], mk('almoco', 'Almoço', '12:30', week.A, lunch), snackMeals[2], mk('jantar', 'Jantar', '20:00', week.B, dinner)];
  return { meals, f, week, kcal: meals.reduce((t, m) => t + m.kcal, 0), prot: meals.reduce((t, m) => t + m.prot, 0) };
}
function toggleMeal(k, id) {
  const m = dayPlan(k).meals.find(x => x.m.id === id);
  const st = (state.meals[k] ||= {});
  st[id] = { opt: m.opt, eaten: !m.eaten }; save();
  if (!m.eaten) toast(`${m.m.name} registrado ✓`);
}
const ffOn = k => state.fastfood.filter(f => f.date === k);
function intake(k = dayKey()) {
  const h = state.habits[k] || {}, eaten = dayPlan(k).meals.filter(m => m.eaten);
  return {
    kcal: (h.kcal || 0) + eaten.reduce((t, m) => t + m.kcal, 0) + ffOn(k).reduce((t, f) => t + f.kcal, 0),
    prot: (h.prot || 0) + eaten.reduce((t, m) => t + m.prot, 0) + ffOn(k).reduce((t, f) => t + (f.prot || 0), 0)
  };
}
function nextMealHtml(k) {
  if (k !== dayKey()) return '';
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  const next = dayPlan(k).meals.find(m => !m.eaten && hmToMin(m.m.time) + 90 >= mins);
  if (!next) return '';
  return `<div class="card meal"><div class="time">PRÓXIMA REFEIÇÃO · ${next.m.time}</div>
    <h3>${esc(next.m.name)}</h3><div class="small muted">${esc(next.o.title)} · ~${next.kcal} kcal · ${next.prot} g de proteína</div>
    <div class="g2" style="margin-top:12px"><button class="btn lime" data-nexteat="${next.m.id}">Comi</button><button class="btn" data-go="dieta">Ver cardápio</button></div></div>`;
}

/* ---------- fast food ---------- */
const FF_PRESETS = [['Hambúrguer + batata + refri', 1200, 40], ['Pizza (3 fatias)', 850, 35], ['Pastel + refrigerante', 700, 15],
  ['Açaí 500 ml com complementos', 700, 8], ['2 salgados + refri', 750, 15], ['Cachorro-quente', 600, 20], ['Outro', 700, 15]];
const weekStartKey = (d = new Date()) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
const ffThisWeek = () => state.fastfood.filter(f => f.date >= weekStartKey()).length;
const ffLimit = (d = new Date()) => (d.getFullYear() > 2027 || (d.getFullYear() === 2027 && d.getMonth() >= 3)) ? 1 : 2;
function firstUseKey() {
  const keys = [...state.sessions.map(s => dayKey(s.date)), ...state.body.map(b => b.date), ...Object.keys(state.habits), ...Object.keys(state.water), ...state.fastfood.map(f => f.date), ...Object.keys(state.checkins)];
  return keys.length ? keys.sort()[0] : dayKey();
}
function daysWithoutFF() {
  const last = state.fastfood.map(f => f.date).sort().pop();
  return Math.max(0, Math.round((fromKey(dayKey()) - fromKey(last || firstUseKey())) / 864e5));
}

/* ---------- mercado do mês ---------- */
// Converte cada item do café/lanches no produto que se compra.
const BUY = {
  'Cuscuz de milho': ['flocao', 'Flocão de milho', 1 / 2.2, 'g', 'carbo'],
  'Ovos mexidos': ['ovos', 'Ovos', 1, 'un', 'mistura'], 'Ovos': ['ovos', 'Ovos', 1, 'un', 'mistura'], 'Ovos cozidos': ['ovos', 'Ovos', 1, 'un', 'mistura'],
  'Queijo coalho': ['queijo', 'Queijo coalho', 1, 'g', 'lat'], 'Muçarela': ['mucarela', 'Muçarela', 1, 'g', 'lat'],
  'Goma de tapioca': ['goma', 'Goma de tapioca', 1, 'g', 'carbo'], 'Frango desfiado': ['frango', 'Peito de frango', 1 / 0.75, 'g', 'mistura'],
  'Mamão': ['mamao', 'Mamão', 1.3, 'g', 'frutas'], 'Pão integral': ['pao', 'Pão integral', 1, 'fatia', 'carbo'],
  'Banana': ['banana', 'Banana', 1, 'un', 'frutas'], 'Iogurte natural': ['iogurte', 'Iogurte natural', 1, 'g', 'lat'],
  'Fruta (maçã, pera ou laranja)': ['fruta', 'Maçã, pera ou laranja', 1, 'un', 'frutas'], 'Castanha de caju ou amendoim': ['castanha', 'Castanha de caju ou amendoim', 1, 'g', 'outros'],
  'Whey protein': ['whey', 'Whey protein', 1, 'g', 'outros'], 'Leite desnatado': ['leite', 'Leite desnatado', 1, 'ml', 'lat'],
  'Aveia': ['aveia', 'Aveia em flocos', 1, 'g', 'carbo'], 'Atum em água': ['atum', 'Atum em água (lata)', 1, 'g', 'mistura'],
  'Requeijão light': ['requeijao', 'Requeijão light', 1, 'g', 'lat'], 'Café sem açúcar': null
};
// Como cada produto aparece na lista: [tamanho da embalagem, nome da embalagem] ou kg/unidades.
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const PACK = {
  ovos: q => pl(Math.ceil(q / 12), 'dúzia', 'dúzias'), pao: q => pl(Math.ceil(q / 18), 'pacote', 'pacotes'), iogurte: q => pl(Math.ceil(q / 170), 'pote de 170 g', 'potes de 170 g'),
  leite: q => `${Math.ceil(q / 1000)} L`, atum: q => pl(Math.ceil(q / 120), 'lata', 'latas'), requeijao: q => pl(Math.ceil(q / 200), 'pote de 200 g', 'potes de 200 g'),
  flocao: q => pl(Math.ceil(q / 500), 'pacote de 500 g', 'pacotes de 500 g'), goma: q => pl(Math.ceil(q / 500), 'pacote de 500 g', 'pacotes de 500 g'), aveia: q => pl(Math.ceil(q / 500), 'pacote de 500 g', 'pacotes de 500 g'),
  arroz: q => `${Math.ceil(q / 1000)} kg`, arroz_int: q => `${Math.ceil(q / 1000)} kg`, feijao: q => `${Math.ceil(q / 1000)} kg`,
  macarrao_int: q => pl(Math.ceil(q / 500), 'pacote de 500 g', 'pacotes de 500 g'), azeite: q => pl(Math.ceil(q / 500), 'garrafa de 500 ml', 'garrafas de 500 ml'),
  cebola: q => pl(Math.ceil(q), 'unidade', 'unidades'), alho: q => pl(Math.ceil(q / 10), 'cabeça', 'cabeças'), banana: q => pl(Math.ceil(q), 'unidade', 'unidades'), fruta: q => pl(Math.ceil(q), 'unidade', 'unidades'),
  whey: q => `${int(Math.ceil(q / 50) * 50)} g (pote de 900 g dura ${Math.round(900 / (q / 30))} dias)`,
  'x:Creme de leite light': q => pl(Math.ceil(q / 200), 'caixinha de 200 g', 'caixinhas de 200 g'), 'x:Extrato de tomate': q => pl(Math.ceil(q / 300), 'sachê de 300 g', 'sachês de 300 g')
};
const fmtKg = g => g >= 1000 ? `${kg(Math.ceil(g / 100) / 10)} kg` : `${int(Math.ceil(g / 50) * 50)} g`;
const MARKET_CATS = { mistura: 'Mistura (proteínas)', carbo: 'Carboidratos e grãos', hort: 'Hortifrúti', frutas: 'Frutas', lat: 'Laticínios', outros: 'Outros' };
const MISTURA_KEYS = ['frango', 'patinho', 'tilapia', 'musculo'];

function monthMarket(d = new Date()) {
  const g = goalsOrDefault(), y = d.getFullYear(), mo = d.getMonth(), days = new Date(y, mo + 1, 0).getDate();
  const items = {};
  const add = (key, name, qty, unit, cat) => { const it = (items[key] ||= { key, name, qty: 0, unit, cat }); it.qty += qty; };
  // marmitas: 4 semanas × (5 almoços + 5 jantares)
  MARMITAS.forEach(w => ['A', 'B'].forEach(s => marmitaPortion(w[s], g).raw.forEach(([key, name, q, unit, cat]) => add(key, name, q * 5, unit, cat))));
  // café e lanches de todos os dias do mês (com a mesma rotação do app)
  for (let day = 1; day <= days; day++) {
    const k = dayKey(new Date(y, mo, day));
    dayPlan(k).meals.filter(m => m.kind === 'snack').forEach(m => m.items.forEach(x => {
      const b = BUY[x.name]; if (!b) return; add(b[0], b[1], (x.q ?? x.qty) * b[2], b[3], b[4]);
    }));
  }
  add('cafe', 'Café em pó', 1, 'pacote', 'outros');
  // margem de 10% em frescos
  Object.values(items).forEach(it => { if (['mistura', 'hort', 'frutas'].includes(it.cat)) it.qty *= 1.1; });
  const show = it => PACK[it.key] ? PACK[it.key](it.qty) : it.unit === 'g' ? fmtKg(it.qty) : it.unit === 'ml' ? `${int(Math.ceil(it.qty / 100) * 100)} ml` : it.unit === 'pacote' ? '1 pacote de 500 g' : `${Math.ceil(it.qty)} ${it.unit}`;
  const list = Object.values(items).map(it => ({ ...it, label: show(it) }));
  const misturaKg = MISTURA_KEYS.reduce((t, k2) => t + (items[k2]?.qty || 0), 0) / 1000;
  return { list, misturaKg, days, marmitas: 40, ovos: Math.ceil((items.ovos?.qty || 0) / 12) };
}

/* ---------- trocas, equivalências e plano 2027 ---------- */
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
const ROADMAP = [
  ['Jan', 'Bater a meta de água todo dia', 'Use a aba Água. Hidratação é o hábito mais fácil de começar e melhora a fome e o treino.'],
  ['Fev', 'Café da manhã com proteína', 'Ovos, frango, queijo ou iogurte todo dia de manhã. Segura a fome até o almoço.'],
  ['Mar', 'Adeus refrigerante e suco de caixinha', 'Troque por água com gás e limão. Se precisar, use refri zero só na transição.'],
  ['Abr', 'Fast food no máximo 1× por semana', 'A partir de abril o limite do app cai para 1. Escolha o dia e aproveite sem culpa.'],
  ['Mai', 'Marmitas todo domingo', 'Siga a aba Marmitas: 10 marmitas por semana. Quem tem marmita pronta não pede delivery.'],
  ['Jun', 'Metade do prato com vegetais', 'Em almoço e jantar: salada e legumes ocupam meio prato antes de servir o resto.'],
  ['Jul', '3 frutas por dia', 'Uma no café, uma no lanche e uma de sobremesa. Fibra, vitaminas e doce natural.'],
  ['Ago', 'Mercado com lista', 'Use a aba Mercado e compre só o que está nela. Não vá ao mercado com fome.'],
  ['Set', 'Doce só no fim de semana', 'Durante a semana, a sobremesa é fruta. No sábado ou domingo, um doce sem culpa.'],
  ['Out', 'Ler rótulos e cortar ultraprocessados', 'Menos embutidos, biscoito recheado e salgadinho. Se a lista tem mais de 5 nomes estranhos, deixe na prateleira.'],
  ['Nov', 'Álcool no máximo 1× por semana', 'Bebida alcoólica tem muitas calorias, abre o apetite e atrapalha o sono e o treino.'],
  ['Dez', 'Revisar o ano', 'Compare peso e cintura de janeiro e dezembro, veja o que funcionou e ajuste o plano.']
];

/* ---------- telas ---------- */
let dietTab = 'hoje', marmitaWeek = null;
function viewDiet(v) {
  setHeader('Dieta', 'Sua nutricionista no bolso');
  const tabs = { hoje: 'Hoje', marmitas: 'Marmitas', mercado: 'Mercado', trocas: 'Trocas', ano: '2027' };
  v.innerHTML = `<div class="pills">${Object.entries(tabs).map(([k, l]) => `<button data-dt="${k}" class="${dietTab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="dt"></div>`;
  v.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { dietTab = b.dataset.dt; render(); });
  ({ hoje: dietToday, marmitas: dietMarmitas, mercado: dietMarket, trocas: dietSwaps, ano: dietYear })[dietTab]($('#dt'));
}
const profileCta = () => goals() ? '' : `<div class="card tip-card"><div class="ex-ic">${ICON.star}</div><div><h3>Personalize as porções</h3>
  <p class="small muted" style="margin:4px 0 12px">Preencha sexo, idade, altura e peso no seu perfil. Enquanto isso, uso 2.000 kcal e 120 g de proteína.</p>
  <button class="btn lime sm" data-goedit>Completar perfil</button></div></div>`;
function bindCta(el) { el.querySelectorAll('[data-goedit]').forEach(b => b.onclick = () => { openEditProfile(); }); }

function mealCard(m, interactive) {
  return `<div class="card meal ${m.eaten ? 'eaten' : ''}">
    <div class="row between" style="align-items:flex-start"><div class="grow"><div class="time">${m.m.time}${m.kind === 'marmita' ? (m.weekend ? ' · FEITO NA HORA' : ' · MARMITA') : ''}</div><h3>${esc(m.m.name)}</h3>
      <div class="small muted">${esc(m.o.title)}</div></div><span class="chip">${m.kcal} kcal · ${m.prot} g prot.</span></div>
    <div style="margin-top:10px">${m.items.map(x => `<div class="food"><span>${esc(x.name)}</span><span>${fmtQty(x)}</span></div>`).join('')}</div>
    ${interactive ? `<div class="g2" style="margin-top:12px"><button class="btn ${m.eaten ? '' : 'lime'}" data-eat="${m.m.id}">${m.eaten ? '✓ Comi' : 'Comi'}</button>
      ${m.kind === 'snack' ? `<button class="btn" data-swap="${m.m.id}">Trocar (${m.opt + 1}/${m.m.opts.length})</button>` : `<button class="btn" data-dt2="marmitas">Ver receita</button>`}</div>` : ''}</div>`;
}

function dietToday(el) {
  const k = dayKey(), p = dayPlan(k), g = goalsOrDefault(), inn = intake(k);
  const n = ffThisWeek(), lim = ffLimit(), dwf = daysWithoutFF(), ffs = ffOn(k);
  el.innerHTML = profileCta() + `<div class="stats">
      <div class="stat"><span>Comido hoje</span><b>${int(inn.kcal)}</b><em class="muted">de ${int(g.kcal)} kcal</em></div>
      <div class="stat"><span>Proteína</span><b>${int(inn.prot)}</b><em class="muted">de ${g.prot} g</em></div>
      <div class="stat"><span>Fast food</span><b>${n}/${lim}</b><em class="${n > lim ? 'neg' : 'muted'}">na semana</em></div></div>
    <div class="bar" style="margin:-2px 2px 16px"><span style="width:${Math.min(100, inn.kcal / g.kcal * 100)}%;${inn.kcal > g.kcal ? 'background:var(--down)' : ''}"></span></div>
    <h2>Refeições de hoje <small>${p.meals.filter(m => m.eaten).length}/5 feitas</small></h2>
    ${p.meals.map(m => mealCard(m, true)).join('')}
    <div class="card"><div class="row between"><div class="grow"><h3>Fast food</h3>
      <div class="small muted">Limite: ${lim}× por semana · ${dwf} dia${dwf === 1 ? '' : 's'} sem fast food</div></div></div>
      ${ffs.map(f => `<div class="tl"><span class="grow small">${esc(f.what)} · ~${int(f.kcal)} kcal</span><button class="btn sm ghost" data-ffdel="${f.id}" aria-label="Apagar">×</button></div>`).join('')}
      <details style="margin-top:10px"><summary class="btn sm ghost">Registrar fast food de hoje</summary>
        <div class="ffbtns">${FF_PRESETS.map((x, i) => `<button class="btn sm" data-ff="${i}">${esc(x[0])} · ~${int(x[1])}</button>`).join('')}</div></details></div>
    <p class="xs muted" style="margin:4px 2px 0">Porções aproximadas e ajustadas à sua meta. Este plano é educativo e não substitui a consulta com um nutricionista (CRN).</p>`;
  bindCta(el);
  el.querySelectorAll('[data-eat]').forEach(b => b.onclick = () => { toggleMeal(k, b.dataset.eat); render(); });
  el.querySelectorAll('[data-dt2]').forEach(b => b.onclick = () => { dietTab = 'marmitas'; render(); });
  el.querySelectorAll('[data-swap]').forEach(b => b.onclick = () => {
    const m = p.meals.find(x => x.m.id === b.dataset.swap), st = (state.meals[k] ||= {});
    st[m.m.id] = { opt: (m.opt + 1) % m.m.opts.length, eaten: m.eaten }; save(); render();
  });
  el.querySelectorAll('[data-ff]').forEach(b => b.onclick = () => {
    const [what, kcal, prot] = FF_PRESETS[+b.dataset.ff];
    state.fastfood.push({ id: uid(), date: k, what, kcal, prot }); save();
    toast(ffThisWeek() > lim ? 'Registrado. Passou da cota: amanhã volta ao plano 💪' : 'Registrado.'); render();
  });
  el.querySelectorAll('[data-ffdel]').forEach(b => b.onclick = () => { state.fastfood = state.fastfood.filter(f => f.id !== b.dataset.ffdel); save(); render(); });
}

function dietMarmitas(el) {
  const g = goalsOrDefault(), cur = marmitaWeekIdx();
  if (marmitaWeek == null) marmitaWeek = cur;
  const w = MARMITAS[marmitaWeek];
  const recipe = (rec, label) => {
    const p = marmitaPortion(rec, g);
    const raw5 = p.raw.filter(r => !['cebola', 'alho', 'azeite'].includes(r[0]));
    return `<div class="card meal"><div class="time">${label}</div><h3>${esc(rec.name)}</h3>
      <div class="row wrap" style="gap:6px;margin:8px 0 4px"><span class="chip up">${p.kcal} kcal</span><span class="chip up">${p.prot} g de proteína</span><span class="chip">5 marmitas</span></div>
      <h4 class="sub">Cada marmita (pesado cozido)</h4>
      ${p.items.map(([n, q, u]) => `<div class="food"><span>${esc(n)}</span><span>${int(q)} ${u}</span></div>`).join('')}
      <h4 class="sub">Para cozinhar as 5 (cru)</h4>
      ${raw5.map(([, n, q, u]) => `<div class="food"><span>${esc(n)}</span><span>${u === 'g' ? fmtKg(q * 5) : `${int(q * 5)} ${u}`}</span></div>`).join('')}
      <div class="food wrapr"><span>Temperos</span><span>1 cebola e meia, 5 dentes de alho e 25 ml de azeite</span></div>
      <h4 class="sub">Modo de preparo</h4><ol class="notes">${rec.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
  };
  el.innerHTML = profileCta() + `<div class="pills" style="background:var(--s1)">${MARMITAS.map((x, i) => `<button data-wk="${i}" class="${i === marmitaWeek ? 'on' : ''}">${i + 1}${i === cur ? ' · atual' : ''}</button>`).join('')}</div>
    <div class="card tip-card"><div class="ex-ic">${ICON.calendar}</div><div class="small"><b>Domingo é dia de marmita.</b> <span class="muted">Cozinhe as duas receitas da semana: 5 marmitas de almoço e 5 de jantar (segunda a sexta).
      As porções foram calculadas para ${int(g.kcal)} kcal e ${g.prot} g de proteína por dia.</span></div></div>
    ${recipe(w.A, `${w.week.toUpperCase()} · ALMOÇO (SEG A SEX)`)}${recipe(w.B, `${w.week.toUpperCase()} · JANTAR (SEG A SEX)`)}
    <div class="card small"><b>Como guardar com segurança</b><ul class="notes muted" style="margin-top:6px">
      <li>Deixe esfriar destampado por até 1 hora e leve à geladeira.</li>
      <li>Na geladeira duram até 3 dias: congele as de quinta e sexta e passe para a geladeira na noite anterior.</li>
      <li>Salada crua vai à parte, montada na hora.</li></ul></div>`;
  bindCta(el);
  el.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { marmitaWeek = +b.dataset.wk; render(); });
}

function dietMarket(el) {
  const now = new Date(), mk = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`, mm = monthMarket(now);
  const done = (state.market[mk] ||= {});
  const misturas = mm.list.filter(i => MISTURA_KEYS.includes(i.key));
  const monthName = now.toLocaleDateString('pt-BR', { month: 'long' });
  const bought = mm.list.filter(i => done[i.key]).length;
  el.innerHTML = profileCta() + `<div class="hero">${ICON.cart.replace('<svg', '<svg class="deco"')}<div class="k">Mercado de ${monthName}</div>
      <h3>${kg(Math.ceil(mm.misturaKg * 10) / 10)} kg de mistura</h3>
      <p>${misturas.map(i => `${esc(i.name)}: ${i.label}`).join(' · ')} · Ovos: ${mm.ovos} dúzias</p>
      <div class="meta"><span>${mm.marmitas} marmitas</span><span>Café e lanches de ${mm.days} dias</span><span>${bought}/${mm.list.length} itens comprados</span></div></div>
    ${Object.entries(MARKET_CATS).map(([cat, title]) => {
      const its = mm.list.filter(i => i.cat === cat).sort((a, b) => a.name.localeCompare(b.name));
      if (!its.length) return '';
      return `<h2>${title}</h2><div class="card">${its.map(i => `<label class="buy ${done[i.key] ? 'done' : ''}">
        <input type="checkbox" data-buy="${esc(i.key)}" ${done[i.key] ? 'checked' : ''}><span class="grow">${esc(i.name)}</span><b>${i.label}</b></label>`).join('')}</div>`;
    }).join('')}
    <div class="card small muted">A lista cobre as marmitas de segunda a sexta das 4 semanas e o café da manhã e os lanches de todos os dias do mês, com 10% de margem nos frescos.
      Almoço e jantar de sábado e domingo ficam por conta da casa (ou da refeição livre). Compre carnes e peixe em 2 vezes (início e meio do mês) para manter tudo fresco.</div>`;
  bindCta(el);
  el.querySelectorAll('[data-buy]').forEach(c => c.onchange = () => { done[c.dataset.buy] = c.checked; save(); render(); });
}

function dietSwaps(el) {
  el.innerHTML = `<div class="card tip-card"><div class="ex-ic">${ICON.flame}</div><p class="small" style="margin:0">Fast food não é proibido: o problema é a frequência.
      Estas trocas matam a vontade com metade das calorias e o dobro de proteína.</p></div>
    <h2>Trocas inteligentes</h2>
    <div class="card">${SWAPS.map(([a, ak, b, bk]) => `<div class="swap"><div>${esc(a)}<small>${ak}</small></div><div class="arrow">→</div><div><b>${esc(b)}</b><small>${bk}</small></div></div>`).join('')}</div>
    <h2>Equivalências de carboidrato <small>~150 kcal</small></h2>
    <div class="card" style="padding:6px 14px"><table><tbody>${CARB_EQ.map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right">${b}</td></tr>`).join('')}</tbody></table></div>
    <h2>Equivalências de proteína <small>~25 a 30 g</small></h2>
    <div class="card" style="padding:6px 14px"><table><tbody>${PROT_EQ.map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right">${b}</td></tr>`).join('')}</tbody></table></div>`;
}

function dietYear(el) {
  const now = new Date(), y = now.getFullYear(), cur = y === 2027 ? now.getMonth() : y < 2027 ? -1 : 12;
  const done = ROADMAP.filter((_, i) => state.roadmap[i]).length;
  el.innerHTML = `<div class="hero">${ICON.star.replace('<svg', '<svg class="deco"')}<div class="k">Meta 2027</div><h3>Um hábito novo por mês</h3>
      <p>Cada mês soma um hábito aos anteriores. Em dezembro, são 12 hábitos.</p>
      <div class="meta"><span>${done}/12 conquistados</span><span>Fast food: até 2×/sem até março, 1×/sem a partir de abril</span></div></div>
    ${cur === -1 ? `<div class="card small"><b>Dezembro é o aquecimento.</b> <span class="muted">Comece já pelo hábito de janeiro (água).</span></div>` : ''}
    <div class="card">${ROADMAP.map(([m, t, d], i) => `<div class="month ${i === cur ? 'cur' : ''} ${state.roadmap[i] ? 'done' : ''}">
      <div class="m">${m}</div><div class="grow"><b class="small">${esc(t)}</b><div class="xs muted">${esc(d)}</div></div>
      <button class="check" data-rm="${i}" aria-label="Marcar ${m} como feito">✓</button></div>`).join('')}</div>`;
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const i = +b.dataset.rm; state.roadmap[i] = !state.roadmap[i]; save(); render(); });
}
