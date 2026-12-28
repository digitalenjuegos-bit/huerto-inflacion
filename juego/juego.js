/* ══════════════════════════════════════════════════════════════════════════
   Muralla del Mercado — juego original de defensa por calles (género «defensa
   por carriles»), con arte, nombres y reglas propias.

   La partida va por oleadas y tiene reloj (oleadas.js): 15 minutos como máximo si el docente no
   elige otra cosa. La plaza tiene 5 calles que llegan a 5 puestos del mercado. La primera oleada va sin pregunta; antes de cada una de las demás
   el estudiante responde una pregunta (dos o tres si son muchas para el tiempo): si acierta recibe 100 monedas; si falla, 25
   y la oleada trae más alzas de precios. Con las monedas invierte en instituciones
   (taller, torre de bonos, muro de reservas, ancla de precios) que se colocan en
   la cuadrícula. Un monstruo de la inflación que llega a un puesto lo cierra.
   Ranking: aciertos (ocultos), luego puestos a salvo, luego alzas detenidas.
   ══════════════════════════════════════════════════════════════════════════ */
import { crearVelocidad } from '../base/velocidad.js';
import { iniciarEvaluacion } from '../base/estudiante.js';
import { podioEnJuego } from '../base/podio.js';
import { dormirOculto } from '../base/pulso.js';
import { entrarSala, salidaComun, avisoCerrada } from '../base/sala.js';
import { avisoTiempo } from '../base/candado.js';
import { avisoPlazo } from '../base/tareas.js';
import { tableroSala, tarjetaSala, textoFin, textoCerrada } from '../base/sala-hud.js';
import { crearCelebracion } from './celebrar.js';
import { sonar, alternarMudo, estaMudo, callarEscena } from './sonido.js';
import { oirSala, nivelSala, sonidoSala, musicaSala } from './musica.js';
import { musicaFase, oidoMusica } from './musica-juego.js';
import { crearEscena } from './escena3d.js';
import { segundos, decide, plan, armar, porOleada, abiertasEn, apertura, presion, APENAS, PRIMERO } from './oleadas.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/* ══════════ Reglas ══════════ */
const FILAS = 5, COLS = 9;
const INST = {
  taller: { nombre: 'Calabaza Ahorro', icono: '🎃', costo: 50, vida: 5, cada: 10, recarga: 3, desc: 'Ahorra 25 monedas' },
  torre:  { nombre: 'Mazorca Bonos', icono: '🌽', costo: 100, vida: 5, cada: 1.4, recarga: 3, desc: 'Lanza granos-bono' },
  muro:   { nombre: 'Papa Reserva', icono: '🥔', costo: 50, vida: 18, recarga: 10, desc: 'Aguanta y frena' },
  ancla:  { nombre: 'Coliflor Ancla', icono: '🥦', costo: 150, vida: 5, cada: 2, recarga: 12, desc: 'Congela precios' },
  rabano:    { nombre: 'Rábano Previsión', icono: '🌱', costo: 25, vida: 3, recarga: 8, listo: 9, dano: 14, desc: 'Trampa: tarda 9 s' },
  zanahoria: { nombre: 'Zanahoria Productividad', icono: '🥕', costo: 75, vida: 5, recarga: 30, dura: 20, desc: 'Vecinas x2, 20 s' },
  lechuga:   { nombre: 'Lechuga Subsidio', icono: '🥬', costo: 75, vida: 6, cada: 3, recarga: 10, cura: 2, gasto: 5, desc: 'Cura, gasta 5' },
  cebolla:   { nombre: 'Cebolla Tasa', icono: '🧅', costo: 125, vida: 6, recarga: 22, listo: 1.3, dano: 8, desc: 'Estalla y enfría' },
  tomate:    { nombre: 'Tomate Competencia', icono: '🍅', costo: 200, vida: 5, cada: 2, recarga: 12, desc: 'Dispara a 3 calles' }
};
const IMPULSO = 2;   /* junto a una Zanahoria, las demás trabajan el doble de rápido (no se acumula) durante INST.zanahoria.dura segundos de oleada; después se va y deja libre la casilla */
const ORDEN = ['taller', 'torre', 'muro', 'ancla', 'rabano', 'zanahoria', 'lechuga', 'cebolla', 'tomate'], CADA = Object.fromEntries(ORDEN.map(k => [k, INST[k].cada]));
/* Monstruos de la inflación: diseños propios (blobs con cuernos de etiqueta de precio) */
const ALZAS = {
  alza:     { nombre: 'Inflatón', vida: 7, vel: 0.32, color: '#8e5bd6', oscuro: '#5e3596' },
  veloz:    { nombre: 'Especulín', vida: 5, vel: 0.62, color: '#f08a2c', oscuro: '#b25a10' },
  blindada: { nombre: 'Burbujón', vida: 18, vel: 0.26, color: '#d94a6a', oscuro: '#8f2340' }
};
const DIF = { suave: { vida: 0.8, extra: 0 }, normal: { vida: 1, extra: 1 }, dificil: { vida: 1.25, extra: 2 } };

/* ══════════ Escena 3D ══════════ */
const canvas = $('mmEscena');
const E3 = crearEscena(canvas, { FILAS, COLS });
if (!E3) document.body.insertAdjacentHTML('afterbegin', '<p class="mm-sin3d">Este equipo no puede mostrar gráficos 3D (WebGL). Prueba con otro navegador o computador.</p>');
if (E3) setTimeout(() => E3.conEfk(() => !document.getElementById('mmCapa').hidden), 1500);   /* efectos de Effekseer, en segundo plano */
let barridas = [];
const st0 = { puestos: [true, true, true, true, true], escobas: [true, true, true, true, true] };
let st = st0, portada = true, escalaVida = 1;

/* ══════════ Portada 3D: verduras contra monstruos en el huerto ══════════ */
/* Una batalla corta que se repite cada 12 s: los monstruos entran, avanzan y muerden; las verduras cargan, disparan y los echan de un estallido */
const demoInst = [{ tipo: 'ancla', f: 4, c: 2, vida: 5 }, { tipo: 'torre', f: 4, c: 3, vida: 5 }, { tipo: 'cebolla', f: 3, c: 4, vida: 5 }, { tipo: 'muro', f: 3, c: 3, vida: 18 }, { tipo: 'taller', f: 3, c: 2, vida: 5 }, { tipo: 'tomate', f: 2, c: 3, vida: 5 }, { tipo: 'zanahoria', f: 2, c: 2, vida: 5 }].map(i => ({ ...i, carga: 0, golpeT: 0 }));
const demoAlzas = [{ id: 1, tipo: 'veloz', f: 4, x: 5.15 }, { id: 2, tipo: 'blindada', f: 4, x: 6.35 }, { id: 3, tipo: 'alza', f: 3, x: 5.9 }, { id: 4, tipo: 'alza', f: 2, x: 6.6 }].map(a => ({ ...a, base: a.x, vida: 99, lentoT: 0, golpeT: 0, tope: 0 })), demoQuieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEMO_TIROS = [['torre', 2.2], ['ancla', 2.9], ['tomate', 3.3], ['torre', 3.9], ['torre', 4.9], ['tomate', 5.4], ['ancla', 5.8], ['torre', 6.4], ['torre', 7.2], ['tomate', 7.6]], DEMO_CADA = { torre: 1.4, ancla: 1.6, tomate: 1.6 };
let demoTiros = [], demoT0 = 0, demoAntes = 0, demoC = 0;
function cuadroPortada(t) {
  if (!portada || !E3) return;
  if (!demoT0) { demoT0 = t; demoAntes = t; } const dt = Math.min(0.05, (t - demoAntes) / 1000), c = demoQuieto ? 3 : ((t - demoT0) / 1000) % 12, s = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, llega = u => demoC < u && c >= u && c - u < 1; demoAntes = t;
  demoAlzas.forEach((a, k) => {
    const entra = s((c - k * 0.28) / 1.5), sale = s((c - 9.05) / 0.55), avanza = s((c - 2) / 5.5) * 0.55; a.tope = Math.max(0, a.tope - dt * 0.5); a.golpeT = Math.max(0, a.golpeT - dt);
    a.x = a.base + (1 - entra) * 4.6 - avanza + a.tope + sale * 5.4 + (demoQuieto ? 0 : Math.sin(t / 330 + k * 2) * 0.05); a.mordiendo = c > 6.2 - k * 0.7 && c < 8.6; if (llega(8.95)) a.golpeT = 0.3; });
  demoInst.forEach(i => { i.golpeT = i.f === 4 && i.c === 3 && c > 6.8 && c < 8.4 && Math.sin(t / 110) > 0.6 ? 0.1 : 0;
    const prox = DEMO_TIROS.find(q => q[0] === i.tipo && q[1] > c); i.carga = i.tipo === 'cebolla' ? s((c - 7.2) / 1.7) * 1.3 * (c < 8.95 ? 1 : 0) : prox && DEMO_CADA[i.tipo] ? Math.max(0, DEMO_CADA[i.tipo] - (prox[1] - c)) : 0; });
  if (!demoQuieto) DEMO_TIROS.forEach(([q, u]) => { if (!llega(u)) return; const i = demoInst.find(v => v.tipo === q); demoTiros.push({ f: i.f, x: i.c + 0.85, ancla: q === 'ancla', tomate: q === 'tomate' }); });
  if (llega(8.95)) { E3.chispear(4.6, 3, '#ffd84a', 34, 2.4, 0.6); E3.chispear(4.8, 4, '#ff9a4a', 22, 2, 0.5); }
  demoTiros.forEach(b => { b.x += dt * 4.6; const a = demoAlzas.find(m => m.f === b.f && b.x > m.x - 0.35 && b.x < m.x + 0.5); if (a) { a.golpeT = 0.12; a.tope = Math.min(0.5, a.tope + 0.16); if (b.ancla) a.lentoT = 1; b.fin = true; } }); demoAlzas.forEach(a => { a.lentoT = Math.max(0, a.lentoT - dt); }); demoTiros = demoTiros.filter(b => !b.fin && b.x < 9);
  demoC = c; E3.render({ portada: true, puestos: st0.puestos, escobas: st0.escobas, inst: demoInst, alzas: demoAlzas, tiros: demoTiros, cada: DEMO_CADA, sacudir: c > 8.95 && c < 9.2 && !demoQuieto ? 0.12 : 0 }, t);
  requestAnimationFrame(cuadroPortada);
}
requestAnimationFrame(cuadroPortada);
$('mmComo').addEventListener('click', () => { $('mmComoCapa').hidden = false; });
$('mmComoCerrar').addEventListener('click', () => { $('mmComoCapa').hidden = true; });

/* ══════════ Inicio (la base) ══════════ */
let estabaEnPausa = false, pausado = false, mirando = false;   /* mirando: el podio está a la vista */
const sesion = await iniciarEvaluacion({
  raiz: $('inicio'),
  reglasExtra: 'La partida va por oleadas y tiene reloj. Empieza directo con la primera oleada. Después, antes de cada una respondes una pregunta (o dos o tres, si son muchas): si aciertas recibes 150 monedas; si fallas, solo 50 y llegan más monstruos. Invierte tus monedas en verduras defensoras para que los monstruos de la inflación no cierren los 5 puestos del mercado. Si el reloj llega a cero se acaban las oleadas: en una tarea respondes con calma lo que falte; en la sala de clase sale el podio y la partida se cierra.',
  alAbrirDocente: () => { estabaEnPausa = pausado; pausado = true; },
  alCerrarDocente: () => { pausado = estabaEnPausa; ultimo = performance.now(); }
});
/* Sala en línea: si el docente abrió una, aquí se espera la salida. null = partida normal, como siempre */
if (!sesion.tarea) oirSala({ ada: sesion.examen.codigo, curso: sesion.estudiante.curso, prueba: sesion.prueba }).catch(() => {});   /* música de la sala: nunca frena la entrada */
const sala = sesion.tarea ? null : await entrarSala({ sesion });
if (sala && sala.salida) await salidaComun(sala, x => (x === 'ya' ? sonar.oleada : sonar.moneda)());
portada = false;
$('portada').hidden = true; $('mmComoCapa').hidden = true;
document.body.classList.remove('en-portada'); $('juego').hidden = false;

const dif = DIF[sesion.ajustes.dificultad] || DIF.suave;
const N = sesion.preguntas.length;
const respondidas = new Set(sesion.respondidas.map(a => a.pos));
st = Object.assign({ fase: 'pregunta', qPos: null, monedas: 150, puestos: [true, true, true, true, true], escobas: [true, true, true, true, true], inst: [], detenidas: 0, oleada: 0, extra: 0, tiempoMs: 0 }, sesion.estadoGuardado || {});
/* ══════════ Reloj de la partida ══════════
   En la sala es el mismo para todos y no se detiene; en tareas y fuera de la sala se guarda con el avance y se detiene en pausa.
   No toca la nota: en cero solo se acaban las oleadas */
const comun = !!sala && !sala.solo, FIJA = Number(sesion.ajustes.oleada) || 0;
let DURA = (comun && sala.dura) || segundos(sesion.ajustes), TOPE = plan(DURA, N, FIJA).tope;
if (st.reloj == null) st.reloj = Math.min((st.tiempoMs || 0) / 1000, DURA * respondidas.size / N);   /* avance guardado antes de que hubiera reloj */
if (comun && st.salaId !== sala.id) { st.salaId = sala.id; st.agotado = st.aviso60 = false; st.salaPts = 0; }
const pasado = () => comun ? Math.max(0, (sala.hora() - sala.inicio) / 1000) : st.reloj, quedan = () => st.agotado ? 0 : Math.max(0, DURA - pasado());
const toca = () => decide(quedan(), N - st.oleada, st.grupo || 1, { fija: FIJA, tope: TOPE });
let terminado = false, cerrada = false;   /* cerrada: el docente cerró la sala */
const guardar = () => { if (!terminado) sesion.guardarEstado(st); };
const vel = crearVelocidad({ sesion, st, guardar });   /* solo para el ranking, nunca para la nota */
let relojVisto = '', relojGuardado = st.reloj;
function correrReloj(dt) {
  if (terminado || cerrada) return;
  if (!st.agotado) {
    if (!comun) { if (!pausado && !document.hidden) st.reloj += dt; if (st.reloj - relojGuardado > 15) { relojGuardado = st.reloj; guardar(); } }
    const s = quedan(); if (s <= 60 && s > 0 && !st.aviso60 && DURA > 120) { st.aviso60 = true; cartel('¡ÚLTIMO MINUTO!', 'Defiende tus puestos hasta el final'); sonar.oleada(); }
    if (s <= 0) seAcabo();
  }
  const s = Math.ceil(quedan()), t = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  if (t !== relojVisto) { relojVisto = t; $('mmReloj').textContent = t; $('mmReloj').parentElement.classList.toggle('poco', s <= 60); }
}
/* El reloj llegó a cero: los monstruos se van y los puestos quedan como están. Las preguntas que falten siguen, sin oleadas */
function seAcabo() {
  if (st.agotado) return; st.agotado = true; st.reloj = pasado();
  const faltan = N - respondidas.size, sub = sala && !sala.solo ? 'Sale el podio y la partida se cierra' : faltan ? 'Responde con calma lo que te falta: ' + (faltan === 1 ? '1 pregunta' : faltan + ' preguntas') : 'El mercado cerró por hoy';
  if (st.fase === 'oleada') {
    alzas.forEach(a => chispear(a.x, a.f, ALZAS[a.tipo].color, 8)); alzas = []; porSalir = []; barridas = []; superada();
    cartel('¡SE ACABÓ EL TIEMPO!', sub); sonar.oleada(); setTimeout(siguiente, 2400);
  } else { guardar(); hud(); if (sala && !sala.solo) avisar('Se acabó el tiempo: sale el podio y la partida se cierra.', 5000); else if (faltan) avisar('Se acabó el tiempo de las oleadas. Responde con calma lo que te falta.', 5000); }
}

/* ══════════ Oleadas ══════════ */
let alzas = [], tiros = [], porSalir = [], proxId = 1, salidaT = 0, totalOleada = 0, duraOla = 0, velocidad = 1, sacudir = 0;
const recargas = Object.fromEntries(ORDEN.map(k => [k, 0]));
const REFUERZO = { cantidad: 1.5, vida: 1.2, decrece: 0.2 };   /* con el huerto lleno: cuántos monstruos más y cuánta vida más (1 = el doble). decrece: rendimientos decrecientes, cuánto más tarda cada Calabaza por cada una después de la segunda */
const tardaCalabaza = () => INST.taller.cada * (1 + REFUERZO.decrece * Math.max(0, st.inst.filter(i => i.tipo === 'taller').length - 2));
function armarOleada(n, extra) {
  /* n = 1..N. Más alzas y tipos más duros a medida que avanza la partida */
  const avance = N > 1 ? Math.max(0, n - 1) / (N - 1) : 0;
  const pr = presion(st.inst.length, st.puestos.filter(Boolean).length);
  escalaVida = dif.vida * (1 + avance * 0.6) * (1 + pr * REFUERZO.vida);
  duraOla = abriendo() ? apertura(quedan()) : toca().dura || Math.max(APENAS, Math.min(TOPE, quedan()));
  return armar({ dura: duraOla, avance, n, dif, extra, ultima: n === N, primera: primera(), refuerzo: pr * REFUERZO.cantidad, filas: FILAS });
}
/* ══════════ Arranque guiado ══════════
   Las verduras se abren de a poco, la primera oleada es más suave y una mano señala las dos primeras siembras. Nada de esto toca la nota */
if (!sesion.estadoGuardado && !respondidas.size && quedan() >= 120) { st.abre = true; st.monedas = 200; }   /* la partida empieza con la batalla; las preguntas vienen después */
if (st.olas == null) st.olas = sesion.estadoGuardado ? 1 : plan(quedan(), N - respondidas.size, FIJA).olas.length + (st.abre ? 1 : 0);
const abriendo = () => !!st.abre && !(st.ola > 0) && !respondidas.size && !st.agotado;   /* una partida guardada antes de este cambio sigue con las nueve */
const MINIMO = 100, abiertas = () => abiertasEn(st.ola || 0, st.olas), abierta = k => ORDEN.indexOf(k) < abiertas();
const primera = () => !(st.ola > 0) && st.olas > 1 && st.oleada < N;
const oleadaDe = k => Math.max(0, Math.ceil((ORDEN.indexOf(k) - 2) / porOleada(st.olas))) + 1;
function elegir(k) {
  if (!abierta(k)) { avisar(INST[k].nombre + ' llega en la oleada ' + oleadaDe(k) + '.'); sonar.nada(); return; }
  sel = k; barra();
}
/* Qué señala la mano: primero una Calabaza, después una Mazorca en la calle por donde viene el primer monstruo */
let pasoGuia = '';
function guia() {
  if (st.fase !== 'oleada' || !primera() || !capa.hidden || pausado || mirando || cine || cerrada || terminado) return null;
  const hay = k => st.inst.some(i => i.tipo === k), k = !hay('taller') ? 'taller' : !hay('torre') ? 'torre' : null;
  if (!k || st.inst.length > 3 || st.monedas < INST[k].costo || recargas[k] > 0) return null;
  const f = alzas.length ? alzas[0].f : porSalir.length ? porSalir[0].f : 2, c = (k === 'taller' ? [0, 1, 2] : [2, 1, 3, 0]).find(c => !instEn(f, c));
  return c == null ? null : { k, f, c, carta: sel !== k };
}
function guiar() {
  const g = guia(), m = $('mmGuia'); m.hidden = !g; if (!g) { pasoGuia = ''; return null; }
  let x, y; if (g.carta) { const r = document.querySelector('.mm-carta[data-tipo=' + g.k + ']').getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + 6; } else ({ x, y } = E3.aPantalla(g.c + 0.5, g.f, 0.1));
  m.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'; m.classList.toggle('abajo', g.carta);
  if (pasoGuia !== g.k) { if (g.k === 'torre') avisar('Ahora una Mazorca Bonos: dispara a los monstruos de su calle.', 4000); pasoGuia = g.k; }
  return g.carta ? null : { f: g.f, c: g.c, tipo: g.k, ocupada: false, ok: true };   /* la casilla se pinta como con el ratón */
}
function empezarOleada() {
  if (cerrada || terminado) return;
  if (quedan() < 10) return siguiente();
  st.fase = 'oleada'; alzas = []; tiros = []; salidaT = 0;
  porSalir = armarOleada(st.oleada, st.extra); totalOleada = porSalir.length;
  if (!st.escobas) st.escobas = [true, true, true, true, true];
  /* Nadie empieza una oleada sin poder plantar una Mazorca. Una sola vez por oleada, aunque recargue la página */
  let fondo = 0; if (st.fondo !== st.oleada) { st.fondo = st.oleada; fondo = Math.max(0, MINIMO - st.monedas); st.monedas += fondo; }
  const nuevas = st.ola > 0 ? ORDEN.slice(abiertasEn(st.ola - 1, st.olas), abiertas()).map(k => INST[k].nombre) : [];
  sonar.oleada();
  if (st.oleada === N) cartel('¡ÚLTIMA OLEADA!', 'Llegan todos los monstruos juntos');
  else if (primera()) avisar('¡Oleada 1! Monstruos en ' + PRIMERO + ' segundos. Planta una Calabaza: junta monedas.', 4500);
  else avisar('¡Oleada ' + ((st.ola || 0) + 1) + '! ' + (nuevas.length ? 'Nuevas: ' + nuevas.join(' y ') + '.' : 'Los monstruos llegan en 8 segundos.') + (fondo ? ' Fondo de emergencia: +' + fondo + ' monedas.' : ''), 4000);
  guardar(); hud();
}
function salirAlzas(dt) {
  if (!porSalir.length) return;
  salidaT += dt;
  if (salidaT >= porSalir[0].espera) {
    salidaT = 0; const s = porSalir.shift(), d = ALZAS[s.tipo]; if (s.horda) { cartel('¡VIENE OTRA HORDA!', 'Refuerza las calles más débiles'); sonar.oleada(); }
    alzas.push({ id: proxId++, tipo: s.tipo, f: s.f, x: COLS + 0.4, vida: d.vida * escalaVida, lentoT: 0, golpeT: 0, comiendo: null });
  }
}

/* ══════════ Simulación ══════════ */
function instEn(f, c) { return st.inst.find(i => i.f === f && i.c === c); }
const cerca = (a, b) => Math.abs(a.f - b.f) <= 1 && Math.abs(a.c - b.c) <= 1;
/* Rábano y Cebolla: golpean una vez y desaparecen */
function golpear(i, lista, frio) {
  const d = INST[i.tipo]; st.inst = st.inst.filter(x => x !== i); sacudir = 0.25; sonar.estallar();
  lista.forEach(a => { a.vida -= d.dano; a.golpeT = 0.12; if (frio) a.lentoT = 5; });
  if (E3) E3.estallar(i.c + 0.5, i.f, i.tipo);
}
/* Las que una Zanahoria acelera: las que producen, disparan o curan y están pegadas a ella */
const ayudadas = () => { const z = st.inst.filter(i => i.tipo === 'zanahoria'); return z.length ? st.inst.filter(i => INST[i.tipo].cada && z.some(q => cerca(q, i))) : []; };
function paso(dt) {
  salirAlzas(dt);
  const zanahorias = st.inst.filter(i => i.tipo === 'zanahoria'), tarda = tardaCalabaza();
  /* Instituciones */
  st.inst.forEach(i => {
    i.golpeT = Math.max(0, (i.golpeT || 0) - dt);
    const d = INST[i.tipo];
    if (d.listo) {   /* se arma con el tiempo; la Cebolla estalla sola, el Rábano espera a que lo pisen */
      i.carga = Math.min(d.listo, (i.carga || 0) + dt);
      if (i.tipo === 'cebolla' && i.carga >= d.listo) golpear(i, alzas.filter(a => a.vida > 0 && Math.abs(a.f - i.f) <= 1 && Math.abs(a.x - i.c - 0.5) <= 1.6), true);
      return;
    }
    if (d.dura) { i.carga = (i.carga || 0) + dt; return; }   /* Zanahoria: su impulso se gasta con el tiempo */
    if (!d.cada) return;
    i.carga = (i.carga || 0) + dt * (zanahorias.some(z => cerca(z, i)) ? IMPULSO : 1);
    if (i.tipo === 'lechuga') {   /* cada curación sale del presupuesto */
      if (i.carga < d.cada || st.monedas < d.gasto) return;
      const h = st.inst.filter(x => x !== i && !INST[x.tipo].listo && cerca(x, i) && x.vida < INST[x.tipo].vida - 0.5).sort((a, b) => a.vida / INST[a.tipo].vida - b.vida / INST[b.tipo].vida)[0]; if (!h) return;
      i.carga = 0; h.vida = Math.min(INST[h.tipo].vida, h.vida + d.cura); st.monedas -= d.gasto; sonar.curar(); if (E3) { E3.curar(i.c + 0.5, i.f, h.c + 0.5, h.f); E3.texto(i.c + 0.5, i.f, '−' + d.gasto + ' 🪙', 'moneda'); } hud(); return;
    }
    if (i.tipo === 'tomate') {
      const calles = [i.f - 1, i.f, i.f + 1].filter(f => f >= 0 && f < FILAS);
      if (i.carga >= d.cada && alzas.some(a => calles.includes(a.f) && a.x > i.c + 0.3 && a.x < COLS + 0.3)) { i.carga = 0; calles.forEach(f => tiros.push({ f, x: i.c + 0.75, de: i.f, tomate: true })); sonar.disparo(); }
      return;
    }
    if (i.tipo === 'taller') {
      if (i.carga >= tarda) { i.carga = 0; ganar(25, i.c + 0.5, i.f); }
    } else if (i.carga >= d.cada && alzas.some(a => a.f === i.f && a.x > i.c + 0.3 && a.x < COLS + 0.3)) {
      i.carga = 0; tiros.push({ f: i.f, x: i.c + 0.75, ancla: i.tipo === 'ancla' }); sonar.disparo();
    }
  });
  const gastadas = st.inst.filter(i => INST[i.tipo].dura && i.carga >= INST[i.tipo].dura);
  if (gastadas.length) { st.inst = st.inst.filter(i => !gastadas.includes(i)); gastadas.forEach(i => { chispear(i.c + 0.5, i.f, '#ff8a1f', 14); if (E3) E3.texto(i.c + 0.5, i.f, 'Se acabó el impulso'); }); hud(); }
  /* Tiros */
  tiros.forEach(b => {
    b.x += 5 * dt;
    const a = alzas.find(a => a.f === b.f && Math.abs(a.x - b.x) < 0.3 && a.vida > 0);
    if (a) {
      a.vida -= b.ancla ? 1.5 : 1; a.golpeT = 0.08; if (b.ancla) a.lentoT = 3; b.fin = true; sonar.golpe();
      if (!a.mordiendo) a.x = Math.min(COLS + 0.4, a.x + (a.tipo === 'blindada' ? 0.02 : 0.06));   /* retroceso */
      chispear(a.x - 0.2, a.f, b.ancla ? '#bfe6f5' : b.tomate ? '#ff6a4a' : '#f5cf3a', 5);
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
    if (a.mordiendo && delante.tipo === 'rabano' && (delante.carga || 0) >= INST.rabano.listo) { golpear(delante, alzas.filter(o => o.f === a.f && o.vida > 0 && Math.abs(o.x - a.x) < 0.6)); a.mordiendo = false; }
    else if (a.mordiendo) {   /* choca con una verdura: la muerde */
      delante.vida -= dt * (a.tipo === 'blindada' ? 1.4 : 1); delante.golpeT = 0.1;
      if (Math.random() < dt * 4) chispear(c + 0.85, a.f, '#7fbf4a', 2);
      if (delante.vida <= 0 && st.inst.includes(delante)) { st.inst = st.inst.filter(i => i !== delante); avisar('Un monstruo se comió tu ' + INST[delante.tipo].nombre + ' en la calle ' + (a.f + 1) + '.'); }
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
    a.contada = true;
    if (a.barrida) { chispear(a.x, a.f, '#e9c46a', 8); return; }   /* lo barrido por la escoba no cuenta en el ranking */
    st.detenidas++; sonar.detenida();
    chispear(a.x, a.f, ALZAS[a.tipo].color, 14, 1.4); if (E3) E3.texto(a.x, a.f, '¡Precio estable!');
    if (Math.random() < 0.35) ganar(10, a.x, a.f);
  } });
  alzas = alzas.filter(a => a.vida > 0);
  moverEfectos(dt);
  if (!porSalir.length && !alzas.length && !barridas.length) finOleada();
}
function chispear(x, f, color, n, fuerza = 1) { if (E3) E3.chispear(x, f, color, n, fuerza); }
function moverEfectos(dt) { sacudir = Math.max(0, sacudir - dt); }
function cartel(titulo, sub) {
  const c = $('mmCartel'); c.querySelector('b').textContent = titulo; c.querySelector('small').textContent = sub || '';
  c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
}
/* Barra de avance de la oleada (en el HUD): cuántos monstruos faltan por salir */
function barraOleada() {
  const b = $('mmBarraOl'); if (st.fase !== 'oleada' || !totalOleada) { b.hidden = true; return; }
  b.hidden = false; const hecho = 1 - (porSalir.length + alzas.length * 0.5) / totalOleada;
  b.querySelector('i').style.width = Math.round(100 * Math.max(0.04, Math.min(1, hecho))) + '%';
  b.querySelector('span').textContent = st.oleada === N ? 'ÚLTIMA OLEADA' : 'OLEADA ' + ((st.ola || 0) + 1);
}
function ganar(n, x, f) {
  st.monedas += n; sonar.moneda();
  if (E3) E3.texto(x, f, '+' + n + ' 🪙', 'moneda');
  hud();
}
function superada() {
  const g = st.grupo || 1; st.fase = 'entre'; st.extra = 0; st.grupo = 0; st.ola = (st.ola || 0) + 1; tiros = [];
  /* Puntos de la sala: no usan los monstruos detenidos, porque fallar trae más monstruos */
  if (st.oleada && st.salaOl !== st.oleada) {   /* la de práctica no da puntos: quien entra tarde a la sala no la juega */
    st.salaOl = st.oleada; st.salaPts = (st.salaPts || 0) + 10 * g * (1 + st.puestos.filter(Boolean).length); }   /* 10 por resistir la oleada y 10 por puesto. g: preguntas que juntó la oleada, para que todos puedan sumar lo mismo */
  guardar(); hud();
}
function finOleada() {
  superada();
  if (respondidas.size < N) cartel('¡OLEADA SUPERADA!', respondidas.size ? 'Prepárate para la siguiente pregunta' : 'Ahora una pregunta: acierta y gana 150 monedas');
  setTimeout(siguiente, 1400);
}

/* ══════════ Preguntas ══════════ */
const capa = $('mmCapa'), card = $('mmCard'), VERDURAS = ['torre', 'taller', 'ancla', 'tomate', 'zanahoria', 'lechuga', 'cebolla', 'rabano'];
const celebra = crearCelebracion({ figura: () => './juego/podio/' + VERDURAS[respondidas.size % VERDURAS.length] + '.webp' });   /* solo visual: se turnan las verduras */
const alistar = () => { new Image().src = './juego/podio/' + VERDURAS[(respondidas.size + 1) % VERDURAS.length] + '.webp'; };   /* solo la que sigue */
function abrir(...hijos) { card.textContent = ''; card.append(...hijos); capa.hidden = false; }
function siguiente() {
  if (cerrada) return;
  const p = sesion.preguntas.find(x => !respondidas.has(x.pos));
  if (!p) return finalizar();
  alistar(); st.fase = 'pregunta'; st.qPos = p.pos; guardar(); hud();
  const ops = el('div', 'mm-ops');
  const botones = p.options.map((o, i) => { const b = el('button', 'mm-op'); b.append(el('b', 'mm-letra', 'ABCD'[i]), el('span', null, ' ' + o)); b.type = 'button'; b.addEventListener('click', () => responder(p, i, botones)); ops.append(b); return b; });
  abrir(vel.reloj(p.pos), el('h2', null, 'PREGUNTA ' + (respondidas.size + 1) + ' DE ' + N), el('p', 'mm-q', p.q), ops);
}
function responder(p, i, botones) {
  if (cerrada || respondidas.has(p.pos)) return;
  const r = vel.contar(() => sesion.responder(p.pos, i));
  respondidas.add(p.pos);
  st.monedas += r.ok ? 150 : 50; st.extra = (st.extra || 0) + (r.ok ? 0 : 2); st.oleada = respondidas.size; st.grupo = (st.grupo || 0) + 1;
  /* Acertar reabre un puesto cerrado: en una partida larga, nadie se queda sin nada que defender */
  const vuelve = r.ok ? st.puestos.indexOf(false) : -1; if (vuelve >= 0) st.puestos[vuelve] = true;
  (r.ok ? sonar.acierto : sonar.fallo)();
  botones.forEach((b, k) => { b.disabled = true; if (k === r.correctaIdx) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
  r.ok ? celebra.acertar(botones[i], card) : celebra.fallar(botones[i], botones[r.correctaIdx]);
  card.append(el('p', 'mm-fb ' + (r.ok ? 'ok' : 'bad'), (r.ok ? '¡Correcto!' : 'No era esa. La correcta es la ' + 'ABCD'[r.correctaIdx] + '.') + (quedan() < APENAS ? '' : r.ok ? ' Recibes 150 monedas para invertir' + (vuelve >= 0 ? ' y reabre el puesto de la calle ' + (vuelve + 1) + '.' : '.') : ' Recibes solo 50 monedas y llegan 2 monstruos más.')));
  if (r.explicacion) card.append(el('p', 'mm-exp', r.explicacion.replace(/\*\*/g, '')));
  const va = toca().ola, fila = el('div', 'ev-row'), b = el('button', 'ev-btn verde', va ? 'A DEFENDER ▸' : respondidas.size < N ? 'SIGUIENTE PREGUNTA ▸' : 'VER MI RESULTADO ▸'); b.type = 'button';
  b.addEventListener('click', () => { if (b.disabled) return; b.disabled = true; capa.hidden = true; celebra.limpiar(); if (va) empezarOleada(); else siguiente(); });   /* lo que dice el botón, aunque el reloj haya bajado mientras leía */ fila.append(b); card.append(fila);
  st.fase = 'listo'; guardar(); hud();
}

/* Después de responder: oleada u otra pregunta, según lo que quede en el reloj */
function seguir() { if (abriendo() || toca().ola) empezarOleada(); else siguiente(); }

/* ══════════ Colocar y retirar instituciones ══════════ */
let sel = 'taller';
function barra() {
  const bar = $('mmBar'); bar.textContent = '';
  ORDEN.forEach(k => {
    const d = INST[k], b = el('button', 'mm-carta' + (sel === k ? ' sel' : '') + (st.monedas < d.costo ? ' caro' : '') + (recargas[k] > 0 ? ' recarga' : '')); b.type = 'button';
    b.dataset.tipo = k; b.style.setProperty('--rec', recargas[k] > 0 ? (recargas[k] / d.recarga) : 0);
    const ic = el('span', 'mm-ic'), im = el('img'); im.src = './juego/iconos/' + k + '.webp'; im.alt = ''; im.decoding = 'sync'; im.onerror = () => { ic.textContent = d.icono; }; ic.append(im); b.title = d.nombre + ' (' + d.costo + '): ' + d.desc; b.setAttribute('aria-label', b.title);
    ic.dataset.costo = d.costo;
    const [n1, n2] = d.nombre.split(' ');
    b.append(ic, el('b', null, n1), el('em', null, n2), el('small', null, '🪙 ' + d.costo + ' · ' + d.desc), el('i', 'mm-tecla', String(ORDEN.indexOf(k) + 1)));
    if (!abierta(k)) { b.classList.add('cerrada'); b.querySelector('small').textContent = '🔒 Oleada ' + oleadaDe(k); b.title = d.nombre + ': llega en la oleada ' + oleadaDe(k); b.setAttribute('aria-label', b.title); ic.dataset.costo = '🔒'; }
    b.addEventListener('click', () => elegir(k));
    bar.append(b);
  });
  const v = el('button', 'mm-carta mm-vender' + (sel === 'vender' ? ' sel' : '')); v.type = 'button';
  v.append(el('span', 'mm-ic', '↩'), el('b', null, 'Cosechar'), el('small', null, 'Recupera la mitad'));
  v.addEventListener('click', () => { sel = 'vender'; barra(); });
  bar.append(v);
}
canvas.addEventListener('pointerdown', e => {
  if (cerrada || portada || pausado || !capa.hidden || !(st.fase === 'oleada' || st.fase === 'entre')) return;
  const cel = E3 && E3.celdaEn(e.clientX, e.clientY); if (!cel) return;
  const { f, c } = cel, hay = instEn(f, c);
  if (sel === 'vender') {
    if (!hay) return;
    st.inst = st.inst.filter(i => i !== hay); st.monedas += Math.floor(INST[hay.tipo].costo / 2); sonar.poner(); guardar(); hud(); return;
  }
  if (hay) { avisar('Esa casilla ya está ocupada.'); sonar.nada(); return; }
  const d = INST[sel];
  if (st.monedas < d.costo) { avisar('Te faltan ' + (d.costo - st.monedas) + ' monedas para ' + d.nombre + '. La Calabaza Ahorro junta más.'); sonar.nada(); return; }
  if (recargas[sel] > 0) { avisar(d.nombre + ' está creciendo: espera ' + Math.ceil(recargas[sel]) + ' s.'); sonar.nada(); return; }
  st.monedas -= d.costo; recargas[sel] = d.recarga; st.inst.push({ tipo: sel, f, c, vida: d.vida, carga: 0, nace: performance.now() });
  chispear(c + 0.5, f, '#8a5a32', 10, 0.7); sonar.poner(); guardar(); hud();
  const cal = sel === 'taller' ? st.inst.filter(i => i.tipo === 'taller').length : 0;
  if (cal > 2) avisar('Rendimientos decrecientes: con ' + cal + ' Calabazas, cada una junta más lento.', 3500);
  else if (sel === 'zanahoria') { const n = ayudadas().filter(i => cerca(i, { f, c })).length; avisar(n ? '¡Productividad! ' + (n === 1 ? '1 verdura vecina trabaja' : n + ' verduras vecinas trabajan') + ' el doble de rápido durante ' + INST.zanahoria.dura + ' segundos.' : 'La Zanahoria acelera ' + INST.zanahoria.dura + ' segundos a las verduras pegadas a ella. Plántala junto a otras.', 4000); }
  else if (INST[sel].cada && ayudadas().some(i => i.f === f && i.c === c)) avisar(d.nombre + ' trabaja el doble gracias a la Zanahoria.', 2600);
});

/* Vista previa al pasar el ratón: casilla verde si se puede plantar, roja si no */
let previa = null;
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') { previa = null; return; }
  previa = E3 ? E3.celdaEn(e.clientX, e.clientY) : null;
});
canvas.addEventListener('pointerleave', () => { previa = null; });
function estadoPrevia() {
  if (!previa || !(st.fase === 'oleada' || st.fase === 'entre') || !capa.hidden) return null;
  const { f, c } = previa, hay = instEn(f, c);
  if (sel === 'vender') return hay ? { f, c, ok: false, ocupada: true } : null;
  return { f, c, tipo: sel, ocupada: !!hay, ok: !hay && st.monedas >= INST[sel].costo && !(recargas[sel] > 0) };
}
/* Atajos de teclado: 1–9 verduras, 0 cosechar, Espacio pausa, V velocidad */
addEventListener('keydown', e => {
  if (cine) { if (e.key === 'Escape') cortarCine(); return; }
  if (cerrada || portada || terminado || /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
  if (e.key >= '1' && e.key <= '9') elegir(ORDEN[+e.key - 1]);
  else if (e.key === '0') { sel = 'vender'; barra(); }
  else if (e.code === 'Space') { e.preventDefault(); $('mmPausa').click(); }
  else if (e.key === 'v' || e.key === 'V') $('mmRapido').click();
});

/* ══════════ HUD y avisos ══════════ */
function hud() {
  $('mmMonedas').textContent = st.monedas;
  $('mmOleada').textContent = Math.max(1, (st.ola || 0) + (st.fase === 'entre' || st.fase === 'fin' ? 0 : 1)); $('mmPreg').textContent = respondidas.size + ' / ' + N;
  $('mmPuestos').textContent = st.puestos.filter(Boolean).length + ' / 5';
  $('mmDet').textContent = st.detenidas;
  barra();
}
function avisar(t, ms = 2200) { const a = $('mmAviso'); a.textContent = t; a.classList.add('show'); clearTimeout(avisar.h); avisar.h = setTimeout(() => a.classList.remove('show'), ms); }
$('mmMudo').textContent = estaMudo() ? '🔇' : '🔊';
$('mmMudo').addEventListener('click', () => { $('mmMudo').textContent = alternarMudo() ? '🔇' : '🔊'; });
$('mmRapido').addEventListener('click', () => {
  velocidad = velocidad === 1 ? 2 : 1; $('mmRapido').classList.toggle('on', velocidad === 2);
  $('mmRapido').textContent = velocidad === 2 ? '⏩ x2' : '⏩'; avisar(velocidad === 2 ? 'Velocidad doble.' : 'Velocidad normal.');
});
$('mmPausa').addEventListener('click', () => {
  if (terminado) return; pausado = !pausado; $('mmPausa').textContent = pausado ? '▶' : '⏸';
  if (pausado) avisar(comun && !st.agotado ? 'Juego en pausa, pero el reloj de la sala sigue corriendo.' : 'Juego en pausa.', 3500); else ultimo = performance.now();
});

/* ══════════ Sala en línea ══════════ */
const tablero = sala ? tableroSala(sala, { alTerminar: s => { if (!terminado) avisar(textoFin(s), 7000); } }) : null;
/* El docente cerró la sala o se acabó el tiempo de clase (porHora): con todo respondido se registra la nota; si faltan
   preguntas, queda guardado sin nota */
function cerrarPartida(porHora) {
  cortarCine();
  if (tablero) tablero.quitar();
  if (terminado || cerrada) return;
  capa.hidden = true;
  if (respondidas.size >= N) { finalizar(true); return; }
  vel.interrumpir(); guardar(); cerrada = true; corriendo = false; ambientar();
  if (porHora && sesion.tarea) avisoPlazo(respondidas.size, N); else if (porHora) avisoTiempo(respondidas.size, N); else { avisoCerrada(textoCerrada(respondidas.size, N)); sesion.esperarNota(); }
}
function iniciarSala() {
  sesion.alCerrarse(() => cerrarPartida(true));
  if (!sala) return;
  sala.alCerrarse(() => cerrarPartida(false));
  sala.mover(() => ({ lugar: st.puestos.filter(Boolean).length, dx: 0, dy: 0, puntos: st.salaPts || 0, prog: (st.salaOl || 0) / N, llegada: 0 }), dormirOculto);   /* el puesto y los compañeros se mantienen al día aunque la ventana no se vea */
  /* Podio en la pantalla del estudiante al terminar la competencia o cerrarse la sala */
  /* El docente suma o quita minutos: las oleadas que siguen se acomodan solas */
  sala.alCambiar(s => { if (!comun || !s || s.id !== sala.id || !s.dura || s.dura === DURA || st.agotado || terminado) return; const d = Math.round((s.dura - DURA) / 60); DURA = s.dura; TOPE = plan(DURA, N, FIJA).tope;
    if (quedan() > 60) st.aviso60 = false; if (d) avisar('Tu docente cambió el tiempo: ' + (d > 0 ? '+' : '−') + Math.abs(d) + (Math.abs(d) === 1 ? ' minuto.' : ' minutos.'), 4000); });
  /* El podio sale unos segundos después del reloj. A quien todavía responde se le muestra al terminar, cuando su nota ya se guardó */
  const alFinal = Object.assign(Object.create(sala), { alPodio: f => sala.alPodio(async (js, yo) => { cortarCine(); while (cine || ((st.agotado || quedan() <= 0) && !terminado && !cerrada)) await new Promise(r => setTimeout(r, 250)); f(js, yo); }) });
  podioEnJuego({ sala: alFinal, ada: sesion.examen.titulo || '', curso: sesion.estudiante.curso, vel: vel, jugando: () => !terminado && !cerrada, ocupado: () => !capa.hidden || cine,
    alAbrir() { mirando = true; }, alCerrar() { mirando = false; ultimo = performance.now(); } });
}

/* ══════════ Escenas de entrada y final ══════════ (cine.js) Solo se ven: la nota ya se envió cuando empieza la del final.
   Si el equipo no puede mostrarlas, o se prefiere sin movimiento, el juego sigue como si no existieran */
let cine = false, luegoCine = null, topeCine = 0;
function ponCine(si) { cine = si; document.body.classList.toggle('en-cine', si); $('mmSaltar').hidden = !si; if (!si) $('mmCine').textContent = ''; }
function verCine(abre) {   /* devuelve una promesa que se cumple al terminar, al saltarla o si no se pudo mostrar */
  if (!E3 || document.hidden || cerrada || !abre({ oye: k => sonar[k](), dice: x => { const c = $('mmCine'); c.textContent = x; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); } })) return Promise.resolve();
  ponCine(true); clearTimeout(topeCine); topeCine = setTimeout(cortarCine, (E3.cine.dura + 8) * 1000);
  return new Promise(ok => { luegoCine = ok; });
}
function cortarCine() { if (!cine) return; clearTimeout(topeCine); E3.cine.cerrar(); callarEscena(); ponCine(false); const f = luegoCine; luegoCine = null; if (f) f(); }
$('mmSaltar').addEventListener('click', cortarCine);

/* ══════════ Final ══════════ */
async function finalizar(directo) {   /* directo: se cerró la clase o la sala; va al resultado sin escena */
  if (terminado) return;
  st.fase = 'fin'; guardar(); terminado = true;
  const salaTermina = sala ? sala.terminar() : null;   /* en paralelo: no demora ni condiciona la nota */
  const puestos = st.puestos.filter(Boolean).length;
  const nota = sesion.terminar({ metricas: { ...vel.metrica(), puestos, detenidas: st.detenidas, timeMs: Math.round(st.tiempoMs) } });
  if (directo !== true) await verCine(ev => E3.cine.final({ puestos: st.puestos, escobas: st.escobas, inst: st.inst, avance: 1 }, ev));
  const res = await nota;
  if (tablero) tablero.quitar();
  $('juego').hidden = true; corriendo = false; document.body.classList.add('en-final'); document.querySelector('.mm-textos')?.remove();
  const sg = Math.round(st.tiempoMs / 1000);
  sesion.mostrarResumen($('final'), res, { titulo: puestos === 5 ? '¡HUERTO DEFENDIDO!' : 'DEFENSA TERMINADA', subtitulo: puestos === 5 ? 'Ningún monstruo de la inflación llegó al mercado.' : 'Salvaste ' + puestos + ' de los 5 puestos del mercado.',
    datos: [[puestos + '/5', 'Puestos a salvo'], [st.detenidas, 'Monstruos detenidos'], vel.activa ? [vel.texto(), 'Tiempo de respuesta'] : [Math.floor(sg / 60) + ':' + String(sg % 60).padStart(2, '0'), 'Tiempo']], extras: [...(vel.activa ? [['Tiempo de respuesta (aciertos)', vel.texto()]] : []), ['Puestos a salvo', puestos + ' de 5'], ['Monstruos detenidos', st.detenidas], ['Oleadas superadas', st.ola || 0], ['Verduras en pie', st.inst.length], ['Tiempo de juego', Math.floor(sg / 60) + ' min ' + (sg % 60) + ' s']] });
  if (salaTermina) salaTermina.then(s => { const t = tarjetaSala(tablero.fin || s, sala); if (t) $('final').append(t); }).catch(() => {});
}

/* Música por fase: Mercado en la pregunta, Desafío en las primeras oleadas, A toda marcha desde la mitad y Duelo final en la última o en el último minuto */
const oirDesde = performance.now() + (comun ? 10000 : 0);   /* en la sala espera la orden del docente antes de poner la propia */
function ambientar() {
  const callada = pausado || mirando || cine || cerrada || terminado || document.hidden || musicaSala() || performance.now() < oirDesde, pelea = st.fase === 'oleada' && capa.hidden;
  const tema = !pelea ? 'mercado' : st.oleada === N || quedan() <= 60 ? 'd3' : st.oleada > N / 2 ? 'd2' : 'd1';
  musicaFase(tema, callada ? 0 : pelea ? 1 : 0.5);
}

/* ══════════ Bucle ══════════ */
let ultimo = performance.now(), corriendo = true, acum = 0, refrescoBarra = 0;
const PASO = 1 / 60;
function cuadro(now) {
  const real = Math.max(0, (now - ultimo) / 1000), dt = Math.min(real, 0.1); ultimo = now; correrReloj(mirando || (cine && !comun) ? 0 : Math.min(real, 1));
  if (!pausado && !mirando && !document.hidden) {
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
  ambientar(); barraOleada(); nivelSala(pausado ? 0 : capa.hidden ? 1 : 0.5);
  const escena = cine ? E3.cine.cuadro(pausado || mirando ? 0 : dt) : null; if (cine && !escena) cortarCine();
  const senal = E3 ? guiar() : null;
  if (escena) E3.render(escena, now);
  else if (E3) E3.render({ cada: CADA, avance: N > 1 ? Math.max(0, st.oleada - 1) / (N - 1) : 0, puestos: st.puestos, escobas: st.escobas, inst: st.inst, alzas, tiros, barridas, sacudir,
    avisos: st.fase === 'oleada' ? [...new Set(porSalir.slice(0, 2).map(x => x.f))] : [], impulsadas: ayudadas(), duraZan: INST.zanahoria.dura, previa: estadoPrevia() || senal,
    vidaBurbuja: ALZAS.blindada.vida * escalaVida * 0.4 }, now);
  if (corriendo) requestAnimationFrame(cuadro);
}
document.addEventListener('visibilitychange', () => { ambientar(); if (document.hidden) cortarCine(); else ultimo = performance.now(); });

/* ══════════ Arranque y reanudar ══════════ */
hud(); iniciarSala();
if (st.fase === 'pregunta' && st.qPos != null && respondidas.has(st.qPos)) st.fase = 'listo';
if (st.fase === 'oleada' || st.fase === 'listo') {
  /* Al recargar a mitad de una oleada, esa oleada empieza de nuevo. Se pasa a «listo» antes,
     para que el bucle no vea una oleada vacía y la dé por terminada. */
  st.fase = 'listo';
  avisar(st.agotado ? 'Continúas donde ibas.' : 'Continúas donde ibas: la oleada empieza de nuevo.');
  setTimeout(seguir, 1200);
} else if (!respondidas.size && !sesion.estadoGuardado && !(comun && pasado() > 20)) verCine(ev => E3.cine.entrada(ev)).then(() => { if (!cerrada && !terminado) seguir(); });   /* partida nueva; quien llega tarde a la sala se salta la escena */
else if (abriendo()) seguir();
else siguiente();
requestAnimationFrame(t => { ultimo = t; requestAnimationFrame(cuadro); });
window.__mm = { get cine() { return cine; }, verCine, cortarCine, get musica() { return sonidoSala(); }, oidoMusica, REFUERZO, sala, quedan, toca, seAcabo, seguir, get duraOla() { return duraOla; }, get DURA() { return DURA; }, get terminado() { return terminado; }, responder, siguiente, get respondidas() { return respondidas; }, recargas, get velocidad() { return velocidad; }, get st() { return st; }, E3, centro: (f, c) => E3.aPantalla(c + 0.5, f, 0.1), get alzas() { return alzas; }, abiertas, abierta, guia, sesion, INST, paso, empezarOleada, get fase() { return st.fase; } };   /* solo para pruebas */
