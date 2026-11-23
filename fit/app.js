'use strict';
/* =========================================================
   Pulso · app de fitness e saúde (PWA, dados ficam no aparelho)
   ========================================================= */

/* ---------- utilidades */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = (n, d = 0) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const std = a => { const m = avg(a); return Math.sqrt(avg(a.map(x => (x - m) ** 2))); };
const median = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const DAY = 864e5;
const dayKey = d => { const z = new Date(d); return z.getFullYear() + '-' + String(z.getMonth() + 1).padStart(2, '0') + '-' + String(z.getDate()).padStart(2, '0'); };
const today = () => dayKey(Date.now());
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0'); };
const pace = secPerKm => (!isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) ? '--:--' : Math.floor(secPerKm / 60) + ':' + String(Math.round(secPerKm % 60)).padStart(2, '0');
const dShort = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
const tShort = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function movAvg(v, w) { // média móvel centrada (soma prefixada)
  const n = v.length, out = new Array(n), p = new Float64Array(n + 1), h = Math.floor(w / 2);
  for (let i = 0; i < n; i++) p[i + 1] = p[i] + v[i];
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - h), b = Math.min(n, i + h + 1); out[i] = (p[b] - p[a]) / (b - a); }
  return out;
}
const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
let actx;
function beep(f = 880, d = .18) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.2, actx.currentTime); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + d); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + d); } catch (e) { } }

/* ---------- ícones */
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  heart: '<path d="M12 20.5s-7.6-4.6-9.4-9.4C1.3 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.9 3.6 4.6 7.1-1.8 4.8-9.4 9.4-9.4 9.4z"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6z"/><path d="M8 12h2l1.5-3 2 6 1.5-3h1"/>',
  pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 5 2 7 2 7H4s2-2 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M8 5h3v14H8zM14 5h3v14h-3z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  bt: '<path d="m7 7 10 10-5 5V2l5 5L7 17"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  foot: '<path d="M8.5 3C6.6 3 5.5 5.2 5.5 8c0 2.4.9 4 1 5.5h4c.1-1.5 1-3.1 1-5.5 0-2.8-1.1-5-3-5z"/><path d="M6.6 16.5h3.8"/><path d="M15.5 7c-1.9 0-3 2.2-3 5 0 2.4.9 4 1 5.5h4c.1-1.5 1-3.1 1-5.5 0-2.8-1.1-5-3-5z"/><path d="M13.6 20.5h3.8"/>',
  flame: '<path d="M12 3c.8 3.6 6 5.7 6 11a6 6 0 0 1-12 0c0-3 1.6-4.4 2.2-7 1.6 1 2.6 2.7 2.8 4.6C12 9.6 12.4 6.3 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  dumb: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16"/>',
  arrow: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
  alert: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  up: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  run: '<circle cx="14.5" cy="4.5" r="2"/><path d="M5 21l4-6 3.5 2.5V22M8 11l2.5-3.5 4 1.5 2.5 3.5H20M10.5 7.5l2.5 6.5"/>',
  walk: '<circle cx="13" cy="4.5" r="2"/><path d="M9 21l2.5-6.5L14 17v4M10 9l3-1.5 2 4 2.5 1.5M13 7.5l-1.5 7"/><path d="M10 9l-2 4"/>',
  lungs: '<path d="M12 4v8M12 12c-1 1-2 1.5-3 1.5M12 12c1 1 2 1.5 3 1.5"/><path d="M8.5 7C5 7 3 13 3 17c0 2.5 2 3.5 4 3 2.5-.6 3-2.5 3-5V9a2 2 0 0 0-1.5-2zM15.5 7C19 7 21 13 21 17c0 2.5-2 3.5-4 3-2.5-.6-3-2.5-3-5V9a2 2 0 0 1 1.5-2z"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
const icf = n => ic(n, 'f');

/* ---------- armazenamento */
const KEY = 'pulso:v1';
const DEF = { profile: { name: '', age: 30, weight: 75, height: 175, sex: 'm', stepGoal: 8000, start: null }, days: {}, hr: [], breath: [], sessions: [], active: null, ui: { breathTab: 'guia', pattern: 'caixa', bmin: 3, hrCtx: 'repouso', stepsWanted: false } };
const clone = o => JSON.parse(JSON.stringify(o));
function load() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && typeof r === 'object') return Object.assign(clone(DEF), r, { profile: Object.assign(clone(DEF.profile), r.profile), ui: Object.assign(clone(DEF.ui), r.ui) });
  } catch (e) { }
  return clone(DEF);
}
let S = load();
let saveT;
function save() { clearTimeout(saveT); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Não foi possível salvar no aparelho'); } }
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 900); }
function day(k = today()) { return S.days[k] || (S.days[k] = { steps: 0, dist: 0, kcal: 0, activeMin: 0, breathMin: 0 }); }
function markStart() { if (!S.profile.start) S.profile.start = Date.now(); }
const stride = cad => (S.profile.height / 100) * (cad > 145 ? 0.65 : 0.415);
const maxHR = () => Math.round(208 - 0.7 * S.profile.age);
const zoneOf = b => { const p = b / maxHR(); return p < .6 ? 1 : p < .7 ? 2 : p < .8 ? 3 : p < .9 ? 4 : 5; };
const ZONES = [['Z1', 'Recuperação', .5, .6], ['Z2', 'Base aeróbica', .6, .7], ['Z3', 'Aeróbico', .7, .8], ['Z4', 'Limiar', .8, .9], ['Z5', 'Máximo', .9, 1]];

/* ---------- toast + modal */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.classList.add('on'); }
function closeModal() { const m = $('#modal'); m.classList.remove('on'); m.innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------- tela ligada */
const Wake = {
  l: null,
  async on() { try { if (!this.l && navigator.wakeLock) { this.l = await navigator.wakeLock.request('screen'); this.l.addEventListener('release', () => { this.l = null; }); } } catch (e) { } },
  off() { try { this.l && this.l.release(); } catch (e) { } this.l = null; },
  sync() { (Steps.on || S.active || BG.run) ? this.on() : this.off(); }
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Wake.sync(); else save(); });

/* ---------- sensor de movimento (permissão iOS) */
async function motionPermission() {
  if (typeof DeviceMotionEvent === 'undefined') throw new Error('Este aparelho não tem sensor de movimento disponível no navegador.');
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    const r = await DeviceMotionEvent.requestPermission();
    if (r !== 'granted') throw new Error('Permissão de movimento negada. Ative em Ajustes > Safari > Movimento e orientação.');
  }
}

/* =========================================================
   CONTADOR DE PASSOS (acelerômetro)
   ========================================================= */
const Steps = {
  on: false, g: 9.81, s: 0, above: false, last: 0, pending: 0, walking: false, times: [], lastEvt: 0, minKey: '', minSteps: 0,
  async start() {
    await motionPermission();
    if (this.on) return;
    this.on = true; this.lastEvt = 0; this.startedAt = Date.now();
    window.addEventListener('devicemotion', this.onMotion);
    S.ui.stepsWanted = true; markStart(); save(); Wake.sync();
    setTimeout(() => { if (this.on && !this.lastEvt) toast('Sensor sem leitura. Use no celular para contar passos.'); }, 3500);
  },
  stop(user = true) {
    window.removeEventListener('devicemotion', this.onMotion);
    this.on = false; this.walking = false; this.pending = 0;
    if (user) { S.ui.stepsWanted = false; save(); }
    Wake.sync();
  },
  onMotion(e) {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
    const t = performance.now(), Sx = Steps; Sx.lastEvt = t;
    const m = Math.hypot(a.x, a.y, a.z);
    Sx.g = Sx.g * 0.95 + m * 0.05;           // estimativa da gravidade
    Sx.s = Sx.s * 0.6 + (m - Sx.g) * 0.4;     // sinal dinâmico suavizado
    if (!Sx.above && Sx.s > 1.15) { Sx.above = true; Sx.cand(t); }
    else if (Sx.above && Sx.s < 0.25) Sx.above = false;
  },
  cand(t) {
    const dt = t - this.last;
    if (dt < 260) return;                       // rápido demais para ser passo
    this.last = t;
    if (dt > 2000) { this.walking = false; this.pending = 1; return; }
    if (!this.walking) { this.pending++; if (this.pending >= 4) { this.walking = true; this.add(this.pending); this.pending = 0; } return; }
    this.add(1);
  },
  cadence() { const n = this.times.length; if (n < 4) return 0; const span = (this.times[n - 1] - this.times[0]) / 60000; return span > 0 && Date.now() - this.times[n - 1] < 4000 ? Math.round((n - 1) / span) : 0; },
  add(n) {
    const now = Date.now(); for (let i = 0; i < n; i++) this.times.push(now); if (this.times.length > 16) this.times.splice(0, this.times.length - 16);
    const cad = this.cadence(), d = day(), w = S.profile.weight;
    const st = stride(cad);
    d.steps += n; d.dist += n * st; d.kcal += n * w * 0.00057 * (cad > 145 ? 1.6 : 1);
    const mk = String(Math.floor(now / 60000));
    if (mk !== this.minKey) { if (this.minSteps >= 60) d.activeMin++; this.minKey = mk; this.minSteps = 0; }
    this.minSteps += n;
    const A = S.active;
    if (A && A.running && A.type !== 'academia') { A.steps += n; A.stepDist += n * st; }
    saveSoon();
  }
};

/* =========================================================
   GPS (corrida / caminhada)
   ========================================================= */
const R = 6371000, rad = x => x * Math.PI / 180;
const hav = (a, b) => { const dLa = rad(b[0] - a[0]), dLo = rad(b[1] - a[1]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const Geo = {
  id: null, last: null, acc: null, err: '', marks: [],
  start() {
    if (!navigator.geolocation) { this.err = 'GPS indisponível'; return; }
    this.stop(); this.last = null; this.err = '';
    this.id = navigator.geolocation.watchPosition(p => this.onPos(p), e => { this.err = e.code === 1 ? 'Permissão de localização negada' : 'Procurando sinal de GPS'; }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  },
  stop() { if (this.id != null) navigator.geolocation.clearWatch(this.id); this.id = null; },
  onPos(p) {
    const A = S.active; this.acc = p.coords.accuracy; this.err = '';
    if (!A || !A.running || A.type === 'academia') return;
    if (p.coords.accuracy > 35) return;
    const pt = [p.coords.latitude, p.coords.longitude, p.timestamp];
    if (this.last) {
      const d = hav(this.last, pt), dt = (pt[2] - this.last[2]) / 1000;
      if (dt <= 0 || d < 3) return;                // ruído parado
      if (d / dt > 11) { this.last = pt; return; } // salto impossível
      A.dist += d;
      this.marks.push([Date.now(), A.dist]); if (this.marks.length > 120) this.marks.shift();
    }
    this.last = pt;
    A.route.push([+pt[0].toFixed(6), +pt[1].toFixed(6)]);
    saveSoon();
  },
  curPace() { // pace dos últimos ~30 s
    const m = this.marks, n = m.length; if (n < 2 || Date.now() - m[n - 1][0] > 15000) return NaN;
    let j = n - 1; while (j > 0 && m[n - 1][0] - m[j][0] < 30000) j--;
    const dd = m[n - 1][1] - m[j][1], dt = (m[n - 1][0] - m[j][0]) / 1000;
    return dd > 5 ? dt / (dd / 1000) : NaN;
  }
};

/* =========================================================
   FREQUÊNCIA CARDÍACA · Bluetooth (cinta / relógio)
   ========================================================= */
const HR = {
  dev: null, bpm: null, at: 0, rr: [], name: '',
  supported: () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice),
  live() { return this.bpm && Date.now() - this.at < 6000 ? this.bpm : null; },
  async connect() {
    if (!this.supported()) throw new Error('Bluetooth não suportado aqui. Use o Chrome no Android ou computador.');
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
    const srv = await (await dev.gatt.connect()).getPrimaryService('heart_rate');
    const ch = await srv.getCharacteristic('heart_rate_measurement');
    await ch.startNotifications();
    ch.addEventListener('characteristicvaluechanged', e => this.parse(e.target.value));
    dev.addEventListener('gattserverdisconnected', () => { this.dev = null; this.bpm = null; toast('Sensor cardíaco desconectado'); render(); });
    this.dev = dev; this.name = dev.name || 'Sensor';
  },
  disconnect() { try { this.dev && this.dev.gatt.disconnect(); } catch (e) { } this.dev = null; this.bpm = null; },
  parse(v) {
    const f = v.getUint8(0); let o = 1;
    const bpm = f & 1 ? v.getUint16(o, true) : v.getUint8(o); o += f & 1 ? 2 : 1;
    if (f & 8) o += 2;
    if (f & 16) for (; o + 1 < v.byteLength; o += 2) { this.rr.push(v.getUint16(o, true) / 1024); if (this.rr.length > 120) this.rr.shift(); }
    if (bpm > 25 && bpm < 240) { this.bpm = bpm; this.at = Date.now(); }
  },
  rrStats() { const r = this.rr.filter(x => x > .3 && x < 1.6); if (r.length < 20) return null; const d = r.slice(1).map((x, i) => (x - r[i]) * 1000); return { cv: std(r) / avg(r), rmssd: Math.sqrt(avg(d.map(x => x * x))) }; }
};

/* =========================================================
   FREQUÊNCIA CARDÍACA · câmera (fotopletismografia)
   ========================================================= */
const PPG = {
  state: 'idle', stream: null, track: null, samples: [], raf: 0, bpm: null, msg: '', prog: 0, torch: false, result: null, t0: 0,
  NEED: 20000,
  async start() {
    this.result = null; this.bpm = null; this.samples = []; this.prog = 0; this.msg = 'Abrindo câmera…';
    this.state = 'run'; render();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } }, audio: false });
    } catch (e) { this.state = 'idle'; this.msg = ''; render(); toast('Sem acesso à câmera. Libere a permissão e tente de novo.'); return; }
    const v = $('#ppgv'); v.srcObject = this.stream; try { await v.play(); } catch (e) { }
    this.track = this.stream.getVideoTracks()[0];
    try { await this.track.applyConstraints({ advanced: [{ torch: true }] }); this.torch = true; } catch (e) { this.torch = false; }
    this.c = document.createElement('canvas'); this.c.width = 32; this.c.height = 32; this.cx = this.c.getContext('2d', { willReadFrequently: true });
    this.t0 = performance.now(); this.loop();
  },
  stop() {
    cancelAnimationFrame(this.raf);
    try { this.track && this.track.applyConstraints({ advanced: [{ torch: false }] }); } catch (e) { }
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null; this.track = null; $('#ppgv').srcObject = null;
  },
  cancel() { this.stop(); this.state = 'idle'; this.msg = ''; render(); },
  loop() {
    if (this.state !== 'run') return;
    const v = $('#ppgv');
    if (v.readyState >= 2) {
      this.cx.drawImage(v, 0, 0, 32, 32);
      const d = this.cx.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4; r /= n; g /= n; b /= n;
      const t = performance.now();
      const finger = r > 60 && r > g * 1.5 && r > b * 1.5;
      if (!finger) {
        if (this.samples.length) this.samples = [];
        this.msg = this.torch ? 'Cubra a câmera traseira e o flash com a ponta do dedo' : 'Cubra a câmera traseira com o dedo, perto de uma luz forte';
        this.bpm = null; this.prog = 0;
      } else {
        this.samples.push([t, r]);
        const span = t - this.samples[0][0];
        this.prog = clamp(span / this.NEED, 0, 1);
        this.msg = span < 4000 ? 'Detectando pulso… fique parado' : 'Medindo… não pressione forte';
        if (this.samples.length % 15 === 0 && span > 6000) { const res = ppgCompute(this.samples.slice(-Math.round(this.samples.length * Math.min(1, 9000 / span)))); if (res) this.bpm = Math.round(res.bpm); }
        if (span >= this.NEED) return this.finish();
      }
      if (t - this.t0 > 60000) { this.cancel(); toast('Não consegui um sinal estável. Tente de novo.'); return; }
      drawWave(this.samples.slice(-150).map(s => s[1]));
    }
    this.raf = requestAnimationFrame(() => this.loop());
  },
  finish() {
    const res = ppgCompute(this.samples); this.stop();
    if (!res || res.q === 'baixa') { this.state = 'idle'; render(); toast('Sinal fraco. Apoie o dedo de leve, sem mexer, e repita.'); return; }
    this.result = { t: Date.now(), bpm: Math.round(res.bpm), src: 'câmera', ctx: S.ui.hrCtx, cv: +res.cv.toFixed(3), rmssd: Math.round(res.rmssd), q: res.q };
    this.state = 'done'; vibrate(80); render();
  }
};
function ppgCompute(samples) {
  const n = samples.length; if (n < 60) return null;
  const span = (samples[n - 1][0] - samples[0][0]) / 1000, fps = (n - 1) / span; if (fps < 8) return null;
  const v = samples.map(s => s[1]);
  const ma = movAvg(v, Math.max(3, Math.round(fps * 0.8)));
  const d = movAvg(v.map((x, i) => -(x - ma[i])), Math.max(1, Math.round(fps / 10)));
  const sd = std(d), half = Math.max(1, Math.round(fps * 0.2)), peaks = [];
  for (let i = half; i < n - half; i++) {
    if (d[i] <= 0.3 * sd) continue;
    let mx = true; for (let j = i - half; j <= i + half; j++) if (d[j] > d[i]) { mx = false; break; }
    if (!mx) continue;
    const t = samples[i][0], L = peaks[peaks.length - 1];
    if (L && t - L.t < 330) { if (d[i] > L.v) peaks[peaks.length - 1] = { t, v: d[i] }; } else peaks.push({ t, v: d[i] });
  }
  const ibi = peaks.slice(1).map((p, i) => (p.t - peaks[i].t) / 1000).filter(x => x > .3 && x < 1.5);
  if (ibi.length < 5) return null;
  const med = median(ibi), good = ibi.filter(x => Math.abs(x - med) / med < .25);
  const ratio = good.length / ibi.length;
  const diffs = ibi.slice(1).map((x, i) => (x - ibi[i]) * 1000);
  return { bpm: 60 / avg(good), cv: std(ibi) / avg(ibi), rmssd: Math.sqrt(avg(diffs.map(x => x * x))), q: ratio > .8 ? 'boa' : ratio > .6 ? 'média' : 'baixa' };
}
function drawWave(vals) {
  const c = $('#wave'); if (!c) return;
  const w = c.width = c.clientWidth * 2, h = c.height = c.clientHeight * 2, x = c.getContext('2d');
  x.clearRect(0, 0, w, h); if (vals.length < 3) return;
  const ma = movAvg(vals, 15), d = vals.map((v, i) => -(v - ma[i])), mn = Math.min(...d), mx = Math.max(...d), rg = mx - mn || 1;
  x.strokeStyle = '#0A0A0B'; x.lineWidth = 4; x.lineJoin = 'round'; x.beginPath();
  d.forEach((v, i) => { const px = i / (d.length - 1) * w, py = h - 8 - (v - mn) / rg * (h - 16); i ? x.lineTo(px, py) : x.moveTo(px, py); });
  x.stroke();
}

/* =========================================================
   RESPIRAÇÃO · guiada + medição
   ========================================================= */
const PATTERNS = {
  caixa: { n: 'Caixa · foco', d: 'Inspire 4 · segure 4 · expire 4 · segure 4', ph: [['Inspire', 4, 1], ['Segure', 4, 1], ['Expire', 4, .55], ['Segure', 4, .55]] },
  relax: { n: '4-7-8 · relaxar', d: 'Ótima antes de dormir', ph: [['Inspire', 4, 1], ['Segure', 7, 1], ['Expire', 8, .55]] },
  coer: { n: 'Coerência', d: '≈5,5 respirações/min, equilibra o coração', ph: [['Inspire', 5.5, 1], ['Expire', 5.5, .55]] },
  recup: { n: 'Pós-treino', d: 'Expiração longa baixa a frequência cardíaca', ph: [['Inspire', 3, 1], ['Expire', 6, .55]] },
};
const BG = {
  run: false, start: 0, end: 0, i: 0, phEnd: 0, to: 0,
  begin() { this.run = true; this.start = Date.now(); this.end = this.start + S.ui.bmin * 60000; this.i = -1; markStart(); Wake.sync(); render(); this.next(); },
  next() {
    if (!this.run) return;
    if (Date.now() >= this.end) return this.finish(true);
    const ph = PATTERNS[S.ui.pattern].ph; this.i = (this.i + 1) % ph.length;
    const [lab, sec, sc] = ph[this.i]; this.phEnd = Date.now() + sec * 1000;
    const c = $('#bc'); if (c) { c.style.transitionDuration = sec + 's'; c.style.transform = `scale(${sc})`; $('#bcl').textContent = lab; }
    vibrate(30); this.to = setTimeout(() => this.next(), sec * 1000);
  },
  finish(done) {
    clearTimeout(this.to); const min = (Math.min(Date.now(), this.end) - this.start) / 60000; this.run = false; Wake.sync();
    if (min >= .5) { day().breathMin += min; save(); toast(`${fmt(min, 1)} min de respiração registrados`); }
    if (done) { beep(660, .3); vibrate([60, 60, 60]); }
    render();
  }
};
const BM = { // medição de frequência respiratória
  mode: null, taps: [], samples: [], t0: 0, dur: 60000, res: null, timer: 0,
  async startSensor() {
    try { await motionPermission(); } catch (e) { toast(e.message); return; }
    this.reset(); this.mode = 'sensor'; this.t0 = Date.now(); window.addEventListener('devicemotion', this.onM); Wake.on(); render();
    this.timer = setTimeout(() => this.finish(), this.dur);
  },
  startTap() { this.reset(); this.mode = 'tap'; this.t0 = 0; render(); },
  tap() { const t = Date.now(); if (!this.t0) { this.t0 = t; this.timer = setTimeout(() => this.finish(), this.dur); } this.taps.push(t); vibrate(15); },
  onM(e) { const a = e.accelerationIncludingGravity; if (a && a.x != null) BM.samples.push([Date.now(), a.x, a.y, a.z]); },
  reset() { clearTimeout(this.timer); window.removeEventListener('devicemotion', this.onM); this.taps = []; this.samples = []; this.res = null; this.t0 = 0; },
  cancel() { this.reset(); this.mode = null; Wake.sync(); render(); },
  finish() {
    let rpm = null;
    if (this.mode === 'tap') { const t = this.taps; if (t.length >= 3) rpm = (t.length - 1) / ((t[t.length - 1] - t[0]) / 60000); }
    else rpm = breathCompute(this.samples);
    window.removeEventListener('devicemotion', this.onM); Wake.sync();
    if (!rpm || rpm < 3 || rpm > 60) { this.mode = null; render(); toast('Não deu para calcular. Tente de novo, bem parado.'); return; }
    this.res = { t: Date.now(), rpm: Math.round(rpm * 10) / 10, m: this.mode === 'tap' ? 'toque' : 'sensor', ctx: 'repouso' };
    this.mode = 'done'; vibrate(80); render();
  }
};
function breathCompute(s) {
  const n = s.length; if (n < 200) return null;
  const span = (s[n - 1][0] - s[0][0]) / 1000, fps = (n - 1) / span;
  let best = null;
  for (const k of [1, 2, 3]) {
    const sm = movAvg(s.map(r => r[k]), Math.round(fps * .8)), base = movAvg(sm, Math.round(fps * 8));
    const d = sm.map((x, i) => x - base[i]), lo = Math.round(fps * 4), hi = n - lo;
    const seg = d.slice(lo, hi), sd = std(seg);
    if (!best || sd > best.sd) best = { seg, sd, t: s.slice(lo, hi).map(r => r[0]) };
  }
  if (!best || best.sd < 0.004) return null;
  const th = .35 * best.sd, ev = []; let armed = false;
  best.seg.forEach((v, i) => { if (v < -th) armed = true; else if (armed && v > th) { armed = false; const t = best.t[i]; if (!ev.length || t - ev[ev.length - 1] > 1500) ev.push(t); } });
  if (ev.length < 3) return null;
  return (ev.length - 1) / ((ev[ev.length - 1] - ev[0]) / 60000);
}

/* =========================================================
   SESSÕES DE TREINO
   ========================================================= */
const EXS = ['Supino reto', 'Supino inclinado', 'Agachamento livre', 'Leg press', 'Levantamento terra', 'Stiff', 'Cadeira extensora', 'Mesa flexora', 'Puxada frontal', 'Remada curvada', 'Remada baixa', 'Desenvolvimento', 'Elevação lateral', 'Rosca direta', 'Tríceps pulley', 'Panturrilha', 'Afundo', 'Prancha (s)', 'Abdominal'];
const TYPES = { corrida: { n: 'Corrida', ic: 'run' }, caminhada: { n: 'Caminhada', ic: 'walk' }, academia: { n: 'Academia', ic: 'dumb' } };
function elapsed(A = S.active) { return A ? A.acc + (A.running ? Date.now() - A.resumed : 0) : 0; }
function sessDist(A) { return A.dist > 30 ? A.dist : A.stepDist; }
async function startSession(type) {
  if (S.active) { location.hash = '#treino'; return; }
  S.active = { id: Date.now().toString(36), type, start: Date.now(), acc: 0, resumed: Date.now(), running: true, dist: 0, stepDist: 0, steps: 0, route: [], hr: [], ex: [], rest: 0 };
  markStart(); save();
  if (type !== 'academia') {
    Geo.marks = []; Geo.start();
    try { await Steps.start(); } catch (e) { toast('Sem sensor de passos: distância só pelo GPS'); }
  }
  Wake.sync(); location.hash = '#treino'; render();
}
function togglePause() {
  const A = S.active; if (!A) return;
  if (A.running) { A.acc += Date.now() - A.resumed; A.running = false; }
  else { A.resumed = Date.now(); A.running = true; Geo.last = null; }
  save(); render();
}
function finishSession() {
  const A = S.active; if (!A) return;
  if (A.running) { A.acc += Date.now() - A.resumed; A.running = false; }
  const dur = A.acc, w = S.profile.weight, hrs = A.hr.map(h => h[1]);
  const s = { id: A.id, type: A.type, start: A.start, end: Date.now(), dur, avgHR: hrs.length ? Math.round(avg(hrs)) : null, maxHR: hrs.length ? Math.max(...hrs) : null };
  if (A.type === 'academia') {
    s.ex = A.ex.map(e => ({ n: e.n, sets: e.sets.filter(x => x.ok && +x.r > 0).map(x => ({ r: +x.r, kg: +x.kg || 0 })) })).filter(e => e.sets.length);
    s.vol = s.ex.reduce((t, e) => t + e.sets.reduce((u, x) => u + x.r * x.kg, 0), 0);
    s.kcal = Math.round(5 * w * dur / 3600000);
    if (dur < 60000 && !s.ex.length) { S.active = null; save(); render(); toast('Treino descartado (muito curto)'); return; }
    const prs = s.ex.filter(e => { const best = Math.max(...e.sets.map(x => x.kg)); const prev = bestKg(e.n); return best > 0 && prev != null && best > prev; });
    if (prs.length) setTimeout(() => toast('Novo recorde: ' + prs.map(e => e.n).join(', ')), 600);
    day().activeMin += Math.round(dur / 60000);
  } else {
    const dist = sessDist(A);
    s.dist = Math.round(dist); s.steps = A.steps; s.gps = A.dist > 30;
    s.pace = dist > 50 ? (dur / 1000) / (dist / 1000) : null;
    s.cad = A.steps && dur > 60000 ? Math.round(A.steps / (dur / 60000)) : null;
    s.kcal = Math.round(w * (dist / 1000) * (A.type === 'corrida' ? 1.03 : 0.55));
    s.route = simplify(A.route, 400);
    if (dur < 60000 && dist < 100) { S.active = null; Geo.stop(); save(); render(); toast('Treino descartado (muito curto)'); return; }
    Geo.stop(); if (!S.ui.stepsWanted) Steps.stop(false);
  }
  S.sessions.push(s); S.active = null; save(); Wake.sync(); vibrate([80, 60, 80]);
  location.hash = '#treino'; render(); showSession(s.id);
}
function discardSession() { if (!S.active) return; if (S.active.type !== 'academia') { Geo.stop(); if (!S.ui.stepsWanted) Steps.stop(false); } S.active = null; save(); Wake.sync(); render(); }
function simplify(r, max) { if (r.length <= max) return r; const k = r.length / max, o = []; for (let i = 0; i < max; i++) o.push(r[Math.floor(i * k)]); o.push(r[r.length - 1]); return o; }
function bestKg(name) { let b = null; S.sessions.forEach(s => (s.ex || []).forEach(e => { if (e.n === name) e.sets.forEach(x => { if (b == null || x.kg > b) b = x.kg; }); })); return b; }
function lastEx(name) { for (let i = S.sessions.length - 1; i >= 0; i--) { const e = (S.sessions[i].ex || []).find(e => e.n === name); if (e) return e; } return null; }
let restT = 0;
function startRest(sec) { S.active.rest = Date.now() + sec * 1000; save(); clearTimeout(restT); restT = setTimeout(() => { beep(880, .25); setTimeout(() => beep(1100, .3), 300); vibrate([200, 100, 200]); toast('Descanso acabou · próxima série'); if (S.active) { S.active.rest = 0; save(); } render(); }, sec * 1000); render(); }

/* =========================================================
   ANÁLISE DE SAÚDE (regras, não é diagnóstico)
   ========================================================= */
function analyze() {
  const p = S.profile, A = [], now = Date.now(), mx = maxHR();
  const add = (lv, icn, t, x) => A.push({ lv, ic: icn, t, x });
  const s7 = S.sessions.filter(s => now - s.start < 7 * DAY);
  const athletic = s7.length >= 4;
  const rest = S.hr.filter(h => h.ctx === 'repouso');
  const lr = rest[rest.length - 1];
  if (lr) {
    const b = lr.bpm;
    if (b > 100) add('alerta', 'heart', 'Frequência em repouso alta', `Última medição em repouso: ${b} bpm (normal: 60–100). Pode ser estresse, cafeína, desidratação, febre ou pouco sono. Sente 5 min e meça de novo. Se continuar acima de 100, procure um médico.`);
    else if (b > 90) add('atencao', 'heart', 'Frequência em repouso no limite', `${b} bpm em repouso. Está dentro do normal, mas alto para quem treina. Hidratação, sono e menos cafeína costumam ajudar.`);
    else if (b < 40) add('alerta', 'heart', 'Frequência em repouso muito baixa', `${b} bpm. Se tiver tontura, desmaio, falta de ar ou cansaço fora do comum, procure atendimento médico.`);
    else if (b < 50 && !athletic) add('atencao', 'heart', 'Frequência em repouso baixa', `${b} bpm. Comum em quem treina muito, mas fique atento a tontura ou fraqueza. Confirme com nova medição.`);
    else add('ok', 'heart', 'Frequência em repouso normal', `${b} bpm na última medição em repouso.`);
  }
  if (rest.length >= 6) {
    const l3 = avg(rest.slice(-3).map(h => h.bpm)), base = avg(rest.slice(-17, -3).map(h => h.bpm));
    if (l3 - base >= 7) add('atencao', 'pulse', 'Frequência de repouso subindo', `Suas últimas medições estão ${Math.round(l3 - base)} bpm acima da sua média (${Math.round(base)} bpm). Costuma indicar cansaço acumulado, estresse, sono ruim ou começo de gripe. Faça um dia leve.`);
    else if (base - l3 >= 4 && S.sessions.length >= 6) add('ok', 'pulse', 'Condicionamento melhorando', `Seu coração em repouso está ${Math.round(base - l3)} bpm mais baixo que sua média. Sinal de evolução aeróbica.`);
  }
  const irr = S.hr.filter(h => now - h.t < 14 * DAY && h.cv != null && h.cv > .14 && h.q !== 'baixa');
  if (irr.length) add(irr.length >= 2 ? 'alerta' : 'atencao', 'pulse', 'Ritmo cardíaco irregular detectado', `${irr.length} medição(ões) nos últimos 14 dias com intervalos entre batimentos muito variáveis. Pode ser movimento durante a medição, mas se repetir, especialmente com palpitação, falta de ar ou tontura, peça um eletrocardiograma a um médico.`);
  const over = S.sessions.filter(s => now - s.start < 14 * DAY && s.maxHR && s.maxHR > mx);
  if (over.length) add('atencao', 'bolt', 'Frequência acima do máximo estimado', `Em ${over.length} treino(s) você passou de ${mx} bpm (seu máximo estimado pela idade). Se sentir dor no peito ou mal-estar, pare. Para treino de base, fique em Z2 (${Math.round(mx * .6)}–${Math.round(mx * .7)} bpm).`);
  const br = S.breath.filter(b => b.ctx === 'repouso'), lb = br[br.length - 1];
  if (lb) {
    if (lb.rpm > 24) add('alerta', 'lungs', 'Respiração acelerada em repouso', `${fmt(lb.rpm, 1)} respirações/min (normal: 12–20). Se vier com falta de ar, chiado ou febre, procure atendimento.`);
    else if (lb.rpm > 20) add('atencao', 'lungs', 'Respiração um pouco acelerada', `${fmt(lb.rpm, 1)} resp/min em repouso. Pode ser ansiedade ou medição logo após esforço. Repita após 10 min sentado.`);
    else if (lb.rpm < 8) add('atencao', 'lungs', 'Respiração muito lenta', `${fmt(lb.rpm, 1)} resp/min. Se não estava fazendo respiração guiada, repita a medição.`);
    else add('ok', 'lungs', 'Respiração em repouso normal', `${fmt(lb.rpm, 1)} respirações por minuto.`);
  }
  const dks = [...Array(7)].map((_, i) => dayKey(now - (i + 1) * DAY)).filter(k => S.days[k] && S.days[k].steps > 300);
  if (dks.length >= 3) {
    const a = avg(dks.map(k => S.days[k].steps));
    if (a < 5000) add('atencao', 'foot', 'Pouco movimento no dia a dia', `Média de ${fmt(a)} passos nos dias medidos. Abaixo de 5.000 é considerado sedentário. Caminhadas curtas depois das refeições ajudam muito.`);
    else if (a >= p.stepGoal) add('ok', 'foot', 'Meta de passos em dia', `Média de ${fmt(a)} passos por dia na última semana.`);
  }
  let streak = 0; for (let i = 0; i < 30; i++) { const k = dayKey(now - i * DAY); if (S.sessions.some(s => dayKey(s.start) === k)) streak++; else if (i > 0) break; }
  if (streak >= 7) add('atencao', 'clock', `${streak} dias seguidos treinando`, 'Músculo cresce no descanso. Tire pelo menos 1 dia de folga ou faça só caminhada leve para evitar lesão e queda de rendimento.');
  const mins = (a, b) => S.sessions.filter(s => now - s.start >= a * DAY && now - s.start < b * DAY).reduce((t, s) => t + s.dur / 60000, 0);
  const acute = mins(0, 7), chronic = mins(0, 28) / 4;
  if (S.sessions.length >= 6 && chronic > 30 && acute / chronic > 1.5) add('atencao', 'bolt', 'Aumento brusco de carga', `Esta semana você treinou ${Math.round((acute / chronic - 1) * 100)}% acima da sua média das últimas 4 semanas. Aumentos acima de ~50% elevam o risco de lesão. Suba no máximo 10–20% por semana.`);
  const runs = S.sessions.filter(s => s.type === 'corrida');
  const lrun = runs[runs.length - 1];
  if (lrun && lrun.cad && lrun.cad < 150) add('info', 'run', 'Cadência de corrida baixa', `${lrun.cad} passos/min na última corrida. Passadas mais curtas e rápidas (160–180) reduzem o impacto nos joelhos.`);
  if (runs.length >= 6) {
    const pf = avg(runs.slice(0, 3).map(r => r.pace).filter(Boolean)), pl = avg(runs.slice(-3).map(r => r.pace).filter(Boolean));
    if (pf && pl && pf - pl > 5) add('ok', 'run', 'Seu pace está melhorando', `Média das 3 últimas corridas: ${pace(pl)}/km, contra ${pace(pf)}/km no começo. ${Math.round(pf - pl)} s/km mais rápido.`);
  }
  const bmi = p.weight / (p.height / 100) ** 2;
  if (bmi < 18.5) add('info', 'user', 'IMC abaixo do ideal', `IMC ${fmt(bmi, 1)}. Garanta proteína e calorias suficientes para ganhar massa com o treino.`);
  else if (bmi >= 30) add('info', 'user', 'IMC acima do ideal', `IMC ${fmt(bmi, 1)}. Comece com caminhada e musculação. Corrida em volume alto aumenta o impacto nas articulações.`);
  if (!S.hr.some(h => now - h.t < 7 * DAY)) add('info', 'heart', 'Meça seu coração em repouso', 'Medir de manhã, logo após acordar, é o melhor jeito de acompanhar recuperação e detectar problemas. Leva 20 segundos.');
  if (!S.breath.some(b => now - b.t < 14 * DAY)) add('info', 'lungs', 'Meça sua respiração', 'A frequência respiratória em repouso é um dos primeiros sinais que mudam quando algo não vai bem.');
  const order = { alerta: 0, atencao: 1, info: 2, ok: 3 };
  A.sort((a, b) => order[a.lv] - order[b.lv]);
  let score = 100; A.forEach(a => { score -= a.lv === 'alerta' ? 18 : a.lv === 'atencao' ? 8 : a.lv === 'info' ? 2 : 0; });
  return { score: clamp(Math.round(score), 5, 100), alerts: A };
}

/* ---------- contexto da jornada */
function journey() {
  const now = Date.now(), start = S.profile.start;
  const dayN = start ? Math.floor((new Date(today()) - new Date(dayKey(start))) / DAY) + 1 : 0;
  const runs = S.sessions.filter(s => s.type === 'corrida'), walks = S.sessions.filter(s => s.type === 'caminhada'), gym = S.sessions.filter(s => s.type === 'academia');
  const km = (runs.reduce((t, s) => t + s.dist, 0) + walks.reduce((t, s) => t + s.dist, 0)) / 1000;
  const w7 = S.sessions.filter(s => now - s.start < 7 * DAY).length;
  const steps = Object.values(S.days).reduce((t, d) => t + d.steps, 0);
  const msgs = [];
  if (!S.sessions.length) msgs.push('Faça o primeiro treino e o app começa a acompanhar sua evolução a partir dele.');
  else {
    const first = S.sessions[0];
    msgs.push(`Começou em ${new Date(first.start).toLocaleDateString('pt-BR')} com ${TYPES[first.type].n.toLowerCase()}.`);
    if (runs.length >= 2) { const a = runs[0], b = runs[runs.length - 1]; if (b.dist > a.dist * 1.2) msgs.push(`Sua corrida mais recente (${fmt(b.dist / 1000, 1)} km) já é ${Math.round((b.dist / a.dist - 1) * 100)}% maior que a primeira.`); }
    const evo = {}; gym.forEach(s => (s.ex || []).forEach(e => { const m = Math.max(...e.sets.map(x => x.kg)); if (!evo[e.n]) evo[e.n] = [m, m]; evo[e.n][1] = m; }));
    const gains = Object.entries(evo).filter(([, v]) => v[0] > 0 && v[1] > v[0]).sort((a, b) => (b[1][1] / b[1][0]) - (a[1][1] / a[1][0]));
    if (gains.length) msgs.push(`${gains[0][0]}: de ${fmt(gains[0][1][0])} kg para ${fmt(gains[0][1][1])} kg.`);
    msgs.push(w7 >= 3 ? `${w7} treinos nos últimos 7 dias. Consistência boa.` : w7 ? `${w7} treino(s) nos últimos 7 dias. Tente chegar a 3 por semana.` : 'Nenhum treino nos últimos 7 dias. Que tal uma caminhada hoje?');
  }
  return { dayN, runs: runs.length, gym: gym.length, walks: walks.length, km, w7, steps, msgs };
}

function summaryText() {
  const p = S.profile, j = journey(), H = analyze(), now = Date.now();
  const L = [];
  L.push(`RESUMO PULSO (${new Date().toLocaleString('pt-BR')})`);
  L.push(`Perfil: ${p.age} anos, ${p.weight} kg, ${p.height} cm, sexo ${p.sex === 'f' ? 'F' : 'M'}, meta ${p.stepGoal} passos/dia. FC máx estimada ${maxHR()} bpm.`);
  L.push(`Jornada: dia ${j.dayN || 0}. ${j.runs} corridas, ${j.walks} caminhadas, ${j.gym} treinos de academia, ${fmt(j.km, 1)} km no total.`);
  L.push('\nÚltimos 14 dias (passos):');
  for (let i = 13; i >= 0; i--) { const k = dayKey(now - i * DAY), d = S.days[k]; if (d) L.push(`  ${k}: ${d.steps} passos, ${fmt(d.dist / 1000, 2)} km, ${Math.round(d.activeMin)} min ativos, ${fmt(d.breathMin, 1)} min respiração`); }
  L.push('\nTreinos (últimos 15):');
  S.sessions.slice(-15).forEach(s => {
    let x = `  ${new Date(s.start).toLocaleString('pt-BR')} · ${TYPES[s.type].n} · ${hms(s.dur)}`;
    if (s.type !== 'academia') x += ` · ${fmt(s.dist / 1000, 2)} km · pace ${pace(s.pace)}/km${s.cad ? ' · cadência ' + s.cad : ''}`;
    else x += ` · volume ${fmt(s.vol)} kg · ` + (s.ex || []).map(e => `${e.n} ${e.sets.map(z => z.r + 'x' + z.kg).join('/')}`).join('; ');
    if (s.avgHR) x += ` · FC média ${s.avgHR}, máx ${s.maxHR}`;
    L.push(x);
  });
  L.push('\nFrequência cardíaca (últimas 15):');
  S.hr.slice(-15).forEach(h => L.push(`  ${new Date(h.t).toLocaleString('pt-BR')} · ${h.bpm} bpm · ${h.ctx} · ${h.src}${h.cv != null ? ' · CV ' + h.cv : ''}`));
  L.push('\nRespiração (últimas 10):');
  S.breath.slice(-10).forEach(b => L.push(`  ${new Date(b.t).toLocaleString('pt-BR')} · ${b.rpm} resp/min · ${b.m}`));
  L.push(`\nAnálise automática (nota ${H.score}/100):`);
  H.alerts.forEach(a => L.push(`  [${a.lv.toUpperCase()}] ${a.t}: ${a.x}`));
  return L.join('\n');
}

/* =========================================================
   GRÁFICOS (SVG)
   ========================================================= */
function bars(vals, labels, hi, goal) {
  const W = 320, H = 150, n = vals.length, mx = Math.max(goal || 0, ...vals, 1), bw = W / n, gap = 10, top = 22, base = H - 24;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras"><defs><pattern id="st" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#1D1D20"/><rect width="3" height="7" fill="#28282C"/></pattern></defs>`;
  vals.forEach((v, i) => {
    const x = i * bw + gap / 2, w = bw - gap, h = Math.max(v > 0 ? 6 : 0, (v / mx) * (base - top));
    s += `<rect x="${x}" y="${top}" width="${w}" height="${base - top}" rx="${w / 2}" fill="url(#st)"/>`;
    if (h) s += `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx="${Math.min(w / 2, h / 2)}" fill="${i === hi ? '#FF6B1A' : '#F3EEE6'}"/>`;
    s += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${i === hi ? '#F5F2EC' : '#8E8B86'}">${labels[i]}</text>`;
    if (i === hi && v) s += `<text x="${x + w / 2}" y="${Math.max(12, base - h - 6)}" text-anchor="middle" font-size="10.5" fill="#FF9A5C">${v >= 1000 ? fmt(v / 1000, 1) + 'k' : fmt(v)}</text>`;
  });
  if (goal) { const y = base - goal / mx * (base - top); s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#FF6B1A" stroke-dasharray="3 4" stroke-width="1.2" opacity=".6"/>`; }
  return s + '</svg>';
}
function line(vals, labels, band) {
  const W = 320, H = 150, n = vals.length; if (n < 2) return '<div class="empty">Faça pelo menos 2 medições para ver o gráfico.</div>';
  const lo = Math.min(...vals, band ? band[0] : Infinity) - 5, hi = Math.max(...vals, band ? band[1] : -Infinity) + 5, top = 14, base = H - 24;
  const X = i => 14 + i / (n - 1) * (W - 28), Y = v => base - (v - lo) / (hi - lo) * (base - top);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de linha">`;
  if (band) s += `<rect x="0" y="${Y(band[1])}" width="${W}" height="${Y(band[0]) - Y(band[1])}" fill="#FF6B1A" opacity=".08" rx="8"/>`;
  const pts = vals.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
  s += `<polyline points="${pts}" fill="none" stroke="#FF6B1A" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  vals.forEach((v, i) => { s += `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === n - 1 ? 5 : 3}" fill="${i === n - 1 ? '#FF6B1A' : '#151517'}" stroke="#FF6B1A" stroke-width="2"/>`; });
  s += `<text x="${X(n - 1)}" y="${Y(vals[n - 1]) - 10}" text-anchor="end" font-size="12" fill="#F5F2EC">${fmt(vals[n - 1], vals[n - 1] % 1 ? 1 : 0)}</text>`;
  [0, n - 1].forEach(i => { s += `<text x="${X(i)}" y="${H - 6}" text-anchor="${i ? 'end' : 'start'}" font-size="11" fill="#8E8B86">${labels[i]}</text>`; });
  return s + '</svg>';
}
function ring(pct, size = 96, sw = 10, col = '#0A0A0B', track = 'rgba(10,10,11,.15)', label = '') {
  const r = (size - sw) / 2, c = 2 * Math.PI * r;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/><circle data-ring="${c}" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - clamp(pct, 0, 1))}"/></svg><b>${label}</b></div>`;
}
function routeSvg(route, h = 170) {
  if (!route || route.length < 2) return `<div class="route" style="display:grid;place-items:center;color:var(--mut);font-size:13px;height:${h}px">${S.active ? 'O percurso aparece aqui quando o GPS fixar' : 'Sem percurso de GPS'}</div>`;
  const la = route.map(p => p[0]), lo = route.map(p => p[1]), k = Math.cos(rad(avg(la)));
  const minx = Math.min(...lo) * k, maxx = Math.max(...lo) * k, miny = Math.min(...la), maxy = Math.max(...la);
  const W = 320, pad = 18, sc = Math.min((W - pad * 2) / ((maxx - minx) || 1e-9), (h - pad * 2) / ((maxy - miny) || 1e-9));
  const ox = (W - (maxx - minx) * sc) / 2, oy = (h - (maxy - miny) * sc) / 2;
  const pts = route.map(p => [ox + (p[1] * k - minx) * sc, h - oy - (p[0] - miny) * sc]);
  const e = pts[pts.length - 1];
  return `<svg class="route" viewBox="0 0 ${W} ${h}" style="height:${h}px"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#FF6B1A" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="6" fill="#F3EEE6"/><circle cx="${e[0]}" cy="${e[1]}" r="7" fill="#FF6B1A" stroke="#0A0A0B" stroke-width="3"/></svg>`;
}

/* =========================================================
   TELAS
   ========================================================= */
const NAV = [['inicio', 'home', 'Início'], ['treino', 'bolt', 'Treino'], ['coracao', 'heart', 'Coração'], ['respirar', 'wind', 'Respirar'], ['saude', 'shield', 'Saúde']];
const route = () => (location.hash.slice(1) || 'inicio').split('/')[0];
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
const back = (t, to = 'inicio') => `<header class="top"><div class="back"><a class="ib" href="#${to}" aria-label="Voltar">${ic('left')}</a><span class="t">${t}</span></div><a class="ib" href="#perfil" aria-label="Perfil">${ic('user')}</a></header>`;

function vOnboard() {
  return `<section class="onb"><div class="blob"></div>
  <div class="badge"><svg viewBox="0 0 120 120"><defs><path id="cp" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0"/></defs><text font-family="Manrope" font-weight="800" font-size="11.5" fill="#FF6B1A" letter-spacing="2.2"><textPath href="#cp">CORRA · TREINE · RESPIRE · MEÇA ·</textPath></text><g transform="translate(54 48)" fill="none" stroke="#FF6B1A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M-6 12h7l3-7 5 14 3-7h7" transform="translate(0 0)"/></g></svg></div>
  <div class="brand">Pulso.</div>
  <h1 class="display">Assuma o <span class="out">controle</span> do seu corpo</h1>
  <p style="margin:0;font-weight:600;opacity:.75">Passos, coração, respiração e treinos em um só lugar. Seus dados ficam só neste aparelho.</p>
  <form id="onbf">
    <div class="field"><label for="o-n">Seu nome</label><input class="inp" id="o-n" name="name" required autocomplete="given-name" placeholder="Como quer ser chamado?"></div>
    <div class="grid3">
      <div class="field"><label for="o-a">Idade</label><input class="inp" id="o-a" name="age" type="number" inputmode="numeric" min="10" max="100" value="${S.profile.age}" required></div>
      <div class="field"><label for="o-w">Peso (kg)</label><input class="inp" id="o-w" name="weight" type="number" inputmode="decimal" step="0.1" min="30" max="250" value="${S.profile.weight}" required></div>
      <div class="field"><label for="o-h">Altura (cm)</label><input class="inp" id="o-h" name="height" type="number" inputmode="numeric" min="120" max="230" value="${S.profile.height}" required></div>
    </div>
    <div class="seg" role="group" aria-label="Sexo"><button type="button" data-a="sex" data-v="m" class="${S.profile.sex === 'm' ? 'on' : ''}">Masculino</button><button type="button" data-a="sex" data-v="f" class="${S.profile.sex === 'f' ? 'on' : ''}">Feminino</button></div>
    <button class="cta" type="submit">Começar <span class="arr">${ic('arrow')}</span></button>
  </form></section>`;
}

function vHome() {
  const d = day(), p = S.profile, H = analyze(), j = journey();
  const nAl = H.alerts.filter(a => a.lv === 'alerta' || a.lv === 'atencao').length;
  const lh = S.hr[S.hr.length - 1], lb = S.breath[S.breath.length - 1];
  const keys = [...Array(7)].map((_, i) => dayKey(Date.now() - (6 - i) * DAY));
  const wd = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  return `
  <header class="top">
    <a href="#perfil" class="hello"><span class="av">${esc((p.name || '?')[0].toUpperCase())}</span><span><small>${greet()},</small><b>${esc(p.name)}!</b></span></a>
    <div class="duo"><a class="ib" href="#saude" aria-label="Alertas de saúde">${ic('bell')}${nAl ? `<i class="dot">${nAl}</i>` : ''}</a><a class="ib" href="#perfil" aria-label="Perfil">${ic('user')}</a></div>
  </header>
  <h1 class="display">Seu <span class="out">dia</span></h1>
  <p class="sub">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}${j.dayN ? ` · <span class="chip or">Dia ${j.dayN} da jornada</span>` : ''}</p>

  <section class="card or hero notch">
    <div class="hero-row">
      <div><div class="lbl">Passos hoje</div><div class="big"><span data-b="steps">${fmt(d.steps)}</span></div><div class="lbl" style="margin-top:4px">meta ${fmt(p.stepGoal)}</div></div>
      ${ring(d.steps / p.stepGoal, 96, 10, '#0A0A0B', 'rgba(10,10,11,.15)', `<span data-b="stepsPct">${Math.round(d.steps / p.stepGoal * 100)}%</span>`)}
    </div>
    <div class="stripe"><i data-w="stepsW" style="width:${clamp(d.steps / p.stepGoal, 0, 1) * 100}%"></i></div>
    <button class="cta" data-a="steps">${Steps.on ? '<span class="row"><span class="chip live" style="background:transparent;padding:0;color:inherit">Contando passos</span></span>' : 'Ativar contador de passos'}<span class="arr">${Steps.on ? icf('pause') : icf('play')}</span></button>
    ${Steps.on ? '' : '<p class="lbl" style="margin:10px 4px 0;text-align:center">Conta com o app aberto. A tela fica ligada enquanto conta.</p>'}
  </section>

  <div class="grid" style="margin-top:12px">
    <div class="tile"><div class="ic">${ic('route')}</div><div class="lbl">Distância</div><div class="v"><span data-b="dist">${fmt(d.dist / 1000, 2)}</span><small>km</small></div></div>
    <div class="tile"><div class="ic">${ic('flame')}</div><div class="lbl">Calorias ativas</div><div class="v"><span data-b="kcal">${fmt(d.kcal)}</span><small>kcal</small></div></div>
    <div class="tile"><div class="ic">${ic('clock')}</div><div class="lbl">Minutos ativos</div><div class="v"><span data-b="amin">${fmt(d.activeMin)}</span><small>min</small></div></div>
    <div class="tile"><div class="ic">${ic('wind')}</div><div class="lbl">Respiração</div><div class="v">${fmt(d.breathMin, 1)}<small>min</small></div></div>
    <a class="tile cream" href="#coracao"><div class="ic">${ic('heart')}</div><div class="lbl">Coração${lh ? ' · ' + lh.ctx : ''}</div><div class="v">${HR.live() ? `<span data-b="hr">${HR.live()}</span>` : lh ? lh.bpm : '--'}<small>bpm</small></div></a>
    <a class="tile cream" href="#respirar"><div class="ic">${ic('lungs')}</div><div class="lbl">Freq. respiratória</div><div class="v">${lb ? fmt(lb.rpm, 1) : '--'}<small>rpm</small></div></a>
  </div>

  <div class="sec-h"><h2 class="h2">Começar agora</h2></div>
  <div class="quick">
    <a href="#" data-a="start" data-v="corrida"><span>${ic('run')}</span>Correr</a>
    <a href="#" data-a="start" data-v="academia"><span>${ic('dumb')}</span>Academia</a>
    <a href="#coracao"><span>${ic('heart')}</span>Medir BPM</a>
    <a href="#respirar"><span>${ic('wind')}</span>Respirar</a>
  </div>

  <div class="sec-h"><h2 class="h2">Semana</h2><span class="lbl">passos</span></div>
  <section class="card">${bars(keys.map(k => (S.days[k] || {}).steps || 0), keys.map(k => wd[new Date(k + 'T12:00').getDay()]), 6, p.stepGoal)}</section>

  <div class="sec-h"><h2 class="h2">Sua jornada</h2><a href="#saude">Ver saúde</a></div>
  <section class="card cream notch">
    <div class="grid3" style="text-align:center">
      <div><div class="num" style="font-size:26px">${j.runs + j.walks}</div><div class="lbl">corridas e caminhadas</div></div>
      <div><div class="num" style="font-size:26px">${j.gym}</div><div class="lbl">treinos de academia</div></div>
      <div><div class="num" style="font-size:26px">${fmt(j.km, 1)}</div><div class="lbl">km no total</div></div>
    </div>
    <div class="hr" style="background:rgba(10,10,11,.12)"></div>
    ${j.msgs.map(m => `<p style="margin:6px 0;font-weight:600;font-size:14px">${esc(m)}</p>`).join('')}
  </section>
  ${H.alerts[0] && (H.alerts[0].lv === 'alerta' || H.alerts[0].lv === 'atencao') ? `<div class="sec-h"><h2 class="h2">Atenção</h2><a href="#saude">Todos</a></div>${alertHtml(H.alerts[0])}` : ''}`;
}

function vTreino() {
  const A = S.active;
  if (A && A.type === 'academia') return vGym(A);
  if (A) return vRun(A);
  const hist = [...S.sessions].reverse();
  return `${back('Treinos')}
  <h1 class="display">Hora de <span class="out">treinar</span></h1>
  <p class="sub">Escolha o tipo. Durante o treino a tela fica ligada e tudo é registrado.</p>
  <section class="card or notch">
    <div class="row" style="justify-content:space-between"><div><div class="lbl">Ao ar livre · GPS + passos</div><div class="h2" style="font-size:26px;margin-top:4px">Corrida</div></div><span class="ib" style="background:var(--ink);color:var(--or);border:0;width:56px;height:56px">${ic('run')}</span></div>
    <p style="margin:10px 0 16px;font-weight:600;opacity:.75">Distância, pace, cadência, percurso e batimentos ao vivo (com sensor Bluetooth).</p>
    <button class="cta" data-a="start" data-v="corrida">Iniciar corrida <span class="arr">${icf('play')}</span></button>
  </section>
  <div class="grid">
    <button class="tile" style="text-align:left" data-a="start" data-v="caminhada"><div class="ic">${ic('walk')}</div><div class="v" style="font-size:19px">Caminhada</div><div class="lbl">GPS + passos</div></button>
    <button class="tile cream" style="text-align:left" data-a="start" data-v="academia"><div class="ic">${ic('dumb')}</div><div class="v" style="font-size:19px">Academia</div><div class="lbl">séries, cargas, descanso</div></button>
  </div>
  <div class="sec-h"><h2 class="h2">Histórico</h2><span class="lbl">${hist.length} treinos</span></div>
  <div class="list">${hist.length ? hist.slice(0, 40).map(sessItem).join('') : '<div class="empty card line">Seu primeiro treino vai aparecer aqui.</div>'}</div>
  ${prList()}`;
}
function sessItem(s) {
  const t = TYPES[s.type];
  const right = s.type === 'academia' ? `${fmt(s.vol)}<small>kg de volume</small>` : `${fmt(s.dist / 1000, 2)}<small>km · ${pace(s.pace)}/km</small>`;
  return `<button class="item" data-a="sess" data-v="${s.id}"><span class="ic ${s.type === 'corrida' ? 'or' : ''}">${ic(t.ic)}</span><span class="m"><b>${t.n}</b><small>${dShort(s.start)} · ${tShort(s.start)} · ${hms(s.dur)}</small></span><span class="r">${right}</span></button>`;
}
function prList() {
  const m = {}; S.sessions.forEach(s => (s.ex || []).forEach(e => e.sets.forEach(x => { if (!m[e.n] || x.kg > m[e.n]) m[e.n] = x.kg; })));
  const e = Object.entries(m).filter(([, v]) => v > 0); if (!e.length) return '';
  return `<div class="sec-h"><h2 class="h2">Recordes</h2></div><section class="card">${e.map(([n, v]) => `<div class="kv"><span>${esc(n)}</span><b>${fmt(v, 1)} kg</b></div>`).join('')}</section>`;
}
function vRun(A) {
  const t = TYPES[A.type], b = HR.live();
  return `<header class="top"><span class="chip ${A.running ? 'live' : ''}">${t.n} · ${A.running ? 'gravando' : 'pausado'}</span><span class="chip" data-b="gps">${gpsTxt()}</span></header>
  <div class="live-time" data-b="timer">${hms(elapsed(A))}</div>
  <p class="sub" style="justify-content:center">tempo em movimento</p>
  <div class="grid3">
    <div class="stat or"><div class="v" data-b="sdist">${fmt(sessDist(A) / 1000, 2)}</div><div class="l">km</div></div>
    <div class="stat"><div class="v" data-b="space">--:--</div><div class="l">pace médio</div></div>
    <div class="stat"><div class="v" data-b="cpace">--:--</div><div class="l">pace atual</div></div>
    <div class="stat"><div class="v" data-b="ssteps">${fmt(A.steps)}</div><div class="l">passos</div></div>
    <div class="stat"><div class="v" data-b="cad">--</div><div class="l">cadência</div></div>
    <div class="stat"><div class="v" data-b="hr">${b || '--'}</div><div class="l">bpm</div></div>
  </div>
  <section class="card" style="margin-top:12px;padding:16px 18px">
    <div class="row" style="justify-content:space-between"><span class="lbl">Zona cardíaca</span><span class="lbl" data-b="zone">${b ? 'Z' + zoneOf(b) + ' · ' + ZONES[zoneOf(b) - 1][1] : HR.dev ? 'aguardando sinal' : 'conecte um sensor em Coração'}</span></div>
    <div class="zones" data-zone>${[1, 2, 3, 4, 5].map(z => `<i class="${b && zoneOf(b) >= z ? 'on' : ''}"></i>`).join('')}</div>
  </section>
  <div style="margin-top:12px" id="routeBox">${routeSvg(A.route)}</div>
  <div class="ctrl">
    <button class="sm" data-a="discard" aria-label="Descartar">${ic('trash')}</button>
    <button class="big" data-a="pause" aria-label="${A.running ? 'Pausar' : 'Retomar'}">${A.running ? icf('pause') : icf('play')}</button>
    <button class="sm" data-a="finish" aria-label="Finalizar" style="background:var(--cream);color:var(--ink)">${icf('stop')}</button>
  </div>
  <p class="note" style="text-align:center">Mantenha o app aberto durante o treino. Celular no bolso ou braçadeira funciona.</p>`;
}
function gpsTxt() { return Geo.err ? Geo.err : Geo.acc != null ? `GPS ±${Math.round(Geo.acc)} m` : 'buscando GPS'; }
function vGym(A) {
  const vol = A.ex.reduce((t, e) => t + e.sets.filter(x => x.ok).reduce((u, x) => u + (+x.r || 0) * (+x.kg || 0), 0), 0);
  const restLeft = A.rest ? A.rest - Date.now() : 0;
  return `<header class="top"><span class="chip ${A.running ? 'live' : ''}">Academia · ${A.running ? 'em andamento' : 'pausado'}</span><span class="chip">${HR.live() ? `<span data-b="hr">${HR.live()}</span> bpm` : `${A.ex.length} exercício${A.ex.length === 1 ? '' : 's'}`}</span></header>
  <div class="live-time" data-b="timer" style="font-size:56px">${hms(elapsed(A))}</div>
  <div class="grid3" style="margin:14px 0">
    <div class="stat or"><div class="v">${fmt(vol)}</div><div class="l">kg de volume</div></div>
    <div class="stat"><div class="v">${A.ex.reduce((t, e) => t + e.sets.filter(x => x.ok).length, 0)}</div><div class="l">séries feitas</div></div>
    <div class="stat"><div class="v">${Math.round(5 * S.profile.weight * elapsed(A) / 3600000)}</div><div class="l">kcal aprox.</div></div>
  </div>
  ${A.ex.map((e, i) => { const le = lastEx(e.n); return `<section class="ex">
    <div class="ex-h"><div><b>${esc(e.n)}</b>${le ? `<div class="lbl">Última vez: ${le.sets.map(x => x.r + '×' + fmt(x.kg, 1)).join(' · ')}</div>` : ''}</div><button class="ib" style="width:36px;height:36px" data-a="exdel" data-v="${i}" aria-label="Remover exercício">${ic('x')}</button></div>
    <div class="sets"><span class="h">#</span><span class="h">reps</span><span class="h">kg</span><span></span>
    ${e.sets.map((x, k) => `<span class="n">${k + 1}</span><input inputmode="numeric" type="number" min="0" value="${esc(x.r)}" data-in="r" data-e="${i}" data-s="${k}" aria-label="Repetições"><input inputmode="decimal" type="number" min="0" step="0.5" value="${esc(x.kg)}" data-in="kg" data-e="${i}" data-s="${k}" aria-label="Carga em kg"><button class="chk ${x.ok ? 'on' : ''}" data-a="setok" data-e="${i}" data-s="${k}" aria-label="Série feita">${ic('check')}</button>`).join('')}
    </div>
    <button class="btn sm" style="margin-top:10px" data-a="setadd" data-v="${i}">${ic('plus')} Série</button>
  </section>`; }).join('')}
  <section class="card line" style="margin-top:12px">
    <div class="field"><label for="exsel">Adicionar exercício</label>
    <div class="row"><select class="inp grow" id="exsel">${EXS.map(n => `<option>${n}</option>`).join('')}<option value="__">Outro…</option></select><button class="btn or" data-a="exadd">${ic('plus')}</button></div></div>
  </section>
  <div class="row" style="margin-top:12px;justify-content:center"><span class="lbl">Descanso:</span>${[60, 90, 120, 180].map(s => `<button class="btn sm" data-a="rest" data-v="${s}">${s < 120 ? s + 's' : s / 60 + 'min'}</button>`).join('')}</div>
  <div class="ctrl">
    <button class="sm" data-a="discard" aria-label="Descartar">${ic('trash')}</button>
    <button class="big" data-a="pause" aria-label="${A.running ? 'Pausar' : 'Retomar'}">${A.running ? icf('pause') : icf('play')}</button>
    <button class="sm" data-a="finish" aria-label="Finalizar" style="background:var(--cream);color:var(--ink)">${icf('stop')}</button>
  </div>
  ${restLeft > 0 ? `<div style="height:92px"></div><div class="rest"><div class="grow"><div class="lbl">Descanso</div><div class="num" data-b="rest">${hms(restLeft)}</div></div><button class="btn dark sm" data-a="rest" data-v="-30">−30s</button><button class="btn dark sm" data-a="rest" data-v="+30">+30s</button><button class="btn dark sm" data-a="restx" aria-label="Pular descanso">${ic('x')}</button></div>` : ''}`;
}
function showSession(id) {
  const s = S.sessions.find(x => x.id === id); if (!s) return;
  const t = TYPES[s.type];
  let body = `<div class="kv"><span>Data</span><b>${new Date(s.start).toLocaleString('pt-BR')}</b></div><div class="kv"><span>Duração</span><b>${hms(s.dur)}</b></div>`;
  if (s.type !== 'academia') body += `<div class="kv"><span>Distância</span><b>${fmt(s.dist / 1000, 2)} km${s.gps ? '' : ' (estimada por passos)'}</b></div><div class="kv"><span>Pace médio</span><b>${pace(s.pace)} /km</b></div><div class="kv"><span>Passos</span><b>${fmt(s.steps)}</b></div><div class="kv"><span>Cadência</span><b>${s.cad ? s.cad + ' passos/min' : '--'}</b></div>`;
  else body += `<div class="kv"><span>Volume total</span><b>${fmt(s.vol)} kg</b></div>` + (s.ex || []).map(e => `<div class="kv"><span>${esc(e.n)}</span><b>${e.sets.map(x => x.r + '×' + fmt(x.kg, 1)).join(' · ')}</b></div>`).join('');
  body += `<div class="kv"><span>Calorias (aprox.)</span><b>${fmt(s.kcal)} kcal</b></div>`;
  if (s.avgHR) body += `<div class="kv"><span>FC média / máx</span><b>${s.avgHR} / ${s.maxHR} bpm</b></div>`;
  modal(`<div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 class="h2" style="font-size:24px">${t.n}</h2><button class="ib" data-a="close" aria-label="Fechar">${ic('x')}</button></div>
  ${s.type !== 'academia' ? `<div style="margin:12px 0">${routeSvg(s.route, 180)}</div>` : ''}${body}
  <button class="btn danger block" style="margin-top:16px" data-a="sessdel" data-v="${s.id}">${ic('trash')} Apagar treino</button>`);
}

function vCoracao() {
  const st = PPG.state, r = PPG.result, mx = maxHR();
  const hist = S.hr.slice(-14), live = HR.live();
  return `${back('Coração')}
  <h1 class="display">Seu <span class="out">coração</span></h1>
  <p class="sub">Meça pela câmera do celular ou conecte uma cinta/relógio Bluetooth.</p>
  <section class="card or measure notch">
    <div class="pulse ${st === 'run' && PPG.bpm ? 'beat' : ''}"><div><b data-b="ppg">${st === 'done' ? r.bpm : st === 'run' ? (PPG.bpm || '--') : (S.hr.length ? S.hr[S.hr.length - 1].bpm : '--')}</b><small>BPM</small></div></div>
    ${st === 'run' ? `<canvas id="wave" class="wave"></canvas><div class="stripe" style="margin:8px 0 10px;height:12px"><i data-w="ppgW" style="width:0%"></i></div><p style="font-weight:700;margin:0 0 14px" data-b="ppgMsg">${esc(PPG.msg)}</p><button class="cta" data-a="ppgx">Cancelar <span class="arr">${ic('x')}</span></button>`
      : st === 'done' ? `<p style="font-weight:700;margin:0 0 4px">Sinal ${r.q} · variabilidade ${r.rmssd} ms</p>${r.cv > .14 ? '<p style="font-weight:700;margin:0 0 8px">Intervalos irregulares nesta medição. Repita parado; se persistir, procure um médico.</p>' : ''}
        <div class="pills" style="justify-content:center;margin:12px 0">${[['repouso', 'Repouso'], ['pos', 'Pós-treino'], ['treino', 'Durante treino']].map(([k, n]) => `<button class="pill ${r.ctx === k ? 'on' : ''}" data-a="ppgctx" data-v="${k}">${n}</button>`).join('')}</div>
        <div class="row"><button class="btn dark grow" data-a="ppgsave">${ic('check')} Salvar</button><button class="btn grow" style="background:transparent;border-color:rgba(10,10,11,.3)" data-a="ppgx">Descartar</button></div>`
      : `<p style="font-weight:600;margin:0 0 16px;opacity:.8">Cubra a câmera traseira e o flash com a ponta do indicador, sem apertar. Leva 20 segundos.</p><button class="cta" data-a="ppg">Medir pela câmera <span class="arr">${ic('cam')}</span></button>`}
  </section>

  <section class="card" style="margin-top:12px">
    <div class="row" style="justify-content:space-between"><div><div class="h2">Sensor Bluetooth</div><div class="lbl" style="margin-top:2px">${HR.dev ? esc(HR.name) + ' conectado' : 'Cinta peitoral, Polar, Garmin, Mi Band (modo transmissão)…'}</div></div>${HR.dev ? `<span class="num" style="font-size:30px;color:var(--or)" data-b="hr">${live || '--'}</span>` : ''}</div>
    <div class="row" style="margin-top:14px">${HR.dev ? `<button class="btn or grow" data-a="hrsave">${ic('check')} Salvar leitura</button><button class="btn" data-a="btoff">Desconectar</button>` : `<button class="btn or block" data-a="bt">${ic('bt')} Conectar sensor</button>`}</div>
    ${HR.supported() ? '' : '<div class="warnbox">Bluetooth funciona no Chrome (Android/PC). No iPhone, use a medição pela câmera.</div>'}
  </section>

  <section class="card" style="margin-top:12px">
    <div class="h2" style="margin-bottom:12px">Anotar manualmente</div>
    <div class="row"><input class="inp grow" style="min-width:0" id="hrman" type="number" inputmode="numeric" min="25" max="230" placeholder="BPM"><select class="inp" id="hrmanctx" style="width:auto"><option value="repouso">Repouso</option><option value="pos">Pós-treino</option><option value="treino">Treino</option></select><button class="btn or" data-a="hrman" aria-label="Salvar">${ic('check')}</button></div>
  </section>

  <div class="sec-h"><h2 class="h2">Histórico</h2><span class="lbl">faixa normal em repouso: 60–100</span></div>
  <section class="card">${line(hist.map(h => h.bpm), hist.map(h => dShort(h.t)), [60, 100])}
  ${hist.length ? `<div style="margin-top:8px">${[...hist].reverse().slice(0, 6).map(h => `<div class="kv"><span>${dShort(h.t)} ${tShort(h.t)} · ${h.ctx === 'pos' ? 'pós-treino' : h.ctx} · ${h.src}</span><b>${h.bpm} bpm</b></div>`).join('')}</div>` : ''}</section>

  <div class="sec-h"><h2 class="h2">Suas zonas</h2><span class="lbl">máx. estimada ${mx} bpm</span></div>
  <section class="card">${ZONES.map(z => `<div class="kv"><span><b style="color:var(--or)">${z[0]}</b> · ${z[1]}</span><b>${Math.round(mx * z[2])}–${Math.round(mx * z[3])} bpm</b></div>`).join('')}</section>
  <p class="note">Medição por câmera é uma estimativa e serve para acompanhar tendências. Não é exame médico.</p>`;
}

function vRespirar() {
  const tab = S.ui.breathTab, pat = PATTERNS[S.ui.pattern];
  const wk = [...Array(7)].map((_, i) => (S.days[dayKey(Date.now() - i * DAY)] || {}).breathMin || 0).reduce((a, b) => a + b, 0);
  let body;
  if (tab === 'guia') {
    body = `<div class="pills" style="margin-bottom:12px">${Object.entries(PATTERNS).map(([k, v]) => `<button class="pill ${S.ui.pattern === k ? 'on' : ''}" data-a="pat" data-v="${k}" ${BG.run ? 'disabled' : ''}>${v.n}</button>`).join('')}</div>
    <section class="card" style="padding:12px">
      <div class="breath"><div class="bring"></div><div class="bc" id="bc" style="transition-duration:1s"><span id="bcl">${BG.run ? '' : 'Pronto'}</span></div></div>
      <p class="sub" style="justify-content:center;margin:0 0 6px;text-align:center">${esc(pat.d)}</p>
      ${BG.run ? `<div class="num" style="text-align:center;font-size:28px;margin:6px 0 12px" data-b="bleft">${hms(BG.end - Date.now())}</div><button class="cta ghost" data-a="bstop">Encerrar <span class="arr">${icf('stop')}</span></button>`
        : `<div class="pills" style="justify-content:center;margin:6px 0 14px">${[1, 3, 5, 10].map(m => `<button class="pill ${S.ui.bmin === m ? 'on' : ''}" data-a="bmin" data-v="${m}">${m} min</button>`).join('')}</div><button class="cta or" data-a="bstart">Começar <span class="arr">${icf('play')}</span></button>`}
    </section>
    <div class="grid" style="margin-top:12px">
      <div class="tile"><div class="ic">${ic('clock')}</div><div class="lbl">Hoje</div><div class="v">${fmt(day().breathMin, 1)}<small>min</small></div></div>
      <div class="tile"><div class="ic">${ic('wind')}</div><div class="lbl">7 dias</div><div class="v">${fmt(wk, 1)}<small>min</small></div></div>
    </div>`;
  } else {
    const m = BM.mode, hist = S.breath.slice(-14);
    body = `<section class="card or notch" style="text-align:center">
      ${m === 'tap' ? `<p style="font-weight:700;margin:0">Toque no círculo a cada <u>inspiração</u>, respirando normalmente.</p><button class="tap" data-a="btap">Inspirei</button><div class="num" style="font-size:24px" data-b="bmeas">${BM.t0 ? hms(BM.dur - (Date.now() - BM.t0)) : 'toque para começar'}</div><button class="cta" style="margin-top:14px" data-a="bmx">Cancelar <span class="arr">${ic('x')}</span></button>`
        : m === 'sensor' ? `<p style="font-weight:700;margin:0 0 6px">Deite de barriga para cima, celular sobre o umbigo. Respire normal, sem falar.</p><div class="pulse beat" style="width:150px;height:150px"><div><b style="font-size:34px" data-b="bmeas">${hms(BM.dur - (Date.now() - BM.t0))}</b><small>medindo</small></div></div><button class="cta" data-a="bmx">Cancelar <span class="arr">${ic('x')}</span></button>`
        : m === 'done' ? `<div class="pulse"><div><b>${fmt(BM.res.rpm, 1)}</b><small>RESP/MIN</small></div></div><p style="font-weight:700;margin:0 0 14px">${BM.res.rpm < 12 ? 'Abaixo da faixa típica (12–20).' : BM.res.rpm <= 20 ? 'Dentro da faixa normal em repouso (12–20).' : 'Acima da faixa normal em repouso (12–20).'}</p><div class="row"><button class="btn dark grow" data-a="bmsave">${ic('check')} Salvar</button><button class="btn grow" style="background:transparent;border-color:rgba(10,10,11,.3)" data-a="bmx">Descartar</button></div>`
        : `<div class="pulse"><div><b>${S.breath.length ? fmt(S.breath[S.breath.length - 1].rpm, 1) : '--'}</b><small>RESP/MIN</small></div></div><p style="font-weight:600;margin:0 0 16px;opacity:.8">Meça em repouso, sentado ou deitado há 5 min. Leva 1 minuto.</p>
          <button class="cta" data-a="bmsens">Sensor no abdômen <span class="arr">${ic('lungs')}</span></button><button class="cta" style="margin-top:10px;background:rgba(10,10,11,.15);color:var(--ink)" data-a="bmtap">Contar tocando <span class="arr">${ic('check')}</span></button>`}
    </section>
    <div class="sec-h"><h2 class="h2">Histórico</h2><span class="lbl">normal em repouso: 12–20</span></div>
    <section class="card">${line(hist.map(b => b.rpm), hist.map(b => dShort(b.t)), [12, 20])}</section>`;
  }
  return `${back('Respiração')}
  <h1 class="display">Respire <span class="out">melhor</span></h1>
  <p class="sub">Exercícios guiados e medição da sua frequência respiratória.</p>
  <div class="seg" style="margin-bottom:14px"><button class="${tab === 'guia' ? 'on' : ''}" data-a="btab" data-v="guia">Guiada</button><button class="${tab === 'medir' ? 'on' : ''}" data-a="btab" data-v="medir">Medir</button></div>
  ${body}`;
}

function alertHtml(a) { const icn = { alerta: 'alert', atencao: 'alert', info: 'info', ok: 'check' }[a.lv]; return `<div class="alert ${a.lv}"><span class="ic">${ic(a.ic || icn)}</span><div><b>${esc(a.t)}${a.lv === 'alerta' ? '<span class="tag alerta">alerta</span>' : a.lv === 'atencao' ? '<span class="tag atencao">atenção</span>' : ''}</b><p>${esc(a.x)}</p></div></div>`; }
function vSaude() {
  const H = analyze(), j = journey(), now = Date.now();
  const rest = S.hr.filter(h => h.ctx === 'repouso' && now - h.t < 30 * DAY), br = S.breath.filter(b => now - b.t < 30 * DAY);
  const st7 = [...Array(7)].map((_, i) => S.days[dayKey(now - (i + 1) * DAY)]).filter(d => d && d.steps > 300).map(d => d.steps);
  const nA = H.alerts.filter(a => a.lv === 'alerta').length, nT = H.alerts.filter(a => a.lv === 'atencao').length;
  return `${back('Saúde')}
  <h1 class="display">Check-up <span class="out">diário</span></h1>
  <p class="sub">O app cruza seus dados e aponta o que pode estar errado.</p>
  <section class="card cream notch"><div class="score">${ring(H.score / 100, 120, 12, H.score >= 80 ? '#0A0A0B' : H.score >= 60 ? '#FF6B1A' : '#E23B3B', 'rgba(10,10,11,.1)', H.score)}
    <div><div class="lbl">Nota de saúde</div><div class="h2" style="font-size:22px;margin:2px 0 6px">${H.score >= 85 ? 'Tudo em ordem' : H.score >= 65 ? 'Alguns pontos de atenção' : 'Precisa de cuidado'}</div><div class="lbl">${nA} alerta(s) · ${nT} atenção</div></div></div></section>
  <div class="grid" style="margin-top:12px">
    <div class="tile"><div class="ic">${ic('heart')}</div><div class="lbl">FC repouso (30d)</div><div class="v">${rest.length ? Math.round(avg(rest.map(h => h.bpm))) : '--'}<small>bpm</small></div></div>
    <div class="tile"><div class="ic">${ic('lungs')}</div><div class="lbl">Respiração (30d)</div><div class="v">${br.length ? fmt(avg(br.map(b => b.rpm)), 1) : '--'}<small>rpm</small></div></div>
    <div class="tile"><div class="ic">${ic('foot')}</div><div class="lbl">Passos/dia (7d)</div><div class="v">${st7.length ? fmt(avg(st7)) : '--'}</div></div>
    <div class="tile"><div class="ic">${ic('bolt')}</div><div class="lbl">Treinos (7d)</div><div class="v">${j.w7}</div></div>
  </div>
  <div class="sec-h"><h2 class="h2">O que o app encontrou</h2></div>
  <div class="list">${H.alerts.map(alertHtml).join('') || '<div class="empty card line">Sem dados suficientes ainda.</div>'}</div>
  <section class="card" style="margin-top:20px;border:1px solid var(--red);background:rgba(255,77,77,.06)">
    <div class="h2" style="color:var(--red);font-size:16px">Sinais de emergência</div>
    <p style="margin:8px 0 0;font-size:14px;color:#d9d4cc">Dor ou aperto no peito, falta de ar intensa, desmaio, confusão, fraqueza súbita de um lado do corpo: <b>pare o treino e ligue 192 (SAMU)</b>.</p>
  </section>
  <p class="note">O Pulso não é um dispositivo médico. As análises são baseadas em faixas de referência gerais e servem como alerta para você buscar orientação profissional, não como diagnóstico.</p>`;
}

function vPerfil() {
  const p = S.profile, bmi = p.weight / (p.height / 100) ** 2;
  return `${back('Perfil')}
  <h1 class="display">Seu <span class="out">perfil</span></h1>
  <p class="sub">Esses dados ajustam passada, calorias e zonas cardíacas.</p>
  <section class="card"><form id="pf" style="display:flex;flex-direction:column;gap:12px">
    <div class="field"><label for="p-n">Nome</label><input class="inp" id="p-n" name="name" value="${esc(p.name)}"></div>
    <div class="grid3">
      <div class="field"><label for="p-a">Idade</label><input class="inp" id="p-a" name="age" type="number" inputmode="numeric" value="${p.age}"></div>
      <div class="field"><label for="p-w">Peso (kg)</label><input class="inp" id="p-w" name="weight" type="number" step="0.1" inputmode="decimal" value="${p.weight}"></div>
      <div class="field"><label for="p-h">Altura (cm)</label><input class="inp" id="p-h" name="height" type="number" inputmode="numeric" value="${p.height}"></div>
    </div>
    <div class="field"><label for="p-g">Meta de passos por dia</label><input class="inp" id="p-g" name="stepGoal" type="number" inputmode="numeric" step="500" value="${p.stepGoal}"></div>
    <div class="seg"><button type="button" data-a="sex" data-v="m" class="${p.sex === 'm' ? 'on' : ''}">Masculino</button><button type="button" data-a="sex" data-v="f" class="${p.sex === 'f' ? 'on' : ''}">Feminino</button></div>
  </form>
  <div class="hr"></div>
  <div class="kv"><span>IMC</span><b>${fmt(bmi, 1)}</b></div><div class="kv"><span>FC máxima estimada</span><b>${maxHR()} bpm</b></div><div class="kv"><span>Passada (caminhada)</span><b>${fmt(stride(100) * 100)} cm</b></div>
  </section>
  <div class="sec-h"><h2 class="h2">Seus dados</h2></div>
  <section class="card cream">
    <p style="margin:0 0 14px;font-weight:600">Copie o resumo e cole na conversa com o Claude para ele analisar sua evolução e ajustar seu treino.</p>
    <button class="cta" data-a="copy">Copiar resumo para análise <span class="arr">${ic('copy')}</span></button>
  </section>
  <div class="grid" style="margin-top:12px">
    <button class="btn block" data-a="export">${ic('down')} Exportar backup</button>
    <label class="btn block" style="cursor:pointer">${ic('up')} Importar<input type="file" accept="application/json" id="imp" hidden></label>
  </div>
  <button class="btn danger block" style="margin-top:12px" data-a="reset">${ic('trash')} Apagar todos os dados</button>
  <p class="note">Tudo fica salvo só neste aparelho e navegador. Faça backup de vez em quando. Para instalar: no Chrome, menu ⋮ › "Adicionar à tela inicial"; no iPhone, Compartilhar › "Adicionar à Tela de Início".</p>`;
}

/* ---------- render */
function render() {
  const r = route(), onb = !S.profile.name;
  const views = { inicio: vHome, treino: vTreino, coracao: vCoracao, respirar: vRespirar, saude: vSaude, perfil: vPerfil };
  $('#app').innerHTML = onb ? vOnboard() : (views[r] || vHome)();
  const nav = $('#nav');
  nav.classList.toggle('hide', onb || (r === 'treino' && !!S.active));
  nav.innerHTML = NAV.map(([k, i, n]) => `<a href="#${k}" class="${(r === k || (k === 'inicio' && !views[r])) ? 'on' : ''}" aria-label="${n}" ${r === k ? 'aria-current="page"' : ''}>${ic(i)}</a>`).join('');
  if (r === 'respirar' && BG.run) { const c = $('#bc'), ph = PATTERNS[S.ui.pattern].ph[BG.i]; if (c && ph) { c.style.transitionDuration = '0s'; c.style.transform = `scale(${ph[2]})`; $('#bcl').textContent = ph[0]; } }
  tick();
}

/* ---------- atualizações ao vivo (sem redesenhar a tela) */
function tick() {
  const d = day(), p = S.profile, A = S.active, b = HR.live();
  if (A && A.running && b && (!A.hr.length || Date.now() - A.hr[A.hr.length - 1][0] > 5000)) A.hr.push([Date.now(), b]);
  const v = {
    steps: fmt(d.steps), stepsPct: Math.round(d.steps / p.stepGoal * 100) + '%', dist: fmt(d.dist / 1000, 2), kcal: fmt(d.kcal), amin: fmt(d.activeMin),
    hr: b || '--', ppg: PPG.state === 'run' ? (PPG.bpm || '--') : null, ppgMsg: PPG.msg,
    bleft: BG.run ? hms(BG.end - Date.now()) : '', bmeas: BM.t0 ? hms(BM.dur - (Date.now() - BM.t0)) : null,
  };
  if (A) {
    const el = elapsed(A), dist = sessDist(A);
    Object.assign(v, { timer: hms(el), sdist: fmt(dist / 1000, 2), space: dist > 50 ? pace((el / 1000) / (dist / 1000)) : '--:--', cpace: pace(Geo.curPace()), ssteps: fmt(A.steps), cad: Steps.cadence() || '--', gps: gpsTxt(), rest: A.rest ? hms(A.rest - Date.now()) : '', zone: b ? 'Z' + zoneOf(b) + ' · ' + ZONES[zoneOf(b) - 1][1] : null });
  }
  document.querySelectorAll('[data-b]').forEach(e => { const k = e.dataset.b; if (v[k] != null && e.textContent !== String(v[k])) e.textContent = v[k]; });
  const w = { stepsW: clamp(d.steps / p.stepGoal, 0, 1) * 100, ppgW: PPG.prog * 100 };
  document.querySelectorAll('[data-w]').forEach(e => { e.style.width = w[e.dataset.w] + '%'; });
  const rg = document.querySelector('.hero [data-ring]'); if (rg) rg.style.strokeDashoffset = rg.dataset.ring * (1 - clamp(d.steps / p.stepGoal, 0, 1));
  const zb = document.querySelector('[data-zone]'); if (zb) [...zb.children].forEach((z, i) => z.classList.toggle('on', !!b && zoneOf(b) > i));
  if (A && A.type !== 'academia' && route() === 'treino') { const rb = $('#routeBox'); if (rb && A.route.length !== +rb.dataset.n) { rb.dataset.n = A.route.length; rb.innerHTML = routeSvg(A.route); } }
}
setInterval(tick, 1000);
setInterval(() => { if (S.active) save(); }, 10000);

/* ---------- eventos */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, v = el.dataset.v;
  if (el.tagName === 'A') e.preventDefault();
  try {
    switch (a) {
      case 'sex': S.profile.sex = v; save(); el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
      case 'steps': if (Steps.on) { Steps.stop(); toast('Contador pausado'); } else { await Steps.start(); toast('Contando passos'); } render(); break;
      case 'start': await startSession(v); break;
      case 'pause': togglePause(); break;
      case 'finish': if (confirm('Finalizar e salvar o treino?')) finishSession(); break;
      case 'discard': if (confirm('Descartar este treino? Nada será salvo.')) discardSession(); break;
      case 'sess': showSession(v); break;
      case 'close': closeModal(); break;
      case 'sessdel': if (confirm('Apagar este treino?')) { S.sessions = S.sessions.filter(s => s.id !== v); save(); closeModal(); render(); } break;
      case 'exadd': { let n = $('#exsel').value; if (n === '__') n = (prompt('Nome do exercício:') || '').trim(); if (!n) break; const le = lastEx(n), f = le && le.sets[0]; S.active.ex.push({ n, sets: [{ r: f ? f.r : 10, kg: f ? f.kg : '', ok: false }] }); save(); render(); break; }
      case 'exdel': if (confirm('Remover este exercício?')) { S.active.ex.splice(+v, 1); save(); render(); } break;
      case 'setadd': { const ex = S.active.ex[+v], l = ex.sets[ex.sets.length - 1]; ex.sets.push({ r: l ? l.r : 10, kg: l ? l.kg : '', ok: false }); save(); render(); break; }
      case 'setok': { const x = S.active.ex[+el.dataset.e].sets[+el.dataset.s]; x.ok = !x.ok; save(); if (x.ok) { vibrate(30); startRest(S.ui.lastRest || 90); } else render(); break; }
      case 'rest': { if (v[0] === '+' || v[0] === '-') { const left = Math.max(5000, S.active.rest - Date.now() + (+v) * 1000); startRest(Math.round(left / 1000)); } else { S.ui.lastRest = +v; startRest(+v); } break; }
      case 'restx': clearTimeout(restT); S.active.rest = 0; save(); render(); break;
      case 'ppg': if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Câmera não disponível neste navegador'); break; } await PPG.start(); break;
      case 'ppgx': PPG.cancel(); break;
      case 'ppgctx': PPG.result.ctx = v; S.ui.hrCtx = v; render(); break;
      case 'ppgsave': S.hr.push(PPG.result); markStart(); PPG.state = 'idle'; PPG.result = null; save(); toast('Medição salva'); render(); break;
      case 'bt': await HR.connect(); toast('Sensor conectado'); render(); break;
      case 'btoff': HR.disconnect(); render(); break;
      case 'hrsave': { const b = HR.live(); if (!b) { toast('Sem leitura do sensor ainda'); break; } const s = HR.rrStats(); S.hr.push({ t: Date.now(), bpm: b, src: 'bluetooth', ctx: S.active ? 'treino' : 'repouso', cv: s ? +s.cv.toFixed(3) : null, rmssd: s ? Math.round(s.rmssd) : null, q: 'boa' }); save(); toast('Leitura salva'); render(); break; }
      case 'hrman': { const b = +$('#hrman').value; if (!(b >= 25 && b <= 230)) { toast('Digite um valor entre 25 e 230'); break; } S.hr.push({ t: Date.now(), bpm: b, src: 'manual', ctx: $('#hrmanctx').value, cv: null }); save(); toast('Anotado'); render(); break; }
      case 'btab': S.ui.breathTab = v; save(); render(); break;
      case 'pat': S.ui.pattern = v; save(); render(); break;
      case 'bmin': S.ui.bmin = +v; save(); render(); break;
      case 'bstart': BG.begin(); break;
      case 'bstop': BG.finish(false); break;
      case 'bmsens': await BM.startSensor(); break;
      case 'bmtap': BM.startTap(); break;
      case 'btap': BM.tap(); break;
      case 'bmx': BM.cancel(); break;
      case 'bmsave': S.breath.push(BM.res); markStart(); BM.mode = null; BM.res = null; save(); toast('Respiração salva'); render(); break;
      case 'copy': { const t = summaryText(); try { await navigator.clipboard.writeText(t); toast('Resumo copiado'); } catch (er) { modal(`<h2 class="h2">Copie o resumo</h2><textarea class="inp" style="height:50dvh;padding:12px;margin-top:12px;font-size:12px" readonly>${esc(t)}</textarea>`); } break; }
      case 'export': { const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = `pulso-backup-${today()}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); break; }
      case 'reset': if (confirm('Apagar TODOS os dados? Isso não pode ser desfeito.') && confirm('Tem certeza?')) { Steps.stop(); Geo.stop(); localStorage.removeItem(KEY); S = clone(DEF); location.hash = ''; render(); } break;
    }
  } catch (err) { if (err && err.name !== 'NotFoundError') toast(err.message || 'Algo deu errado'); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.in && S.active) { const x = S.active.ex[+t.dataset.e].sets[+t.dataset.s]; x[t.dataset.in] = t.value; saveSoon(); }
});
document.addEventListener('change', e => {
  const f = e.target.form;
  if (f && f.id === 'pf') { const p = S.profile, fd = new FormData(f); p.name = (fd.get('name') || '').trim() || p.name; ['age', 'weight', 'height', 'stepGoal'].forEach(k => { const n = +fd.get(k); if (n > 0) p[k] = n; }); save(); toast('Perfil salvo'); }
  if (e.target.id === 'imp') {
    const file = e.target.files[0]; if (!file) return;
    file.text().then(txt => { const d = JSON.parse(txt); if (!d || !d.profile || !Array.isArray(d.sessions)) throw 0; S = Object.assign(clone(DEF), d, { active: null }); save(); toast('Backup importado'); render(); }).catch(() => toast('Arquivo inválido'));
  }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'onbf') return; e.preventDefault();
  const fd = new FormData(e.target), p = S.profile;
  p.name = fd.get('name').trim(); p.age = +fd.get('age'); p.weight = +fd.get('weight'); p.height = +fd.get('height');
  save(); location.hash = '#inicio'; render();
});
window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });
window.addEventListener('beforeunload', save);

/* ---------- retomar estado */
if (S.active) {
  if (S.active.type !== 'academia') { Geo.marks = []; Geo.start(); Steps.start().catch(() => { }); }
  if (S.active.rest > Date.now()) startRest(Math.round((S.active.rest - Date.now()) / 1000)); else S.active.rest = 0;
}
else if (S.ui.stepsWanted && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission !== 'function') Steps.start().catch(() => { });
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
