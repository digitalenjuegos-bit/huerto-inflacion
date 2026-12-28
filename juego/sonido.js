/* Sonidos propios, sintetizados con Web Audio (sin archivos). */
import { LS } from '../base/config.js';

let ctx = null, mudo = localStorage.getItem(LS + 'mudo') === '1';
function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); ctx.addEventListener('statechange', () => { if (ctx.state === 'running') listosM.forEach(f => f()); }); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
addEventListener('pointerdown', () => ac(), { once: true, capture: true });
export const estaMudo = () => mudo;
export function alternarMudo() { mudo = !mudo; if (saleM) saleM.gain.value = mudo ? 0 : 1; localStorage.setItem(LS + 'mudo', mudo ? '1' : '0'); return mudo; }
function tono(f, dur, { tipo = 'sine', vol = 0.15, a = 0, fin = null, escena = false } = {}) {
  const c = ac(); if (!c || mudo) return;
  const t = c.currentTime + a, o = c.createOscillator(), g = c.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (fin) o.frequency.exponentialRampToValueAtTime(fin, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(escena ? corte(c) : c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function soplo(dur, { vol = 0.08, f = 400, fin = 900, q = 0.8, a = 0 } = {}) {   /* aire: ruido filtrado */
  const c = ac(); if (!c || mudo) return;
  const t = c.currentTime + a, b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; k.type = 'bandpass'; k.Q.value = q; k.frequency.setValueAtTime(f, t); k.frequency.exponentialRampToValueAtTime(fin, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(k).connect(g).connect(corte(c)); s.start(t);
}
/* Las escenas pasan por una salida propia: SALTAR calla lo que ya estaba programado */
let saleC = null; const corte = c => { if (!saleC) { saleC = c.createGain(); saleC.connect(c.destination); } return saleC; };
export const callarEscena = () => { if (saleC) { saleC.disconnect(); saleC = null; } };
export const sonar = {
  poner() { tono(260, 0.1, { tipo: 'triangle', vol: 0.18, fin: 180 }); },
  disparo() { tono(720, 0.05, { tipo: 'square', vol: 0.03, fin: 520 }); },
  estallar() { tono(140, 0.3, { tipo: 'sawtooth', vol: 0.1, fin: 50 }); tono(620, 0.18, { tipo: 'triangle', vol: 0.09, a: 0.02, fin: 160 }); },
  curar() { tono(660, 0.1, { tipo: 'sine', vol: 0.06 }); tono(880, 0.12, { tipo: 'sine', vol: 0.06, a: 0.08 }); },
  golpe() { tono(180, 0.06, { tipo: 'triangle', vol: 0.06 }); },
  detenida() { tono(520, 0.08, { tipo: 'triangle', vol: 0.1 }); tono(780, 0.1, { tipo: 'triangle', vol: 0.08, a: 0.06 }); },
  moneda() { tono(990, 0.06, { tipo: 'square', vol: 0.04 }); tono(1320, 0.08, { tipo: 'square', vol: 0.04, a: 0.05 }); },
  puesto() { tono(300, 0.25, { tipo: 'sawtooth', vol: 0.08, fin: 120 }); },
  acierto() { [523, 659, 784].forEach((f, i) => tono(f, 0.16, { tipo: 'triangle', vol: 0.14, a: i * 0.09 })); },
  fallo() { tono(330, 0.18, { tipo: 'triangle', vol: 0.12 }); tono(247, 0.3, { tipo: 'triangle', vol: 0.12, a: 0.15 }); },
  oleada() { [392, 392, 523].forEach((f, i) => tono(f, 0.14, { tipo: 'square', vol: 0.05, a: i * 0.16 })); },
  barrer() { tono(900, 0.35, { tipo: 'sawtooth', vol: 0.05, fin: 200 }); tono(500, 0.3, { tipo: 'triangle', vol: 0.08, a: 0.05, fin: 1000 }); },
  nada() { tono(150, 0.12, { tipo: 'sawtooth', vol: 0.05 }); },
  /* Escenas de entrada y final (cine.js) */
  calma() { [523, 659, 784, 659].forEach((f, i) => tono(f, 0.3, { tipo: 'triangle', vol: 0.07, a: i * 0.24, escena: true })); },
  llega() { soplo(2.4, { vol: 0.16, f: 180, fin: 620 }); [98, 104, 117].forEach((f, i) => tono(f, 0.7, { tipo: 'sawtooth', vol: 0.07, a: 0.3 + i * 0.5, escena: true })); },
  suelta() { tono(880, 0.3, { tipo: 'triangle', vol: 0.08, fin: 330, escena: true }); },
  cae() { tono(150, 0.14, { tipo: 'triangle', vol: 0.14, fin: 70, escena: true }); },
  brota() { tono(300, 0.13, { tipo: 'triangle', vol: 0.12, fin: 720, escena: true }); },
  hincha() { tono(160, 0.9, { tipo: 'sawtooth', vol: 0.05, fin: 520, escena: true }); },
  fuga() { soplo(2.3, { vol: 0.2, f: 2600, fin: 900, q: 1.6 }); tono(980, 2.2, { tipo: 'sawtooth', vol: 0.035, fin: 260, escena: true }); },
  revienta() { soplo(0.7, { vol: 0.4, f: 900, fin: 120, q: 0.5 }); tono(170, 0.5, { tipo: 'triangle', vol: 0.2, fin: 40, escena: true }); },
  fiesta() { [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tono(f, i === 6 ? 0.7 : 0.17, { tipo: 'triangle', vol: 0.12, a: i * 0.15, escena: true })); },
  escapa() { [392, 330, 294, 262].forEach((f, i) => tono(f, 0.3, { tipo: 'triangle', vol: 0.1, a: i * 0.24, escena: true })); }
};

/* Salida para la música de la sala (musica.js): respeta el botón de sonido */
let saleM = null; const listosM = [];
export const salidaSonido = abrir => { if (abrir) ac(); if (!ctx) return null; if (!saleM) { saleM = ctx.createGain(); saleM.gain.value = mudo ? 0 : 1; saleM.connect(ctx.destination); } return { c: ctx, a: saleM }; };
export const alPreparar = f => { listosM.push(f); };
