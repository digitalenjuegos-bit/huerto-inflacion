/* ══════════════════════════════════════════════════════════════════════════
   Configuración del juego. Es el ÚNICO archivo de la base que cambia de un
   juego a otro (además del juego en sí).

   Datos en Firebase (rama kart_economia, la única con reglas abiertas):
   · Compartidos por todos los juegos: bancos/, nominas/, nominas_activo,
     docente/claveHash  → un banco Aiken, una nómina y una clave sirven para todos.
   · Propios de cada juego: juegos/<JUEGO.id>/{notas, ajustes, activa, curso_activo}
   ══════════════════════════════════════════════════════════════════════════ */

export const JUEGO = {
  id: 'huerto-inflacion',            /* minúsculas y guiones; nunca cambiarlo con notas guardadas */
  titulo: 'Huerto contra la Inflación',
  subtitulo: 'Economía IB',
  rankingMax: 10,                       /* el ranking proyectado muestra solo el top 10 */
  maxPreguntas: 20,
  palabraJugador: 'defensor',
  palabraJugadores: 'defensores',
  tareas: true,   /* tareas para la casa, con fecha de inicio y de fin (base/tareas.js) */
  sala: { unidad: ' pts', regla: 'Va primero quien suma más puntos: 10 por cada puesto a salvo al superar una oleada.',
    reloj: 'visible', adelanto: 6000, podio: { dir: 'juego/podio/', figuras: ['taller', 'torre', 'ancla', 'tomate', 'zanahoria', 'lechuga', 'cebolla', 'rabano'], nombres: { taller: 'Calabaza Ahorro', torre: 'Mazorca Bonos', ancla: 'Coliflor Ancla', tomate: 'Tomate Competencia', zanahoria: 'Zanahoria Productividad', lechuga: 'Lechuga Subsidio', cebolla: 'Cebolla Tasa', rabano: 'Rábano Previsión' } } },             /* sala en línea: 10 puntos por puesto a salvo al superar cada oleada */
  /* Desempate después de los aciertos ocultos: más puestos a salvo, luego más alzas detenidas */
  metricas: [
    { clave: 'respuesta', etiqueta: 'Tiempo de respuesta', formato: 'tiempo', orden: 'asc' },   /* solo de los aciertos; nunca toca la nota */
    { clave: 'puestos', etiqueta: 'Puestos a salvo', formato: 'numero', orden: 'desc' },
    { clave: 'detenidas', etiqueta: 'Monstruos detenidos', formato: 'numero', orden: 'desc' }
  ],
  ajustesExtra: [
    { clave: 'velocidad', etiqueta: 'Velocidad de respuesta en el ranking (no afecta la nota)', opciones: [['60', 'Cuenta, máximo 60 s por pregunta'], ['90', 'Cuenta, máximo 90 s por pregunta'], ['120', 'Cuenta, máximo 2 min por pregunta'], ['180', 'Cuenta, máximo 3 min por pregunta'], ['no', 'No cuenta']], defecto: '90' },
    { clave: 'dificultad', etiqueta: 'Dificultad de las oleadas', opciones: [['suave', 'Suave'], ['normal', 'Normal'], ['dificil', 'Difícil']], defecto: 'suave' }
  ]
};

export const FIREBASE_DB_URL_REAL = 'https://coevaluacionhistoria-default-rtdb.firebaseio.com';
export const FIREBASE_ROOT = 'kart_economia';

/* Huella SHA-256 de la clave por defecto del panel. Si el docente cambió la clave
   (pestaña CLAVE, en cualquier juego), vale la del servidor, que es compartida. */
export const TEACHER_KEY_HASH = '7e1d67c1260f8592ee80e0eac8535a2b2aee7c80a92f9be791b7d4acbda7b699';

/* ?db=<url> solo en localhost, para probar con qa/fake-firebase.py sin tocar datos reales */
const LOCAL = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const FIREBASE_DB_URL = (LOCAL && new URLSearchParams(location.search).get('db')) || FIREBASE_DB_URL_REAL;

/* Prefijo de todo lo que se guarda en el navegador: cada juego del mismo sitio
   (digitalenjuegos-bit.github.io) tiene el suyo y no se mezclan. */
export const LS = 'eco_' + JUEGO.id + '_';
/* La sesión del docente sí se comparte entre juegos y con el kart: misma clave, misma pestaña. */
export const SESSION_KEY = 'kart_docente_sesion';
export const LEVELS = ['1BGU', '2BGU', '3BGU'];
