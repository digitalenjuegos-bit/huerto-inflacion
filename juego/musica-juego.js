/* Música por fase cuando no hay sala (tareas, práctica, prueba del docente). En la sala manda la del docente (musica.js) y esta calla.
   Temas propios, calculados en temas.js: sin archivos. Cada tema sigue donde se quedó, para no oír siempre el comienzo.
   Nunca frena la partida: cualquier fallo se ignora. */
import { componer, HZ } from './temas.js';
import { salidaSonido } from './sonido.js';
const FUERTE = 0.1, dormir = ms => new Promise(f => setTimeout(f, ms)), hechos = {}, lugar = {};
const partitura = (id, c) => hechos[id] = hechos[id] || componer(id, () => dormir(0)).then(S => { const b = c.createBuffer(1, S.length, HZ); b.copyToChannel(S, 0); return b; }).catch(e => { delete hechos[id]; throw e; });
let act = '', suena = '', nivel = 0, fuente = null, gan = null, desde = 0, punto = 0, lista = false;
const vol = () => FUERTE * nivel;
/* Se llama en cada cuadro: tema de la fase y nivel (0 calla, 1 en la oleada) */
export function musicaFase(tema, n) {
  if (!n && !fuente) { nivel = 0; act = ''; return; }
  const x = salidaSonido(); if (!x || x.c.state !== 'running') return;
  if (n !== nivel) { nivel = n; if (gan) gan.gain.setTargetAtTime(vol(), x.c.currentTime, 0.25); }
  if (n && tema !== act) { act = tema; cambiar(x); }
}
async function cambiar(x) {
  const id = act, c = x.c; let b; try { b = await partitura(id, c); } catch (e) { return; }
  if (id === act && id !== suena) {   /* mientras se calcula sigue la anterior */
    const t = c.currentTime + 0.05;
    if (fuente) { lugar[suena] = (punto + t - desde) % fuente.buffer.duration; gan.gain.setTargetAtTime(0, t, 0.2); fuente.stop(t + 1.2); }
    fuente = c.createBufferSource(); fuente.buffer = b; fuente.loop = true; gan = c.createGain(); gan.gain.setValueAtTime(0.0001, t); gan.gain.setTargetAtTime(vol(), t, 0.25);
    fuente.connect(gan).connect(x.a); desde = t; punto = lugar[id] || 0; fuente.start(t, punto); suena = id;
  }
  if (!lista) { lista = true; for (const k of ['mercado', 'd1', 'd2', 'd3']) { await partitura(k, c).catch(() => {}); await dormir(500); } }   /* los demás quedan listos antes de su fase */
}
export const oidoMusica = () => ({ tema: suena, nivel, volumen: gan ? gan.gain.value : 0 });   /* solo para pruebas */
