/* Reloj de la partida y tamaño de las oleadas. Sin pantalla ni red: se prueba con node qa/oleadas-test.mjs.
   La partida dura como máximo lo que elige el docente (15 minutos si no cambia nada). El reloj cuenta todo: leer, responder y defender.
   Después de cada respuesta se decide con lo que queda: si caben oleadas para todas las preguntas, va una por pregunta; si son muchas
   preguntas, se juntan dos o tres antes de cada oleada. Por eso sirve igual para quien llega tarde, recarga la página o lee despacio.
   El reloj nunca toca la nota: al llegar a cero solo se acaban las oleadas, y las preguntas que falten se responden sin prisa. */
export const MINUTOS = [5, 8, 10, 12, 15], POR_DEFECTO = 15;
export const LEE = 22;                     /* segundos que suele tomar leer y responder una pregunta */
export const CORTA = 45, LARGA = 150;      /* una oleada dura entre estos segundos */
export const APENAS = 30;                  /* con menos que esto en el reloj ya no empieza otra */
export const JUNTAS = 3;                   /* máximo de preguntas seguidas antes de una oleada */
export const AVISO = 8, PRIMERO = 15, COLA = 26, PAUSA = 3;   /* para plantar antes del primer monstruo; para que el último cruce; entre oleada y pregunta */
export const segundos = a => (MINUTOS.includes(Number(a && a.reloj)) ? Number(a.reloj) : POR_DEFECTO) * 60;

/* T = segundos en el reloj, q = preguntas que faltan, g = respondidas desde la última oleada, fija = segundos por oleada que eligió
   el docente (0 = automática), tope = lo más que dura una. Devuelve { ola: false } (sigue otra pregunta) u { ola: true, dura } */
export function decide(T, q, g, { fija = 0, tope = LARGA } = {}) {
  if (T < APENAS) return { ola: false };
  const base = fija || CORTA, caben = Math.max(1, Math.floor((T - q * LEE) / (base + PAUSA)));
  const tam = Math.min(JUNTAS, Math.max(1, Math.ceil((g + q) / Math.min(g + q, caben))));
  if (q > 0 && g < tam && T - LEE >= APENAS) return { ola: false };   /* si otra pregunta dejaría sin tiempo, se defiende ya */
  const olas = 1 + Math.ceil(q / Math.max(1, Math.min(JUNTAS, g))), toca = (T - q * LEE) / olas - PAUSA;
  return { ola: true, dura: Math.round(Math.min(T, Math.max(CORTA, Math.min(fija || tope, toca)))) };
}
/* La partida abre con una oleada de práctica, sin pregunta: esto dura */
export const apertura = dura => dura >= 480 ? 60 : CORTA;
/* La partida completa de quien lee a ritmo normal. Su oleada más larga es el tope para todos: responder rápido no trae oleadas más pesadas */
export function plan(dura, preguntas, fija = 0, lee = LEE, tope = LARGA) {
  let T = dura - apertura(dura) - PAUSA, g = 0, fin = 0;   /* «olas» no cuenta la de apertura */ const olas = [];
  for (let q = preguntas - 1; q >= 0; q--) { T -= lee; g++; const d = decide(T, q, g, { fija, tope }); if (d.ola) { olas.push({ g, dura: d.dura }); fin = dura - T + d.dura; T -= d.dura + PAUSA; g = 0; } }
  return { olas, fin, sobra: Math.round(T), sinOla: g, tope: olas.length ? Math.max(...olas.map(o => o.dura)) : CORTA };
}
/* Los monstruos de una oleada. avance 0..1 según las preguntas; dif = { extra }; extra = los que llegan por respuestas falladas.
   Las oleadas largas vienen en hordas, con un respiro entre una y otra */
export function armar({ dura, avance, n, dif = { extra: 0 }, extra = 0, ultima = false, primera = false, refuerzo = 0, filas = 5 }) {
  if (primera) return practica(dura, dif.extra + extra);
  const V = Math.max(8, dura - AVISO - COLA), cada = 5.6 - avance * 2.1 - dif.extra * 0.6;
  const total = Math.round((Math.max(2, 1 + Math.floor(V / cada)) + dif.extra) * (1 + refuerzo)) + extra, hordas = total > 9 ? Math.min(4, Math.round(total / 6)) : 1, por = Math.ceil(total / hordas);
  const RESPIRO = 3, paso = Math.max(0.8, (V - (hordas - 1) * RESPIRO) / Math.max(1, total - 1)), l = [];
  for (let k = 0; k < total; k++) {
    const r = (k * 37 + n * 13) % 10, abre = k > 0 && k % por === 0, cierra = ultima && k >= total - 3;   /* la última oleada cierra con una avalancha */
    const tipo = avance > 0.55 && r < 3 ? 'blindada' : avance > 0.25 && r > 6 ? 'veloz' : 'alza';
    l.push({ tipo, f: (k * 3 + n * 2) % filas, espera: k === 0 ? AVISO : cierra ? 0.8 : paso + (abre ? RESPIRO : 0), horda: abre });
  }
  return l;
}
/* Cuánto se refuerzan los monstruos según el huerto (0 a 1): nada con pocas verduras o con puestos cerrados; todo con un huerto lleno y los cinco puestos.
   Así la partida sigue siendo un reto para quien juega bien sin castigar a quien va perdiendo */
export const presion = (verduras, puestos) => Math.max(0, Math.min(1, (verduras - 7) / 13)) * (puestos >= 5 ? 1 : puestos === 4 ? 0.5 : 0);
/* La primera oleada es para aprender: más tiempo para plantar, menos monstruos y solo por las tres calles del centro */
function practica(dura, extra) {
  const V = Math.max(6, dura - PRIMERO - COLA), total = Math.min(6, 2 + Math.floor(V / 12)) + extra, paso = Math.max(1.5, V / Math.max(1, total - 1));
  return Array.from({ length: total }, (_, k) => ({ tipo: 'alza', f: [2, 1, 3][k % 3], espera: k === 0 ? PRIMERO : paso, horda: false }));
}
/* Cuántas verduras se pueden usar tras superar «hechas» oleadas: 3 al empezar y 2 más cada vez (más, si la partida tiene pocas oleadas) */
export const porOleada = olas => Math.max(2, Math.ceil(6 / Math.max(1, olas - 1)));
export const abiertasEn = (hechas, olas) => olas <= 1 ? 9 : Math.min(9, 3 + hechas * porOleada(olas));
/* Lo que lee el docente al abrir la sala */
export function explica(dura, preguntas, fija) {
  const p = plan(dura, preguntas, fija), n = p.olas.length, junta = Math.max(0, ...p.olas.map(o => o.g)), s = p.tope;
  const media = s < 60 ? s + ' segundos' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '');
  return 'La partida dura como máximo ' + Math.round(dura / 60) + ' minutos. Empieza con una oleada de práctica, sin pregunta. Después, con ' + preguntas + (preguntas === 1 ? ' pregunta hay ' : ' preguntas hay ') + (n === 1 ? '1 oleada' : 'unas ' + n + ' oleadas') + ' de hasta ' + media +
    (junta > 1 ? ', con ' + junta + ' preguntas antes de cada una' : ', una por pregunta') + '. Al acabarse el reloj, en la sala sale el podio y la partida se cierra; en una tarea, las preguntas que falten se responden después, sin oleadas.' + (p.sobra < -5 || p.sinOla ? ' Son muchas preguntas para este tiempo: con más minutos o menos preguntas se juega mejor.' : '');
}
