/* ══════════════════════════════════════════════════════════════════════════
   Muralla del Mercado — juego original de defensa por calles (género «defensa
   por carriles»), con arte, nombres y reglas propias.

   La plaza tiene 5 calles que llegan a 5 puestos del mercado. Antes de cada oleada
   el estudiante responde una pregunta: si acierta recibe 100 monedas; si falla, 25
   y la oleada trae más alzas de precios. Con las monedas invierte en instituciones
   (taller, torre de bonos, muro de reservas, ancla de precios) que se colocan en
   la cuadrícula. Un monstruo de la inflación que llega a un puesto lo cierra.
   Ranking: aciertos (ocultos), luego puestos a salvo, luego alzas detenidas.
   ══════════════════════════════════════════════════════════════════════════ */
import { iniciarEvaluacion } from '../base/estudiante.js';
import { sonar, alternarMudo, estaMudo } from './sonido.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/* ══════════ Reglas ══════════ */
const FILAS = 5, COLS = 9;
const INST = {
  taller: { nombre: 'Calabaza Ahorro', icono: '🎃', costo: 50, vida: 5, cada: 7, recarga: 3, desc: 'Ahorra 25 monedas' },
  torre:  { nombre: 'Mazorca Bonos', icono: '🌽', costo: 100, vida: 5, cada: 1.4, recarga: 3, desc: 'Lanza granos-bono' },
  muro:   { nombre: 'Papa Reserva', icono: '🥔', costo: 50, vida: 18, recarga: 10, desc: 'Aguanta y frena' },
  ancla:  { nombre: 'Coliflor Ancla', icono: '🥦', costo: 150, vida: 5, cada: 2, recarga: 12, desc: 'Congela precios' }
};
const ORDEN = ['taller', 'torre', 'muro', 'ancla'];
/* Monstruos de la inflación: diseños propios (blobs con cuernos de etiqueta de precio) */
const ALZAS = {
  alza:     { nombre: 'Inflatón', vida: 7, vel: 0.32, color: '#8e5bd6', oscuro: '#5e3596' },
  veloz:    { nombre: 'Especulín', vida: 5, vel: 0.62, color: '#f08a2c', oscuro: '#b25a10' },
  blindada: { nombre: 'Burbujón', vida: 18, vel: 0.26, color: '#d94a6a', oscuro: '#8f2340' }
};
const DIF = { suave: { vida: 0.8, extra: 0 }, normal: { vida: 1, extra: 1 }, dificil: { vida: 1.25, extra: 2 } };

/* ══════════ Lienzo ══════════ */
const canvas = $('mmEscena'), ctx = canvas.getContext('2d');
let W = 0, H = 0, celda = 60, x0 = 0, y0 = 0, dpr = 1;
function medir() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const arriba = 64, abajo = document.body.classList.contains('en-portada') ? 0 : (W < 600 ? 92 : 104);
  celda = Math.floor(Math.min(W / (COLS + 1.9), (H - arriba - abajo) / FILAS));
  x0 = Math.round((W - celda * (COLS + 1.9)) / 2 + celda * 1.25);
  y0 = Math.round(arriba + (H - arriba - abajo - celda * FILAS) / 2);
}
addEventListener('resize', medir); medir();

/* ══════════ Dibujo: calle con faroles, huerto, verduras y monstruos (todo propio) ══════════ */
let barridas = [];   /* escobas en marcha (se declara aquí porque la portada ya dibuja la plaza) */
const PALETA_TOLDO = ['#e4513f', '#2f7de1', '#f2b632', '#3bb273', '#9b59d0'];
function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function elip(x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill(); }
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function ojos(x, y, r, mira = 0, enojo = false) {
  ctx.fillStyle = '#fff'; circ(x - r * 1.1, y, r); circ(x + r * 1.1, y, r);
  ctx.fillStyle = '#1b2540'; circ(x - r * 1.1 + mira * r * 0.4, y + r * 0.1, r * 0.5); circ(x + r * 1.1 + mira * r * 0.4, y + r * 0.1, r * 0.5);
  ctx.fillStyle = '#fff'; circ(x - r * 1.25 + mira * r * 0.4, y - r * 0.15, r * 0.17); circ(x + r * 0.95 + mira * r * 0.4, y - r * 0.15, r * 0.17);
  if (enojo) { ctx.strokeStyle = '#1b2540'; ctx.lineWidth = Math.max(2, r * 0.35); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 2, y - r * 1.5); ctx.lineTo(x - r * 0.4, y - r * 0.9); ctx.moveTo(x + r * 2, y - r * 1.5); ctx.lineTo(x + r * 0.4, y - r * 0.9); ctx.stroke(); }
}
function sonrisa(x, y, r) { ctx.strokeStyle = '#1b2540'; ctx.lineWidth = Math.max(2, r * 0.25); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
function plaza(t) {
  /* Cielo de atardecer, casas y faroles */
  const cielo = ctx.createLinearGradient(0, 0, 0, y0);
  cielo.addColorStop(0, '#7db7e8'); cielo.addColorStop(1, '#ffd9a8');
  ctx.fillStyle = cielo; ctx.fillRect(0, 0, W, y0);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  const nube = (x, y, s) => { circ(x, y, s); circ(x + s, y - s * 0.4, s * 1.2); circ(x + s * 2.2, y, s); };
  nube(((t / 90) % (W + 200)) - 100, y0 * 0.25, 18); nube(((t / 140 + W / 2) % (W + 200)) - 100, y0 * 0.45, 14);
  for (let k = 0; k * 90 < W + 90; k++) {   /* casitas del barrio */
    const hx = k * 90 - 20, hh = 40 + ((k * 37) % 30);
    ctx.fillStyle = ['#c98b6b', '#e0b06a', '#9fb3c8', '#d79b9b'][k % 4]; ctx.fillRect(hx, y0 - hh, 70, hh);
    ctx.fillStyle = '#7a4b3a'; ctx.beginPath(); ctx.moveTo(hx - 6, y0 - hh); ctx.lineTo(hx + 35, y0 - hh - 26); ctx.lineTo(hx + 76, y0 - hh); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.fillRect(hx + 12, y0 - hh + 12, 12, 12); ctx.fillRect(hx + 44, y0 - hh + 12, 12, 12);
  }
  /* Vereda y faroles */
  ctx.fillStyle = '#b9b2a6'; ctx.fillRect(0, y0 - 10, W, 10);
  for (let k = 0; k < 4; k++) { const lx = x0 + (k * 3 + 1) * celda; ctx.fillStyle = '#3d4654'; ctx.fillRect(lx, y0 - 70, 5, 62); rr(lx - 7, y0 - 82, 19, 14, 4); ctx.fillStyle = 'rgba(255,224,122,' + (0.7 + 0.3 * Math.sin(t / 400 + k)) + ')'; circ(lx + 2.5, y0 - 75, 5); }
  /* Huerto: 5 calles de tierra con surcos (no es césped) */
  ctx.fillStyle = '#d8c3a0'; ctx.fillRect(0, y0, W, H - y0);
  for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) {
    ctx.fillStyle = (f + c) % 2 ? '#a7744a' : '#b5814f';
    ctx.fillRect(x0 + c * celda, y0 + f * celda, celda, celda);
    ctx.fillStyle = 'rgba(70,40,20,.18)';
    for (let k = 1; k < 4; k++) ctx.fillRect(x0 + c * celda + 4, y0 + f * celda + k * celda / 4, celda - 8, 2);
  }
  ctx.fillStyle = '#6e9e3a'; for (let c = 0; c <= COLS; c++) for (let f = 0; f <= FILAS; f++) circ(x0 + c * celda, y0 + f * celda, 2.2);
  /* Puestos del mercado (a la izquierda): lo que hay que proteger */
  for (let f = 0; f < FILAS; f++) {
    const x = x0 - celda * 1.1, y = y0 + f * celda + celda * 0.12, w = celda * 0.95, h = celda * 0.76;
    const abierto = st.puestos[f];
    ctx.fillStyle = abierto ? '#fff8ea' : '#cfc6b8'; ctx.fillRect(x, y + h * 0.35, w, h * 0.65);
    ctx.fillStyle = abierto ? '#8a5a32' : '#9c8f80'; ctx.fillRect(x, y + h * 0.9, w, h * 0.1);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = abierto ? (k % 2 ? '#fff' : PALETA_TOLDO[f]) : (k % 2 ? '#ddd' : '#a59c90'); ctx.fillRect(x + k * w / 4, y, w / 4, h * 0.36); }
    if (abierto) { ctx.fillStyle = '#f2b632'; circ(x + w * 0.3, y + h * 0.62, celda * 0.08); ctx.fillStyle = '#3bb273'; circ(x + w * 0.55, y + h * 0.65, celda * 0.08); ctx.fillStyle = '#e4513f'; circ(x + w * 0.76, y + h * 0.62, celda * 0.08); }
    else { ctx.fillStyle = '#5b5248'; ctx.font = 'bold ' + Math.round(celda * 0.16) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('CERRADO', x + w / 2, y + h * 0.7); }
    /* Escoba de emergencia: barre la calle una sola vez */
    const e = st.escobas && st.escobas[f];
    if (e === true) dibujarEscoba(x0 - celda * 0.05, y0 + f * celda + celda * 0.5, celda * 0.5, 0);
  }
  barridas.forEach(b => dibujarEscoba(x0 + b.x * celda, y0 + b.f * celda + celda * 0.5, celda * 0.6, Math.sin(t / 60) * 0.4));
}
function dibujarEscoba(x, y, s, giro) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5 + giro);
  ctx.fillStyle = '#9a6a3a'; ctx.fillRect(-s * 0.05, -s * 0.6, s * 0.1, s * 0.8);
  ctx.fillStyle = '#e9c46a'; ctx.beginPath(); ctx.moveTo(-s * 0.25, s * 0.15); ctx.lineTo(s * 0.25, s * 0.15); ctx.lineTo(s * 0.32, s * 0.55); ctx.lineTo(-s * 0.32, s * 0.55); ctx.fill();
  ctx.fillStyle = '#c0392b'; ctx.fillRect(-s * 0.26, s * 0.12, s * 0.52, s * 0.08);
  ctx.restore();
}
/* Verduras defensoras */
function dibujarInst(i, t) {
  const x = x0 + i.c * celda, y = y0 + i.f * celda, s = celda;
  const resp = Math.sin(t / 300 + i.c + i.f) * s * 0.015;   /* respiración */
  ctx.save(); ctx.translate(x + s / 2, y + s / 2 + resp);
  if (i.golpeT > 0) ctx.translate((Math.random() - 0.5) * 3, 0);
  const nace = i.nace != null ? Math.min(1, (t - i.nace) / 260) : 1;   /* «plop» al plantar */
  const sx = (1 + Math.sin(nace * Math.PI) * 0.25) * (i.golpeT > 0 ? 1.06 : 1), sy = (0.6 + 0.4 * nace) * (i.golpeT > 0 ? 0.94 : 1);
  ctx.translate(0, s * 0.38); ctx.scale(sx, sy); ctx.translate(0, -s * 0.38);
  ctx.fillStyle = 'rgba(0,0,0,.15)'; elip(0, s * 0.38, s * 0.3, s * 0.07);
  if (i.tipo === 'taller') {   /* Calabaza Ahorro: calabaza-alcancía con ranura y moneda */
    ctx.fillStyle = '#e97f1e'; elip(-s * 0.15, s * 0.08, s * 0.17, s * 0.27); elip(s * 0.15, s * 0.08, s * 0.17, s * 0.27);
    ctx.fillStyle = '#f59a3a'; elip(0, s * 0.08, s * 0.2, s * 0.29);
    ctx.fillStyle = '#4f7d24'; rr(-s * 0.04, -s * 0.3, s * 0.08, s * 0.12, 3);
    ctx.fillStyle = '#7a3d0c'; rr(-s * 0.1, -s * 0.19, s * 0.2, s * 0.035, 2);   /* ranura */
    const sube = ((t / 700 + i.c * 0.3) % 1); ctx.globalAlpha = 1 - sube; ctx.fillStyle = '#ffd35a'; circ(0, -s * 0.24 - sube * s * 0.25, s * 0.07); ctx.globalAlpha = 1;
    ojos(0, s * 0.02, s * 0.055); sonrisa(0, s * 0.1, s * 0.07);
  } else if (i.tipo === 'torre') {   /* Mazorca Bonos: maíz con boca-cañón */
    ctx.fillStyle = '#6fae3c'; ctx.beginPath(); ctx.moveTo(-s * 0.22, s * 0.34); ctx.quadraticCurveTo(-s * 0.3, -s * 0.05, -s * 0.05, -s * 0.15); ctx.lineTo(-s * 0.02, s * 0.34); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.2, s * 0.34); ctx.quadraticCurveTo(s * 0.26, s * 0.0, s * 0.06, -s * 0.12); ctx.lineTo(0, s * 0.34); ctx.fill();
    ctx.fillStyle = '#f5cf3a'; elip(0, -s * 0.02, s * 0.15, s * 0.32);
    ctx.fillStyle = '#e3b520'; for (let k = -2; k <= 2; k++) for (let j = -1; j <= 1; j++) circ(j * s * 0.07, k * s * 0.1 - s * 0.02, s * 0.025);
    ctx.fillStyle = '#fff3a8'; elip(-s * 0.05, -s * 0.18, s * 0.03, s * 0.07);
    ojos(0, -s * 0.12, s * 0.05, 1);
    ctx.fillStyle = '#7a4a10'; elip(s * 0.08, s * 0.02, s * 0.06, s * 0.045);   /* boca que dispara */
  } else if (i.tipo === 'muro') {   /* Papa Reserva: papa grande con casco de alcancía */
    const dano = 1 - i.vida / INST.muro.vida;
    ctx.fillStyle = '#c9995a'; elip(0, s * 0.05, s * 0.3, s * 0.33);
    ctx.fillStyle = '#b08045'; circ(-s * 0.15, s * 0.2, s * 0.03); circ(s * 0.12, s * 0.25, s * 0.025); circ(s * 0.18, -s * 0.05, s * 0.025);
    ctx.fillStyle = '#8a95a3'; ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.24, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd35a'; circ(0, -s * 0.24, s * 0.055);
    ojos(0, 0, s * 0.055, -0.3, true); ctx.fillStyle = '#5a3a1a'; rr(-s * 0.07, s * 0.13, s * 0.14, s * 0.03, 2);
    if (dano > 0.4) { ctx.strokeStyle = '#6b4a28'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * 0.1, s * 0.0); ctx.lineTo(s * 0.18, s * 0.12); ctx.lineTo(s * 0.12, s * 0.22); ctx.stroke(); }
  } else if (i.tipo === 'ancla') {   /* Coliflor Ancla: coliflor escarchada con bufanda */
    ctx.fillStyle = '#5f9e3a'; elip(-s * 0.2, s * 0.18, s * 0.12, s * 0.2, 0.5); elip(s * 0.2, s * 0.18, s * 0.12, s * 0.2, -0.5);
    ctx.fillStyle = '#eef7fb'; [[0, -0.12, 0.17], [-0.15, -0.02, 0.14], [0.15, -0.02, 0.14], [-0.08, 0.08, 0.15], [0.08, 0.08, 0.15]].forEach(([a, b, r]) => circ(a * s, b * s, r * s));
    ctx.fillStyle = '#bfe6f5'; circ(-s * 0.06, -s * 0.18, s * 0.04); circ(s * 0.1, -s * 0.08, s * 0.035);
    ctx.fillStyle = '#2f7de1'; rr(-s * 0.18, s * 0.17, s * 0.36, s * 0.07, 3); rr(s * 0.08, s * 0.2, s * 0.07, s * 0.14, 2);
    ojos(0, 0.02 * s, s * 0.05, 1); ctx.fillStyle = '#1b2540'; circ(s * 0.03, s * 0.11, s * 0.025);
  }
  if (i.vida < INST[i.tipo].vida) { ctx.fillStyle = '#0005'; ctx.fillRect(-s * 0.3, s * 0.42, s * 0.6, 5); ctx.fillStyle = '#3bb273'; ctx.fillRect(-s * 0.3, s * 0.42, s * 0.6 * Math.max(0, i.vida) / INST[i.tipo].vida, 5); }
  ctx.restore();
}
/* Monstruos de la inflación */
function dibujarAlza(a, t) {
  const d = ALZAS[a.tipo], s = celda, x = x0 + a.x * celda, y = y0 + a.f * celda + s / 2;
  const paso = Math.sin(t / 140 + a.id * 1.7), r = s * (a.tipo === 'veloz' ? 0.2 : a.tipo === 'blindada' ? 0.29 : 0.24);
  const color = a.golpeT > 0 ? '#fff' : (a.lentoT > 0 ? '#9fd9ee' : d.color), oscuro = a.lentoT > 0 ? '#4f9fbd' : d.oscuro;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.15)'; elip(0, s * 0.36, r * 1.05, s * 0.06);
  /* patitas */
  ctx.fillStyle = oscuro; rr(-r * 0.6 + paso * 3, r * 0.6, r * 0.4, s * 0.16, 4); rr(r * 0.15 - paso * 3, r * 0.6, r * 0.4, s * 0.16, 4);
  /* cuerpo de gelatina que se estira al caminar */
  ctx.fillStyle = color; elip(0, -Math.abs(paso) * 2, r * (1 + paso * 0.04), r * (1.05 - paso * 0.04));
  ctx.fillStyle = 'rgba(255,255,255,.25)'; elip(-r * 0.35, -r * 0.45, r * 0.25, r * 0.15, -0.5);
  /* cuernos de etiqueta de precio con «%» */
  ctx.fillStyle = '#ffe07a';
  [[-0.5, -1], [0.45, -1]].forEach(([cx, cy]) => { ctx.save(); ctx.translate(r * cx, r * cy); ctx.rotate(cx * 0.6); rr(-r * 0.18, -r * 0.32, r * 0.36, r * 0.42, 3); ctx.fillStyle = '#a0721a'; circ(0, -r * 0.2, r * 0.05); ctx.restore(); ctx.fillStyle = '#ffe07a'; });
  ctx.fillStyle = '#8a5a12'; ctx.font = 'bold ' + Math.round(r * 0.32) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('%', -r * 0.5, -r * 1.02);
  /* un ojo grande (Inflatón y Burbujón) o dos ojos de prisa (Especulín) */
  if (a.tipo === 'veloz') ojos(-r * 0.25, -r * 0.15, r * 0.22, -1, true);
  else { ctx.fillStyle = '#fff'; circ(-r * 0.2, -r * 0.18, r * 0.36); ctx.fillStyle = '#1b2540'; circ(-r * 0.32, -r * 0.15, r * 0.17); ctx.fillStyle = '#fff'; circ(-r * 0.37, -r * 0.22, r * 0.06);
    ctx.strokeStyle = oscuro; ctx.lineWidth = Math.max(2, r * 0.1); ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.15, -r * 0.48); ctx.stroke(); }
  /* boca con dientes de sierra que «muerde» al chocar */
  const abre = a.mordiendo ? (0.5 + 0.5 * Math.sin(t / 70)) : 0.3;
  ctx.fillStyle = '#3a1530'; elip(-r * 0.25, r * 0.38, r * 0.34, r * (0.08 + 0.14 * abre));
  ctx.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { ctx.beginPath(); const bx = -r * 0.48 + k * r * 0.2; ctx.moveTo(bx, r * 0.3); ctx.lineTo(bx + r * 0.08, r * 0.42); ctx.lineTo(bx + r * 0.16, r * 0.3); ctx.fill(); }
  /* Burbujón: burbuja-escudo mientras le queda más de 40 % de vida */
  if (a.tipo === 'blindada' && a.vida > ALZAS.blindada.vida * escalaVida * 0.4) {
    ctx.strokeStyle = 'rgba(160,220,255,.9)'; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(190,235,255,.22)';
    ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 1.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; circ(-r * 0.7, -r * 0.8, r * 0.12);
  }
  if (a.tipo === 'veloz') { ctx.strokeStyle = 'rgba(240,138,44,.6)'; ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(r + 4 + k * 2, -r * 0.4 + k * r * 0.4); ctx.lineTo(r + s * 0.18 + k * 2, -r * 0.4 + k * r * 0.4); ctx.stroke(); } }
  ctx.restore();
}
function dibujarTiro(b) {
  const x = x0 + b.x * celda, y = y0 + b.f * celda + celda * 0.5;
  if (b.ancla) { ctx.fillStyle = '#bfe6f5'; circ(x, y, celda * 0.08); ctx.fillStyle = '#fff'; circ(x - 2, y - 2, celda * 0.03); }
  else { ctx.fillStyle = '#f5cf3a'; circ(x, y, celda * 0.07); ctx.fillStyle = '#b07a12'; ctx.font = 'bold ' + Math.round(celda * 0.09) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('B', x, y + 0.5); }
}
/* Aviso de entrada: «!» rojo en el borde derecho de las calles por donde llegan las próximas 2 alzas */
function avisosEntrada(t) {
  const filas = [...new Set(porSalir.slice(0, 2).map(s => s.f))], pulso = 0.6 + 0.4 * Math.sin(t / 180);
  filas.forEach(f => {
    const x = x0 + COLS * celda - celda * 0.22, y = y0 + f * celda + celda / 2;
    ctx.globalAlpha = pulso; ctx.fillStyle = '#e4513f'; circ(x, y, celda * 0.16);
    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(celda * 0.22) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, y + 1);
    ctx.globalAlpha = 1;
  });
}
function dibujarMonedas(t) {
  vuelos.forEach(m => {
    const k = Math.min(1, m.t / 0.7), x = m.x + (m.tx - m.x) * k * k, y = m.y + (m.ty - m.y) * k - Math.sin(k * Math.PI) * 40;
    ctx.fillStyle = '#f2b632'; circ(x, y, 9); ctx.fillStyle = '#b07a12'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', x, y + 0.5);
  });
}

/* ══════════ Portada ilustrada: verduras contra monstruos de la inflación (todo dibujo propio) ══════════ */
const st0 = { puestos: [true, true, true, true, true] };
let st = st0, portada = true, escalaVida = 1;
/* Dibuja un personaje del juego en grande en (cx, cy) usando las mismas funciones del juego */
function enGrande(dibujo, obj, cx, cy, tam, t) {
  const g = [x0, y0, celda]; celda = tam;
  if (dibujo === dibujarAlza) { x0 = cx; y0 = cy - tam / 2; } else { x0 = cx - tam / 2; y0 = cy - tam / 2; }
  dibujo(obj, t); [x0, y0, celda] = g;
}
const rayos = [0.32, 0.5, 0.68].map((x, k) => ({ x, fase: k * 1.7 }));
function cuadroPortada(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  /* Cielo de tormenta de precios: morado arriba, atardecer abajo */
  const cielo = ctx.createLinearGradient(0, 0, 0, H);
  cielo.addColorStop(0, '#3b2a6e'); cielo.addColorStop(0.45, '#8f5fb8'); cielo.addColorStop(0.7, '#ffb37a'); cielo.addColorStop(1, '#ffd9a8');
  ctx.fillStyle = cielo; ctx.fillRect(0, 0, W, H);
  /* Luna y destellos (rayos de «subida de precios») */
  ctx.fillStyle = 'rgba(255,245,210,.9)'; circ(W * 0.84, H * 0.12, Math.min(W, H) * 0.05);
  ctx.fillStyle = 'rgba(59,42,110,.35)'; circ(W * 0.86, H * 0.11, Math.min(W, H) * 0.045);
  rayos.forEach(r => {
    const a = Math.max(0, Math.sin(t / 700 + r.fase * 3)) ** 8; if (a < 0.05) return;
    ctx.strokeStyle = 'rgba(190,240,255,' + a + ')'; ctx.lineWidth = 4; ctx.beginPath();
    let x = W * r.x, y = 0; ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.sin(r.fase * 9 + k * 2.3) * 22); y += H * 0.06; ctx.lineTo(x, y); } ctx.stroke();
  });
  /* Flechas de precio que suben al fondo */
  for (let k = 0; k < 7; k++) { const x = (k / 7) * W + 30, y = H * 0.55 - ((t / 22 + k * 80) % (H * 0.5));
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#ff6b5a'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x - 10, y); ctx.lineTo(x - 4, y); ctx.lineTo(x - 4, y + 16); ctx.lineTo(x + 4, y + 16); ctx.lineTo(x + 4, y); ctx.lineTo(x + 10, y); ctx.fill(); }
  ctx.globalAlpha = 1;
  /* Barrio en silueta con ventanas encendidas y faroles */
  const suelo = H * 0.72;
  for (let k = 0; k * 80 < W + 80; k++) {
    const hx = k * 80 - 10, hh = H * 0.08 + ((k * 37) % 40);
    ctx.fillStyle = '#4a3768'; ctx.fillRect(hx, suelo - hh, 64, hh);
    ctx.beginPath(); ctx.moveTo(hx - 6, suelo - hh); ctx.lineTo(hx + 32, suelo - hh - 24); ctx.lineTo(hx + 70, suelo - hh); ctx.fill();
    ctx.fillStyle = (k + Math.floor(t / 1500)) % 3 ? '#ffd86b' : '#6b5a8a'; ctx.fillRect(hx + 10, suelo - hh + 12, 11, 11); ctx.fillStyle = '#ffd86b'; ctx.fillRect(hx + 40, suelo - hh + 12, 11, 11);
  }
  ctx.fillStyle = '#7d6a5a'; ctx.fillRect(0, suelo - 6, W, 8);
  /* Huerto en primer plano */
  const tierra = ctx.createLinearGradient(0, suelo, 0, H); tierra.addColorStop(0, '#9a6a40'); tierra.addColorStop(1, '#6e4626');
  ctx.fillStyle = tierra; ctx.fillRect(0, suelo, W, H - suelo);
  ctx.fillStyle = 'rgba(40,20,5,.22)'; for (let k = 1; k < 5; k++) ctx.fillRect(0, suelo + k * (H - suelo) / 5, W, 3);
  /* Personajes en grande: verduras a la izquierda, monstruos a la derecha */
  const S = Math.max(70, Math.min(W * 0.17, H * 0.16)), baseY = H - S * 0.62;
  const verduras = [['ancla', 0.07, 0.9], ['torre', 0.17, 1.25], ['taller', 0.29, 1], ['muro', 0.08, 0.85, -0.85]];
  verduras.forEach(([tipo, fx, esc, dy]) => enGrande(dibujarInst, { tipo, f: 0, c: 0, vida: INST[tipo].vida }, W * fx + S * 0.2, baseY + (dy || 0) * S - (esc - 1) * S * 0.4, S * esc, t));
  const monstruos = [['veloz', 0.71, 0.9], ['blindada', 0.84, 1.3], ['alza', 0.95, 1, -0.9]];
  monstruos.forEach(([tipo, fx, esc, dy], k) => enGrande(dibujarAlza, { id: k + 1, tipo, f: 0, x: 0, vida: 999, lentoT: 0, golpeT: 0, mordiendo: Math.sin(t / 900 + k) > 0.6 }, W * fx - Math.sin(t / 500 + k) * 6, baseY + (dy || 0) * S - (esc - 1) * S * 0.4, S * esc, t));
  /* Granos-bono volando de la mazorca hacia los monstruos */
  for (let k = 0; k < 3; k++) { const p = ((t / 1400) + k / 3) % 1, x = W * (0.24 + p * 0.5), y = baseY - S * 0.35 - Math.sin(p * Math.PI) * S * 0.6;
    ctx.fillStyle = '#f5cf3a'; circ(x, y, S * 0.07); ctx.fillStyle = '#b07a12'; ctx.font = 'bold ' + Math.round(S * 0.09) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('B', x, y + 1); }
  /* Insignia «VS» */
  const vx = W * 0.5, vy = baseY - S * 0.1, vr = S * 0.38 * (1 + Math.sin(t / 300) * 0.04);
  ctx.fillStyle = '#e4513f'; circ(vx, vy, vr); ctx.fillStyle = '#ffe07a'; circ(vx, vy, vr * 0.82);
  ctx.fillStyle = '#4e2780'; ctx.font = '900 ' + Math.round(vr * 0.85) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('VS', vx, vy + 2);
  if (portada) requestAnimationFrame(cuadroPortada);
}
requestAnimationFrame(cuadroPortada);
$('mmComo').addEventListener('click', () => { $('mmComoCapa').hidden = false; });
$('mmComoCerrar').addEventListener('click', () => { $('mmComoCapa').hidden = true; });

/* ══════════ Inicio (la base) ══════════ */
let pausado = false;
const sesion = await iniciarEvaluacion({
  raiz: $('inicio'),
  reglasExtra: 'Antes de cada oleada respondes una pregunta: si aciertas recibes 150 monedas; si fallas, solo 50 y llegan más monstruos. Invierte tus monedas en verduras defensoras para que los monstruos de la inflación no cierren los 5 puestos del mercado.',
  alAbrirDocente: () => { pausado = true; },
  alCerrarDocente: () => { pausado = false; ultimo = performance.now(); }
});
portada = false;
$('portada').hidden = true; $('mmComoCapa').hidden = true;
document.body.classList.remove('en-portada'); $('juego').hidden = false; medir();

const dif = DIF[sesion.ajustes.dificultad] || DIF.suave;
const N = sesion.preguntas.length;
const respondidas = new Set(sesion.respondidas.map(a => a.pos));
st = Object.assign({ fase: 'pregunta', qPos: null, monedas: 150, puestos: [true, true, true, true, true], escobas: [true, true, true, true, true], inst: [], detenidas: 0, oleada: 0, extra: 0, tiempoMs: 0 }, sesion.estadoGuardado || {});
let terminado = false;
const guardar = () => { if (!terminado) sesion.guardarEstado(st); };

/* ══════════ Oleadas ══════════ */
let alzas = [], tiros = [], porSalir = [], vuelos = [], chispas = [], textos = [], proxId = 1, salidaT = 0, totalOleada = 0, velocidad = 1, sacudir = 0;
const recargas = { taller: 0, torre: 0, muro: 0, ancla: 0 };
function armarOleada(n, extra) {
  /* n = 1..N. Más alzas y tipos más duros a medida que avanza la partida */
  const avance = N > 1 ? (n - 1) / (N - 1) : 0;
  escalaVida = dif.vida * (1 + avance * 0.6);
  const total = 2 + Math.round(avance * 5) + dif.extra + extra;
  const lista = [];
  for (let k = 0; k < total; k++) {
    const r = (k * 37 + n * 13) % 10, ultima = n === N && k >= total - 3;
    const tipo = avance > 0.55 && r < 3 ? 'blindada' : avance > 0.25 && r > 6 ? 'veloz' : 'alza';
    lista.push({ tipo, f: (k * 3 + n * 2) % FILAS, espera: k === 0 ? 8 : (ultima ? 0.8 : 3 - avance * 0.9) });   /* la última oleada cierra con una avalancha */
  }
  return lista;
}
function empezarOleada() {
  st.fase = 'oleada'; alzas = []; tiros = []; salidaT = 0;
  porSalir = armarOleada(st.oleada, st.extra); totalOleada = porSalir.length;
  if (!st.escobas) st.escobas = [true, true, true, true, true];
  sonar.oleada();
  if (st.oleada === N) cartel('¡ÚLTIMA OLEADA!', 'Llegan todos los monstruos juntos');
  else avisar('¡Oleada ' + st.oleada + '! Los monstruos llegan en 8 segundos: planta tus verduras.');
  guardar(); hud();
}
function salirAlzas(dt) {
  if (!porSalir.length) return;
  salidaT += dt;
  if (salidaT >= porSalir[0].espera) {
    salidaT = 0; const s = porSalir.shift(), d = ALZAS[s.tipo];
    alzas.push({ id: proxId++, tipo: s.tipo, f: s.f, x: COLS + 0.4, vida: d.vida * escalaVida, lentoT: 0, golpeT: 0, comiendo: null });
  }
}

/* ══════════ Simulación ══════════ */
function instEn(f, c) { return st.inst.find(i => i.f === f && i.c === c); }
function paso(dt) {
  salirAlzas(dt);
  /* Instituciones */
  st.inst.forEach(i => {
    i.golpeT = Math.max(0, (i.golpeT || 0) - dt);
    const d = INST[i.tipo]; if (!d.cada) return;
    i.carga = (i.carga || 0) + dt;
    if (i.tipo === 'taller') {
      if (i.carga >= d.cada) { i.carga = 0; ganar(25, x0 + (i.c + 0.5) * celda, y0 + (i.f + 0.3) * celda); }
    } else if (i.carga >= d.cada && alzas.some(a => a.f === i.f && a.x > i.c + 0.3 && a.x < COLS + 0.3)) {
      i.carga = 0; tiros.push({ f: i.f, x: i.c + 0.75, ancla: i.tipo === 'ancla' }); sonar.disparo();
    }
  });
  /* Tiros */
  tiros.forEach(b => {
    b.x += 5 * dt;
    const a = alzas.find(a => a.f === b.f && Math.abs(a.x - b.x) < 0.3 && a.vida > 0);
    if (a) {
      a.vida -= b.ancla ? 1.5 : 1; a.golpeT = 0.08; if (b.ancla) a.lentoT = 3; b.fin = true; sonar.golpe();
      if (!a.mordiendo) a.x = Math.min(COLS + 0.4, a.x + (a.tipo === 'blindada' ? 0.02 : 0.06));   /* retroceso */
      chispear(x0 + a.x * celda - celda * 0.2, y0 + (a.f + 0.5) * celda, b.ancla ? '#bfe6f5' : '#f5cf3a', 5);
    }
    if (b.x > COLS + 0.6) b.fin = true;
  });
  tiros = tiros.filter(b => !b.fin);
  /* Alzas */
  alzas.forEach(a => {
    a.golpeT = Math.max(0, a.golpeT - dt); a.lentoT = Math.max(0, a.lentoT - dt);
    const c = Math.floor(a.x - 0.35), delante = c >= 0 && c < COLS ? instEn(a.f, c) : null;
    a.mordiendo = !!(delante && a.x - (c + 1) < 0.4);
    /* No se apilan: si el monstruo de adelante en la misma calle está muy cerca, espera */
    const tapon = alzas.some(o => o !== a && o.f === a.f && o.x < a.x && a.x - o.x < 0.42 && o.vida > 0);
    if (a.mordiendo) {   /* choca con una verdura: la muerde */
      delante.vida -= dt * (a.tipo === 'blindada' ? 1.4 : 1); delante.golpeT = 0.1;
      if (Math.random() < dt * 4) chispear(x0 + (c + 0.8) * celda, y0 + (a.f + 0.45) * celda, '#7fbf4a', 2);
      if (delante.vida <= 0) { st.inst = st.inst.filter(i => i !== delante); avisar('Un monstruo se comió tu ' + INST[delante.tipo].nombre + ' en la calle ' + (a.f + 1) + '.'); }
    } else if (!tapon) a.x -= ALZAS[a.tipo].vel * (a.lentoT > 0 ? 0.5 : 1) * dt;
    if (a.x < -0.15 && st.escobas[a.f] === true) {   /* la escoba de emergencia barre toda la calle */
      st.escobas[a.f] = false; barridas.push({ f: a.f, x: -0.2 }); sonar.barrer(); sacudir = 0.25;
      avisar('¡La escoba barrió la calle ' + (a.f + 1) + '! Ya no queda escoba en esa calle.'); guardar();
    } else if (a.x < -0.15) {   /* llegó al puesto */
      a.vida = -99; a.llego = true; sacudir = 0.4;
      if (st.puestos[a.f]) { st.puestos[a.f] = false; sonar.puesto(); avisar('¡Un monstruo de la inflación cerró el puesto de la calle ' + (a.f + 1) + '!'); }
    }
  });
  /* Escobas en marcha: avanzan por la calle y barren a los monstruos que tocan */
  barridas.forEach(b => { b.x += 6 * dt; alzas.forEach(a => { if (a.f === b.f && Math.abs(a.x - b.x) < 0.5 && a.vida > 0) { a.vida = 0; a.barrida = true; } }); });
  barridas = barridas.filter(b => b.x < COLS + 0.5);
  alzas.forEach(a => { if (a.vida <= 0 && !a.llego && !a.contada) {
    a.contada = true; const px = x0 + a.x * celda, py = y0 + (a.f + 0.5) * celda;
    if (a.barrida) { chispear(px, py, '#e9c46a', 8); return; }   /* lo barrido por la escoba no cuenta en el ranking */
    st.detenidas++; sonar.detenida();
    chispear(px, py, ALZAS[a.tipo].color, 12, 1.6); textos.push({ x: px, y: py - celda * 0.3, t: 0, txt: '¡Precio estable!' });
    if (Math.random() < 0.35) ganar(10, px, py);
  } });
  alzas = alzas.filter(a => a.vida > 0);
  moverEfectos(dt);
  if (!porSalir.length && !alzas.length && !barridas.length) finOleada();
}
function chispear(x, y, color, n, fuerza = 1) {
  for (let k = 0; k < n; k++) { const ang = Math.random() * Math.PI * 2, v = (40 + Math.random() * 90) * fuerza; chispas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 40, t: 0, vida: 0.45 + Math.random() * 0.3, color, r: 2 + Math.random() * 3 }); }
  if (chispas.length > 260) chispas.splice(0, chispas.length - 260);
}
function moverEfectos(dt) {
  vuelos.forEach(m => { m.t += dt; }); vuelos = vuelos.filter(m => m.t < 0.7);
  chispas.forEach(c => { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; }); chispas = chispas.filter(c => c.t < c.vida);
  textos.forEach(o => { o.t += dt; o.y -= 30 * dt; }); textos = textos.filter(o => o.t < 1.1);
  sacudir = Math.max(0, sacudir - dt);
}
function dibujarEfectos() {
  chispas.forEach(c => { ctx.globalAlpha = 1 - c.t / c.vida; ctx.fillStyle = c.color; circ(c.x, c.y, c.r); }); ctx.globalAlpha = 1;
  textos.forEach(o => { ctx.globalAlpha = 1 - o.t / 1.1; ctx.font = '800 ' + Math.round(celda * 0.2) + 'px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#1b2540'; ctx.strokeText(o.txt, o.x, o.y); ctx.fillStyle = '#ffe07a'; ctx.fillText(o.txt, o.x, o.y); }); ctx.globalAlpha = 1;
}
function cartel(titulo, sub) {
  const c = $('mmCartel'); c.querySelector('b').textContent = titulo; c.querySelector('small').textContent = sub || '';
  c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
}
/* Barra de avance de la oleada: cuántos monstruos faltan por salir (con banderines) */
function barraOleada() {
  if (st.fase !== 'oleada' || !totalOleada) return;
  const w = Math.min(220, celda * 3.2), h = 12, x = x0 + COLS * celda - w, y = y0 - 22;
  const hecho = 1 - (porSalir.length + alzas.length * 0.5) / totalOleada;
  ctx.fillStyle = 'rgba(27,37,64,.75)'; rr(x - 4, y - 4, w + 8, h + 8, 8);
  ctx.fillStyle = '#5b4a7a'; rr(x, y, w, h, 6);
  ctx.fillStyle = '#8be05a'; rr(x, y, Math.max(h, w * Math.max(0, Math.min(1, hecho))), h, 6);
  ctx.fillStyle = '#e4513f'; ctx.beginPath(); ctx.moveTo(x + w - 2, y - 10); ctx.lineTo(x + w - 2, y + h); ctx.stroke();
  ctx.fillRect(x + w - 2, y - 12, 2, h + 12); ctx.beginPath(); ctx.moveTo(x + w, y - 12); ctx.lineTo(x + w + 12, y - 7); ctx.lineTo(x + w, y - 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 11px system-ui'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(st.oleada === N ? 'ÚLTIMA OLEADA' : 'OLEADA ' + st.oleada, x - 10, y + h / 2);
}
function ganar(n, x, y) {
  st.monedas += n; sonar.moneda();
  const r = $('mmMonedas').getBoundingClientRect();
  vuelos.push({ x, y, tx: r.left + 8, ty: r.top + 8, t: 0 });
  hud();
}
function finOleada() {
  st.fase = 'entre'; st.extra = 0; tiros = [];
  guardar(); hud();
  if (respondidas.size < N) cartel('¡OLEADA SUPERADA!', 'Prepárate para la siguiente pregunta');
  setTimeout(siguiente, 1400);
}

/* ══════════ Preguntas ══════════ */
const capa = $('mmCapa'), card = $('mmCard');
function abrir(...hijos) { card.textContent = ''; card.append(...hijos); capa.hidden = false; }
function siguiente() {
  const p = sesion.preguntas.find(x => !respondidas.has(x.pos));
  if (!p) return finalizar();
  st.fase = 'pregunta'; st.qPos = p.pos; guardar(); hud();
  const ops = el('div', 'mm-ops');
  const botones = p.options.map((o, i) => { const b = el('button', 'mm-op', 'ABCD'[i] + '.  ' + o); b.type = 'button'; b.addEventListener('click', () => responder(p, i, botones)); ops.append(b); return b; });
  abrir(el('h2', null, 'PREGUNTA ' + (respondidas.size + 1) + ' DE ' + N), el('p', 'mm-q', p.q), ops);
}
function responder(p, i, botones) {
  if (respondidas.has(p.pos)) return;
  const r = sesion.responder(p.pos, i);
  respondidas.add(p.pos);
  st.monedas += r.ok ? 150 : 50; st.extra = r.ok ? 0 : 2; st.oleada = respondidas.size;
  (r.ok ? sonar.acierto : sonar.fallo)();
  botones.forEach((b, k) => { b.disabled = true; if (k === r.correctaIdx) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
  card.append(el('p', 'mm-fb ' + (r.ok ? 'ok' : 'bad'), r.ok ? '¡Correcto! Recibes 150 monedas para invertir.' : 'No era esa. La correcta es la ' + 'ABCD'[r.correctaIdx] + '. Recibes solo 50 monedas y llegan 2 monstruos más.'));
  if (r.explicacion) card.append(el('p', 'mm-exp', r.explicacion.replace(/\*\*/g, '')));
  const fila = el('div', 'ev-row'), b = el('button', 'ev-btn verde', 'A DEFENDER ▸'); b.type = 'button';
  b.addEventListener('click', () => { capa.hidden = true; empezarOleada(); }); fila.append(b); card.append(fila);
  st.fase = 'listo'; guardar(); hud();
}

/* ══════════ Colocar y retirar instituciones ══════════ */
let sel = 'taller';
function barra() {
  const bar = $('mmBar'); bar.textContent = '';
  ORDEN.forEach(k => {
    const d = INST[k], b = el('button', 'mm-carta' + (sel === k ? ' sel' : '') + (st.monedas < d.costo ? ' caro' : '') + (recargas[k] > 0 ? ' recarga' : '')); b.type = 'button';
    b.dataset.tipo = k; b.style.setProperty('--rec', recargas[k] > 0 ? (recargas[k] / d.recarga) : 0);
    b.append(el('span', 'mm-ic', d.icono), el('b', null, d.nombre), el('small', null, '🪙 ' + d.costo + ' · ' + d.desc), el('i', 'mm-tecla', String(ORDEN.indexOf(k) + 1)));
    b.addEventListener('click', () => { sel = k; barra(); });
    bar.append(b);
  });
  const v = el('button', 'mm-carta mm-vender' + (sel === 'vender' ? ' sel' : '')); v.type = 'button';
  v.append(el('span', 'mm-ic', '↩'), el('b', null, 'Cosechar'), el('small', null, 'Recupera la mitad'));
  v.addEventListener('click', () => { sel = 'vender'; barra(); });
  bar.append(v);
}
canvas.addEventListener('pointerdown', e => {
  if (portada || pausado || !capa.hidden || !(st.fase === 'oleada' || st.fase === 'entre')) return;
  const c = Math.floor((e.clientX - x0) / celda), f = Math.floor((e.clientY - y0) / celda);
  if (c < 0 || c >= COLS || f < 0 || f >= FILAS) return;
  const hay = instEn(f, c);
  if (sel === 'vender') {
    if (!hay) return;
    st.inst = st.inst.filter(i => i !== hay); st.monedas += Math.floor(INST[hay.tipo].costo / 2); sonar.poner(); guardar(); hud(); return;
  }
  if (hay) { avisar('Esa casilla ya está ocupada.'); sonar.nada(); return; }
  const d = INST[sel];
  if (st.monedas < d.costo) { avisar('Te faltan ' + (d.costo - st.monedas) + ' monedas para ' + d.nombre + '. La Calabaza Ahorro junta más.'); sonar.nada(); return; }
  if (recargas[sel] > 0) { avisar(d.nombre + ' está creciendo: espera ' + Math.ceil(recargas[sel]) + ' s.'); sonar.nada(); return; }
  st.monedas -= d.costo; recargas[sel] = d.recarga; st.inst.push({ tipo: sel, f, c, vida: d.vida, carga: 0, nace: performance.now() });
  chispear(x0 + (c + 0.5) * celda, y0 + (f + 0.85) * celda, '#8a5a32', 8, 0.6); sonar.poner(); guardar(); hud();
});

/* Vista previa al pasar el ratón: casilla verde si se puede plantar, roja si no */
let previa = null;
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') { previa = null; return; }
  const c = Math.floor((e.clientX - x0) / celda), f = Math.floor((e.clientY - y0) / celda);
  previa = (c >= 0 && c < COLS && f >= 0 && f < FILAS) ? { f, c } : null;
});
canvas.addEventListener('pointerleave', () => { previa = null; });
function dibujarPrevia(t) {
  if (!previa || !(st.fase === 'oleada' || st.fase === 'entre') || !capa.hidden) return;
  const { f, c } = previa, hay = instEn(f, c), x = x0 + c * celda, y = y0 + f * celda;
  if (sel === 'vender') { if (hay) { ctx.strokeStyle = '#e4513f'; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, celda - 4, celda - 4); } return; }
  const ok = !hay && st.monedas >= INST[sel].costo && !(recargas[sel] > 0);
  ctx.fillStyle = ok ? 'rgba(139,224,90,.28)' : 'rgba(228,81,63,.25)'; ctx.fillRect(x, y, celda, celda);
  if (!hay) { ctx.globalAlpha = 0.45; dibujarInst({ tipo: sel, f, c, vida: INST[sel].vida }, t); ctx.globalAlpha = 1; }
}
/* Atajos de teclado: 1–4 verduras, 5 cosechar, Espacio pausa, V velocidad */
addEventListener('keydown', e => {
  if (portada || terminado || /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
  if (e.key >= '1' && e.key <= '4') { sel = ORDEN[+e.key - 1]; barra(); }
  else if (e.key === '5') { sel = 'vender'; barra(); }
  else if (e.code === 'Space') { e.preventDefault(); $('mmPausa').click(); }
  else if (e.key === 'v' || e.key === 'V') $('mmRapido').click();
});

/* ══════════ HUD y avisos ══════════ */
function hud() {
  $('mmMonedas').textContent = st.monedas;
  $('mmOleada').textContent = Math.max(1, st.oleada) + ' / ' + N;
  $('mmPuestos').textContent = st.puestos.filter(Boolean).length + ' / 5';
  $('mmDet').textContent = st.detenidas;
  barra();
}
function avisar(t) { const a = $('mmAviso'); a.textContent = t; a.classList.add('show'); clearTimeout(avisar.h); avisar.h = setTimeout(() => a.classList.remove('show'), 2200); }
$('mmMudo').textContent = estaMudo() ? '🔇' : '🔊';
$('mmMudo').addEventListener('click', () => { $('mmMudo').textContent = alternarMudo() ? '🔇' : '🔊'; });
$('mmRapido').addEventListener('click', () => {
  velocidad = velocidad === 1 ? 2 : 1; $('mmRapido').classList.toggle('on', velocidad === 2);
  $('mmRapido').textContent = velocidad === 2 ? '⏩ x2' : '⏩'; avisar(velocidad === 2 ? 'Velocidad doble.' : 'Velocidad normal.');
});
$('mmPausa').addEventListener('click', () => {
  if (terminado) return; pausado = !pausado; $('mmPausa').textContent = pausado ? '▶' : '⏸';
  if (pausado) avisar('Juego en pausa.'); else ultimo = performance.now();
});

/* ══════════ Final ══════════ */
async function finalizar() {
  if (terminado) return;
  st.fase = 'fin'; guardar(); terminado = true;
  const puestos = st.puestos.filter(Boolean).length;
  const res = await sesion.terminar({ metricas: { puestos, detenidas: st.detenidas, timeMs: Math.round(st.tiempoMs) } });
  $('juego').hidden = true; corriendo = false; document.body.classList.add('en-final');
  sesion.mostrarResumen($('final'), res);
  const big = $('final').querySelector('.ev-big');
  if (big) big.insertAdjacentElement('afterend', el('p', 'mm-res', 'Puestos a salvo: ' + puestos + ' de 5 · Monstruos detenidos: ' + st.detenidas + ' · Verduras en pie: ' + st.inst.length));
}

/* ══════════ Bucle ══════════ */
let ultimo = performance.now(), corriendo = true, acum = 0, refrescoBarra = 0;
const PASO = 1 / 60;
function cuadro(now) {
  const dt = Math.min((now - ultimo) / 1000, 0.1); ultimo = now;
  if (!pausado && !document.hidden) {
    /* Pasos fijos de 1/60 s: a velocidad x2 se dan el doble de pasos iguales, así la física no cambia */
    acum += dt * (st.fase === 'oleada' ? velocidad : 1);
    let pasos = 0;
    while (acum >= PASO && pasos < 12) {
      acum -= PASO; pasos++;
      ORDEN.forEach(k => { if (recargas[k] > 0) recargas[k] = Math.max(0, recargas[k] - PASO); });
      if (st.fase === 'oleada') { st.tiempoMs += PASO * 1000; paso(PASO); } else { moverEfectos(PASO); st.inst.forEach(i => { i.golpeT = 0; }); }
    }
    if (now - refrescoBarra > 250) { refrescoBarra = now; document.querySelectorAll('.mm-carta[data-tipo]').forEach(b => { const k = b.dataset.tipo; b.style.setProperty('--rec', recargas[k] > 0 ? recargas[k] / INST[k].recarga : 0); b.classList.toggle('recarga', recargas[k] > 0); b.classList.toggle('caro', st.monedas < INST[k].costo); }); }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (sacudir > 0) ctx.translate((Math.random() - 0.5) * 10 * sacudir, (Math.random() - 0.5) * 10 * sacudir);
  plaza(now);
  st.inst.slice().sort((a, b) => a.f - b.f).forEach(i => dibujarInst(i, now));
  tiros.forEach(dibujarTiro);
  alzas.slice().sort((a, b) => a.f - b.f).forEach(a => dibujarAlza(a, now));
  if (st.fase === 'oleada') avisosEntrada(now);
  dibujarPrevia(now); dibujarEfectos(); barraOleada();
  dibujarMonedas(now);
  if (corriendo) requestAnimationFrame(cuadro);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) ultimo = performance.now(); });

/* ══════════ Arranque y reanudar ══════════ */
hud();
if (st.fase === 'pregunta' && st.qPos != null && respondidas.has(st.qPos)) st.fase = 'listo';
if (st.fase === 'oleada' || st.fase === 'listo') {
  /* Al recargar a mitad de una oleada, esa oleada empieza de nuevo. Se pasa a «listo» antes,
     para que el bucle no vea una oleada vacía y la dé por terminada. */
  st.fase = 'listo';
  avisar('Continúas donde ibas: la oleada empieza de nuevo.');
  setTimeout(empezarOleada, 1200);
} else siguiente();
requestAnimationFrame(t => { ultimo = t; requestAnimationFrame(cuadro); });
window.__mm = { recargas, get velocidad() { return velocidad; }, get st() { return st; }, get geo() { return { x0, y0, celda }; }, get alzas() { return alzas; }, sesion, INST, paso, empezarOleada, get fase() { return st.fase; } };   /* solo para pruebas */
