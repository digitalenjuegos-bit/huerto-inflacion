/* ══════════════════════════════════════════════════════════════════════════
   Huerto contra la Inflación — escena 3D (Three.js).
   Todo es diseño propio: verduras defensoras, monstruos de la inflación y barrio
   modelados en Blender (carpeta modelos/, se cargan con modelos3d.js). Si un archivo
   no llega, quedan las figuras simples armadas aquí (esferas, cápsulas, conos).
   El juego (juego.js) guarda las reglas; aquí solo se dibuja y se calcula qué
   casilla tocó el estudiante.

   Coordenadas: cada casilla mide 1. Columna c → x = c + 0.5; calle f → z = f + 0.5.
   Los monstruos usan x continua (0 = borde de los puestos, 9.4 = entrada).
   ══════════════════════════════════════════════════════════════════════════ */
import { crearCielo } from './cielo-portada.js';
import { crearGlobos } from './globos.js';
import * as THREE from 'three';
import { crearMovimiento } from './movimiento.js';
import { crearEfk } from './efk.js';
import { crearAmbiente } from './ambiente.js';
import { cargar, hay, modelo, MAT } from './modelos3d.js';
import { crearCine } from './cine.js';

export function crearEscena(canvas, { FILAS, COLS }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

  /* Cielo de atardecer (degradado en una textura de fondo) */
  function texturaCielo(colores) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    colores.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const cieloJuego = texturaCielo([[0, '#6fa8e0'], [0.6, '#ffd2a0'], [1, '#ffe7c4']]);
  scene.background = cieloJuego;
  scene.fog = new THREE.Fog('#ffd9b0', 22, 48);

  /* Luces */
  const hemi = new THREE.HemisphereLight('#fff4e0', '#6a4a2a', 1.15); scene.add(hemi);
  const sol = new THREE.DirectionalLight('#fff1d6', 1.6);
  sol.position.set(-4, 12, 9); sol.target.position.set(4.5, 0, 2.5);
  sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sol.shadow.bias = -0.0015;
  scene.add(sol, sol.target);

  /* Materiales compartidos (se reutilizan para no cargar las laptops) */
  const cacheMat = new Map();
  function M(color, extra = {}) {
    const k = color + JSON.stringify(extra);
    if (!cacheMat.has(k)) cacheMat.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0, ...extra }));
    return cacheMat.get(k);
  }
  const G = {
    esfera: new THREE.SphereGeometry(1, 20, 14), esferaBaja: new THREE.SphereGeometry(1, 12, 8),
    caja: new THREE.BoxGeometry(1, 1, 1), cil: new THREE.CylinderGeometry(1, 1, 1, 14),
    cono: new THREE.ConeGeometry(1, 1, 14), techo: new THREE.ConeGeometry(1, 1, 4),
    capsula: new THREE.CapsuleGeometry(1, 1.6, 6, 14), ico: new THREE.IcosahedronGeometry(1, 1),
    toro: new THREE.TorusGeometry(1, 0.28, 8, 20)
  };
  function malla(geo, mat, [x = 0, y = 0, z = 0] = [], [sx = 1, sy = sx, sz = sx] = [], sombra = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    m.castShadow = sombra; m.receiveShadow = false; return m;
  }
  /* Ojos caricaturescos mirando hacia la cámara y un poco hacia un lado */
  function ojos(g, x, y, z, r, sep = 1.15, enojo = false) {
    [-1, 1].forEach(s => {
      g.add(malla(G.esfera, M('#ffffff'), [x + s * r * sep, y, z], [r, r, r * 0.8], false));
      g.add(malla(G.esfera, M('#1b2540'), [x + s * r * sep + r * 0.15, y - r * 0.05, z + r * 0.62], [r * 0.5], false));
      g.add(malla(G.esfera, M('#ffffff'), [x + s * r * sep + r * 0.05, y + r * 0.2, z + r * 0.95], [r * 0.15], false));
      if (enojo) { const c = malla(G.caja, M('#1b2540'), [x + s * r * sep, y + r * 1.05, z + r * 0.3], [r * 1.4, r * 0.25, r * 0.3], false); c.rotation.z = -s * 0.45; g.add(c); }
    });
  }
  function boca(g, x, y, z, r, color = '#5a2a14') { const b = malla(G.toro, M(color), [x, y, z], [r, r, r * 0.6], false); b.rotation.z = Math.PI; b.scale.y = r * 0.7; g.add(b); }

  /* ══════════ Verduras defensoras ══════════ */
  function crearVerdura(tipo) {
    const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo); g.userData.cuerpo = cuerpo;
    if (hay(tipo)) {   /* modelo de Blender; la moneda y el cañón van sueltos porque se mueven */
      cuerpo.add(modelo(tipo));
      if (tipo === 'taller') { const m = modelo('moneda'); cuerpo.add(m); g.userData.moneda = m; g.userData.gira = 'y'; }
      if (tipo === 'torre') { const k = modelo('canon'); k.position.set(0.15, 0.4, 0.06); k.rotation.z = -Math.PI / 2; cuerpo.add(k); g.userData.canon = k; g.userData.largo = 1; }
    } else if (tipo === 'taller') {   /* Calabaza Ahorro: calabaza-alcancía con ranura y moneda que sube */
      [[-0.13, '#e87a1a'], [0.13, '#e87a1a'], [0, '#f39a3a']].forEach(([x, c]) => cuerpo.add(malla(G.esfera, M(c), [x, 0.27, 0], [0.2, 0.24, 0.24])));
      cuerpo.add(malla(G.cil, M('#4f7d24'), [0, 0.53, 0], [0.04, 0.12, 0.04]));
      cuerpo.add(malla(G.caja, M('#7a3d0c'), [0, 0.5, 0], [0.16, 0.02, 0.05], false));
      const moneda = malla(G.cil, M('#ffd35a', { metalness: 0.4, roughness: 0.3 }), [0, 0.7, 0], [0.09, 0.025, 0.09]); moneda.rotation.x = Math.PI / 2;
      cuerpo.add(moneda); g.userData.moneda = moneda;
      ojos(cuerpo, 0, 0.33, 0.2, 0.05); boca(cuerpo, 0, 0.21, 0.22, 0.06);
    } else if (tipo === 'torre') {   /* Mazorca Bonos: maíz con hojas y boca-cañón */
      cuerpo.add(malla(G.capsula, M('#f5cf3a'), [0, 0.42, 0], [0.15, 0.17, 0.15]));
      for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) cuerpo.add(malla(G.esferaBaja, M('#e8b420'), [j * 0.08, 0.25 + k * 0.1, 0.13 - Math.abs(j) * 0.04], [0.032], false));
      [-1, 1].forEach(s => { const h = malla(G.esfera, M('#6fae3c'), [s * 0.14, 0.28, -0.02], [0.07, 0.26, 0.1]); h.rotation.z = s * 0.35; cuerpo.add(h); });
      ojos(cuerpo, 0, 0.58, 0.12, 0.045);
      const canon = malla(G.cil, M('#7a4a10'), [0.13, 0.45, 0.06], [0.055, 0.12, 0.055]); canon.rotation.z = Math.PI / 2; cuerpo.add(canon); g.userData.canon = canon;
    } else if (tipo === 'muro') {   /* Papa Reserva: papa grande con casco y moneda */
      cuerpo.add(malla(G.ico, M('#c9995a', { flatShading: true }), [0, 0.3, 0], [0.3, 0.3, 0.27]));
      [[-0.12, 0.2, 0.25], [0.15, 0.36, 0.23], [0.05, 0.12, 0.26]].forEach(p => cuerpo.add(malla(G.esferaBaja, M('#a87a40'), p, [0.025], false)));
      const casco = malla(G.esfera, M('#8a95a3', { metalness: 0.3, roughness: 0.4 }), [0, 0.47, 0], [0.26, 0.17, 0.24]); cuerpo.add(casco);
      cuerpo.add(malla(G.cil, M('#ffd35a', { metalness: 0.4, roughness: 0.3 }), [0, 0.63, 0], [0.05, 0.02, 0.05]));
      ojos(cuerpo, 0, 0.33, 0.24, 0.05, 1.2, true);
      cuerpo.add(malla(G.caja, M('#5a3a1a'), [0, 0.2, 0.26], [0.12, 0.025, 0.02], false));
    } else if (tipo === 'ancla') {   /* Coliflor Ancla: coliflor escarchada con bufanda */
      [[-0.2, 0.18, 0.02, 0.5], [0.2, 0.18, 0.02, -0.5]].forEach(([x, y, z, r]) => { const h = malla(G.esfera, M('#5f9e3a'), [x, y, z], [0.1, 0.2, 0.08]); h.rotation.z = r; cuerpo.add(h); });
      [[0, 0.5, 0, 0.17], [-0.14, 0.42, 0.02, 0.14], [0.14, 0.42, 0.02, 0.14], [-0.08, 0.32, 0.08, 0.14], [0.08, 0.32, 0.08, 0.14], [0, 0.42, -0.1, 0.15]]
        .forEach(([x, y, z, r]) => cuerpo.add(malla(G.esfera, M('#f2f8fb'), [x, y, z], [r])));
      [[-0.05, 0.6, 0.06], [0.1, 0.52, 0.12]].forEach(p => cuerpo.add(malla(G.esferaBaja, M('#bfe6f5', { emissive: '#3a7ea0', emissiveIntensity: 0.3 }), p, [0.04], false)));
      const buf = malla(G.toro, M('#2f7de1'), [0, 0.2, 0], [0.18, 0.18, 0.18]); buf.rotation.x = Math.PI / 2; cuerpo.add(buf);
      ojos(cuerpo, 0, 0.36, 0.2, 0.045);
    } else {   /* respaldo simple de las verduras nuevas, si el archivo de Blender no carga */
      const [c, w, h] = { rabano: ['#d92f68', 0.2, 0.2], zanahoria: ['#ee7f27', 0.16, 0.3], lechuga: ['#93d35c', 0.26, 0.22], cebolla: ['#c777bd', 0.24, 0.27], tomate: ['#e5392b', 0.27, 0.23] }[tipo] || ['#8bc34a', 0.22, 0.22];
      cuerpo.add(malla(G.esfera, M(c), [0, h, 0], [w, h, w])); cuerpo.add(malla(G.cil, M('#5fa832'), [0, h * 2 + 0.05, 0], [0.04, 0.14, 0.04])); ojos(cuerpo, 0, h * 1.15, w * 0.85, 0.05); boca(cuerpo, 0, h * 0.8, w * 0.92, 0.05);
    }
    g.traverse(o => { if (o.isMesh) o.userData.matBase = o.material; });
    g.rotation.y = 0.35;   /* mira hacia la entrada de los monstruos y a la cámara */
    return g;
  }

  /* ══════════ Monstruos de la inflación ══════════ */
  const COLOR_M = { alza: ['#8e5bd6', '#5e3596'], veloz: ['#f08a2c', '#b25a10'], blindada: ['#d94a6a', '#8f2340'] };
  const matBurbuja = new THREE.MeshStandardMaterial({ color: '#bfeaff', transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.2 });
  function crearMonstruo(tipo) {
    const [c1, c2] = COLOR_M[tipo], r = tipo === 'veloz' ? 0.2 : tipo === 'blindada' ? 0.3 : 0.24;
    const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo);
    if (hay(tipo)) {
      const matCuerpo = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.5, vertexColors: true });
      cuerpo.add(modelo(tipo, { cuerpo: matCuerpo }));
      const piernas = [-1, 1].map(s => { const p = modelo('pierna-' + tipo); p.position.set(s * r * 0.45, 0.1, 0); g.add(p); return p; });
      const boca = modelo('boca-' + tipo); boca.position.set(0, r * 0.75 + 0.12, r * 0.85); cuerpo.add(boca);
      let burbuja = null;
      if (tipo === 'blindada') { burbuja = malla(G.esfera, matBurbuja, [0, r + 0.14, 0], [r * 1.5], false); g.add(burbuja); }
      g.userData = { cuerpo, piernas, boca, matCuerpo, burbuja, r, c1 }; g.rotation.y = -0.45; return g;
    }
    const matCuerpo = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.45, metalness: 0.05 });
    const panza = malla(G.esfera, matCuerpo, [0, r + 0.12, 0], [r, r * 1.05, r * 0.95]); cuerpo.add(panza);
    cuerpo.add(malla(G.esfera, M('#ffffff', { transparent: true, opacity: 0.35 }), [-r * 0.35, r * 1.55 + 0.12, r * 0.45], [r * 0.22, r * 0.14, r * 0.1], false));
    const piernas = [-1, 1].map(s => { const p = malla(G.capsula, M(c2), [s * r * 0.45, 0.1, 0], [0.05, 0.05, 0.05]); g.add(p); return p; });
    /* cuernos de etiqueta de precio */
    [-1, 1].forEach(s => { const t = malla(G.caja, M('#ffe07a'), [s * r * 0.5, r * 2.05 + 0.12, 0], [r * 0.32, r * 0.42, r * 0.08]); t.rotation.z = -s * 0.45; cuerpo.add(t);
      cuerpo.add(malla(G.esferaBaja, M('#a0721a'), [s * r * 0.58, r * 2.2 + 0.12, r * 0.05], [r * 0.05], false)); });
    /* ojos: uno grande (Inflatón, Burbujón) o dos de prisa (Especulín) */
    if (tipo === 'veloz') ojos(cuerpo, 0, r * 1.25 + 0.12, r * 0.78, r * 0.26, 1.1, true);
    else {
      cuerpo.add(malla(G.esfera, M('#ffffff'), [0, r * 1.3 + 0.12, r * 0.7], [r * 0.38, r * 0.38, r * 0.3], false));
      cuerpo.add(malla(G.esfera, M('#1b2540'), [-r * 0.08, r * 1.28 + 0.12, r * 0.95], [r * 0.18], false));
      cuerpo.add(malla(G.esfera, M('#ffffff'), [-r * 0.14, r * 1.38 + 0.12, r * 1.08], [r * 0.06], false));
      const ceja = malla(G.caja, M(c2), [0, r * 1.72 + 0.12, r * 0.72], [r * 0.7, r * 0.1, r * 0.1], false); ceja.rotation.z = 0.2; cuerpo.add(ceja);
    }
    /* boca con dientes de sierra */
    const boca = new THREE.Group(); boca.position.set(0, r * 0.75 + 0.12, r * 0.85);
    boca.add(malla(G.esfera, M('#3a1530'), [0, 0, 0], [r * 0.4, r * 0.16, r * 0.12], false));
    for (let k = -1; k <= 1; k++) { const d = malla(G.cono, M('#ffffff'), [k * r * 0.18, r * 0.09, r * 0.05], [r * 0.06, r * 0.12, r * 0.04], false); d.rotation.z = Math.PI; boca.add(d); }
    cuerpo.add(boca);
    let burbuja = null;
    if (tipo === 'blindada') { burbuja = malla(G.esfera, matBurbuja, [0, r + 0.12, 0], [r * 1.45], false); g.add(burbuja); }
    g.userData = { cuerpo, piernas, boca, matCuerpo, burbuja, r, c1 };
    g.rotation.y = -0.45;   /* camina hacia la izquierda mirando un poco a la cámara */
    return g;
  }

  /* ══════════ Escenario: huerto, puestos, calle y barrio ══════════ */
  const fijo = new THREE.Group(), casero = new THREE.Group(); scene.add(fijo); fijo.add(casero);   /* casero = lo que reemplazan los modelos */
  const suelo = malla(new THREE.PlaneGeometry(80, 60), M('#c9a477'), [4.5, -0.01, 6], [1], false);
  suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; fijo.add(suelo);
  for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) {
    const t = malla(G.caja, M((f + c) % 2 ? '#9c6b40' : '#ad7a49'), [c + 0.5, 0.04, f + 0.5], [0.96, 0.08, 0.96], false);
    t.receiveShadow = true; casero.add(t);
    /* surcos */
    for (let k = -1; k <= 1; k++) { const s = malla(G.caja, M('#7e5230'), [c + 0.5, 0.085, f + 0.5 + k * 0.25], [0.8, 0.01, 0.05], false); s.receiveShadow = true; casero.add(s); }
  }
  /* bordes de pasto entre calles */
  for (let f = 0; f <= FILAS; f++) casero.add(malla(G.caja, M('#6e9e3a'), [COLS / 2, 0.05, f], [COLS + 0.2, 0.1, 0.06], false));
  /* vereda y calle de fondo */
  const vereda = malla(G.caja, M('#b9b2a6'), [4.5, 0.06, -0.55], [30, 0.12, 0.9], false); vereda.receiveShadow = true; fijo.add(vereda);
  const calle = malla(G.caja, M('#5f6672'), [4.5, 0.02, -1.6], [30, 0.04, 1.2], false); calle.receiveShadow = true; fijo.add(calle);
  /* casitas del barrio */
  const coloresCasa = ['#d98b6b', '#e8b86a', '#9fb3c8', '#d79b9b', '#a9c48a'];
  for (let k = 0; k < 9; k++) {
    const x = -6 + k * 2.6, h = 1.4 + ((k * 37) % 9) / 10, casa = new THREE.Group();
    casa.add(malla(G.caja, M(coloresCasa[k % 5]), [0, h / 2, 0], [1.9, h, 1.4]));
    const techo = malla(G.techo, M('#7a4b3a'), [0, h + 0.4, 0], [1.5, 0.8, 1.15]); techo.rotation.y = Math.PI / 4; casa.add(techo);
    [-0.45, 0.45].forEach(dx => casa.add(malla(G.caja, M('#fff3c4', { emissive: '#ffd77a', emissiveIntensity: 0.5 }), [dx, h * 0.62, 0.71], [0.32, 0.32, 0.02], false)));
    casa.add(malla(G.caja, M('#6b4430'), [0, 0.35, 0.71], [0.34, 0.7, 0.02], false));
    casa.position.set(x, 0, -3.3); casero.add(casa);
  }
  /* faroles */
  const lucesFarol = [];
  for (let k = 0; k < 4; k++) {
    const x = 0.5 + k * 3, farol = new THREE.Group();
    farol.add(malla(G.cil, M('#3d4654'), [0, 0.9, 0], [0.05, 1.8, 0.05]));
    farol.add(malla(G.caja, M('#3d4654'), [0, 1.85, 0], [0.24, 0.2, 0.24]));
    const luz = malla(G.esfera, new THREE.MeshStandardMaterial({ color: '#ffe07a', emissive: '#ffcf4a', emissiveIntensity: 1.2 }), [0, 1.82, 0], [0.09], false);
    luz.position.set(x, 1.82, -0.95); fijo.add(luz); lucesFarol.push(luz); farol.position.set(x, 0, -0.95); casero.add(farol);
  }
  /* puestos del mercado (a la izquierda de cada calle) */
  const TOLDO = ['#e4513f', '#2f7de1', '#f2b632', '#3bb273', '#9b59d0'];
  const puestos = [];
  for (let f = 0; f < FILAS; f++) {
    const p = new THREE.Group(); p.position.set(-0.75, 0, f + 0.5);
    const mesa = malla(G.caja, M('#fff8ea'), [0, 0.3, 0], [0.9, 0.6, 0.8]); p.add(mesa);
    [-0.4, 0.4].forEach(dz => [-0.38, 0.38].forEach(dx => p.add(malla(G.cil, M('#8a5a32'), [dx, 0.55, dz], [0.03, 1.1, 0.03]))));
    const toldo = new THREE.Group(); toldo.position.y = 1.1;
    for (let k = 0; k < 4; k++) toldo.add(malla(G.caja, M(k % 2 ? '#ffffff' : TOLDO[f]), [-0.34 + k * 0.226, 0, 0], [0.226, 0.06, 0.95]));
    toldo.rotation.z = 0.12; p.add(toldo);
    const frutas = new THREE.Group();
    [['#f2b632', -0.22], ['#3bb273', 0], ['#e4513f', 0.22]].forEach(([c, dz]) => frutas.add(malla(G.esfera, M(c), [0.1, 0.68, dz], [0.09])));
    p.add(frutas);
    const cartelCerrado = malla(G.caja, M('#5b5248'), [0.47, 0.45, 0], [0.04, 0.3, 0.7], false); cartelCerrado.visible = false; p.add(cartelCerrado);
    const escoba = new THREE.Group();
    escoba.add(malla(G.cil, M('#9a6a3a'), [0, 0.45, 0], [0.025, 0.7, 0.025]));
    escoba.add(malla(G.cono, M('#e9c46a'), [0, 0.08, 0], [0.13, 0.22, 0.13]));
    escoba.add(malla(G.cil, M('#c0392b'), [0, 0.2, 0], [0.11, 0.04, 0.11]));
    escoba.rotation.z = -0.35; escoba.position.set(0.55, 0, 0.28); p.add(escoba);
    const pinta = abierto => toldo.children.forEach((m, k) => { m.material = abierto ? M(k % 2 ? '#ffffff' : TOLDO[f]) : M(k % 2 ? '#d8d2c8' : '#9c948a'); });
    p.userData = { frutas, cartelCerrado, escoba, pinta };
    fijo.add(p); puestos.push(p);
  }
  fijo.traverse(o => { if (o.isMesh && o !== suelo) o.receiveShadow = true; });

  /* ── El mismo escenario con los modelos de Blender. Lo repetido se dibuja de una vez (InstancedMesh). ── */
  const luzVentana = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffc45a', emissiveIntensity: 0.55 });
  const tinte = color => M(color, { vertexColors: true }), obj = new THREE.Object3D(), color = new THREE.Color();
  /* lugares: [x, y, z, giro, escala, color] */
  function repetir(grupo, lugares, sombra = true) {
    modelo(grupo, { luz: luzVentana, tinte: tinte('#ffffff') }).children.forEach(parte => {
      const im = new THREE.InstancedMesh(parte.geometry, parte.material, lugares.length), pinta = parte.material === tinte('#ffffff');
      lugares.forEach(([x, y, z, giro = 0, esc = 1, col = '#ffffff'], k) => { obj.position.set(x, y, z); obj.rotation.set(0, giro, 0); obj.scale.setScalar(esc); obj.updateMatrix(); im.setMatrixAt(k, obj.matrix); if (pinta) im.setColorAt(k, color.set(col)); });
      im.castShadow = sombra; im.receiveShadow = true; fijo.add(im);
    });
  }
  function ponerEscenario() {
    fijo.remove(casero);
    const tierra = [], pasto = [];
    for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) tierra.push([c + 0.5, 0, f + 0.5, 0, 1, (f + c) % 2 ? '#a8713f' : '#bf8650']);
    for (let f = 0; f <= FILAS; f++) for (let c = 0; c < COLS; c++) pasto.push([c + 0.5, 0, f, (f + c) % 2 ? Math.PI : 0]);
    repetir('parcela', tierra, false); repetir('pasto', pasto, false);
    for (let n = 0; n < 3; n++) repetir('casa-' + n, [0, 1, 2].map(k => { const i = k * 3 + n; return [-6 + i * 2.6, 0, -3.3, 0, 1, ['#ef9d7a', '#f5cb7c', '#a9c4dd', '#eab0ae', '#b9d79a'][i % 5]]; }));
    repetir('farol', lucesFarol.map(l => [l.position.x, 0, -0.95]));
    repetir('arbol', [[-4.7, 0, -1.9, 0.4, 1], [-2.2, 0, 0.2, 1.2, 0.85], [-2.5, 0, 4.9, 2.4, 0.8], [11.4, 0, 0.4, 2, 1], [11.9, 0, 3.4, 0.7, 0.85], [-7, 0, 2, 3, 1.1], [14.5, 0, 1.6, 1.5, 1.1]]);
    repetir('barril', [[-1.62, 0, 1, 0, 0.9], [-1.62, 0, 4.05, 1, 0.9]]); repetir('saco', [[-1.6, 0, 2.05, 1.2, 1], [-1.7, 0, 3, 1.5, 0.9], [-1.6, 0, 3.32, 1.3, 0.75]]);
    repetir('cerca', Array.from({ length: COLS + 2 }, (_, c) => [c - 0.5, 0, -0.1, -Math.PI / 2, 1]));
    const rayas = new THREE.InstancedMesh(G.caja, M('#d9d4c4'), 13);
    for (let k = 0; k < 13; k++) { obj.position.set(-9 + k * 2.2, 0.043, -1.6); obj.rotation.set(0, 0, 0); obj.scale.set(1, 0.01, 0.07); obj.updateMatrix(); rayas.setMatrixAt(k, obj.matrix); } fijo.add(rayas);
    puestos.forEach((p, f) => {
      p.clear();
      const toldo = modelo('toldo', { tinte: tinte(TOLDO[f]) }), frutas = modelo('frutas-' + f % 3), cartelCerrado = modelo('cerrado'), escoba = modelo('escoba');
      const [franja, blanca] = ['tinte', 'fijo'].map(n => toldo.children.find(m => (m.material === MAT.fijo) === (n === 'fijo')));
      toldo.position.y = 1.16; toldo.rotation.z = -0.1; escoba.rotation.z = -0.3; escoba.position.set(0.55, 0, 0.3);
      p.add(modelo('puesto'), toldo, frutas, cartelCerrado, escoba); p.traverse(o => { if (o.isMesh) o.receiveShadow = o.parent !== toldo; });
      p.userData = { frutas, cartelCerrado, escoba, pinta: abierto => { franja.material = tinte(abierto ? TOLDO[f] : '#9c948a'); blanca.material = abierto ? MAT.fijo : tinte('#d8d2c8'); } };
    });
  }
  /* El juego arranca mostrando solo el cielo hasta que llegan los modelos (o 3 s, y entonces usa las figuras simples) */
  let listo = false;
  const sinModelos = location.hostname === 'localhost' && new URLSearchParams(location.search).has('codigo');   /* prueba del respaldo */
  if (sinModelos) listo = true;
  else {
    setTimeout(() => { listo = true; }, 3000);
    Promise.all([cargar('personajes').then(ok => { if (ok) { vivos.forEach(m => scene.remove(m)); vivos.clear(); if (fantasma) scene.remove(fantasma); fantasma = fantasmaTipo = null; } }),
      cargar('escenario').then(ok => { if (ok) ponerEscenario(); })]).catch(e => console.warn('Modelos:', e.message)).then(() => { listo = true; });
  }

  /* Marcador de entrada «!» (textura propia) */
  const texAviso = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#e4513f'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 46px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 35);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const avisos = Array.from({ length: FILAS }, (_, f) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texAviso, depthTest: false })); s.scale.set(0.42, 0.42, 1); s.position.set(COLS - 0.2, 0.75, f + 0.5); s.visible = false; scene.add(s); return s; });

  /* Resaltado de casilla para la vista previa */
  const resalte = malla(new THREE.PlaneGeometry(0.96, 0.96), new THREE.MeshBasicMaterial({ color: '#8be05a', transparent: true, opacity: 0.4, depthWrite: false }), [0, 0.1, 0], [1], false);
  resalte.rotation.x = -Math.PI / 2; resalte.visible = false; scene.add(resalte);
  let fantasma = null, fantasmaTipo = null;
  const texDoble = (() => { const c = document.createElement('canvas'); c.width = 96; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ff8a1f'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.roundRect ? g.roundRect(5, 5, 86, 54, 24) : g.rect(5, 5, 86, 54); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '900 38px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('x2', 48, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const planoOro = op => { const m = malla(new THREE.PlaneGeometry(0.96, 0.96), new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: op, depthWrite: false }), [0, 0, 0], [1], false); m.rotation.x = -Math.PI / 2; return m; };
  const dobles = Array.from({ length: 30 }, () => { const g = new THREE.Group(), piso = planoOro(0.35), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texDoble, depthTest: false })); s.scale.set(0.36, 0.24, 1); s.renderOrder = 3; g.add(piso, s); g.visible = false; scene.add(g); return { g, piso, s }; });
  /* Barra de tiempo sobre cada Zanahoria: se vacía y se pone roja al final */
  const barras = Array.from({ length: 8 }, () => { const g = new THREE.Group(), hace = (c, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, depthTest: false })); s.renderOrder = o; return s; }, fondo = hace('#2b1d12', 3), nivel = hace('#7be04a', 4); fondo.scale.set(0.66, 0.14, 1); g.add(fondo, nivel); g.visible = false; scene.add(g); return { g, nivel }; });
  const alcance = planoOro(0.28); alcance.scale.set(3.1, 3.1, 1); alcance.visible = false; scene.add(alcance);

  /* ══════════ Objetos que cambian (verduras, monstruos, tiros, escobas) ══════════ */
  const vivos = new Map();   /* objeto del juego → malla */
  function obtener(obj, crear) { let m = vivos.get(obj); if (!m) { m = crear(); scene.add(m); vivos.set(obj, m); } m.userData.visto = true; return m; }
  const geoTiro = new THREE.SphereGeometry(0.075, 12, 8);

  /* Chispas: pequeñas esferas con gravedad */
  const chispas = [];
  function chispear(x, f, color, n, fuerza = 1, y = 0.4) {
    for (let k = 0; k < n; k++) {
      const m = malla(G.esferaBaja, M(color), [x, y, f + 0.5], [0.035 + Math.random() * 0.03], false);
      const a = Math.random() * Math.PI * 2;
      m.userData = { vx: Math.cos(a) * (0.6 + Math.random()) * fuerza, vz: Math.sin(a) * (0.6 + Math.random()) * fuerza * 0.6, vy: (1.2 + Math.random() * 1.5) * fuerza, t: 0, vida: 0.5 + Math.random() * 0.3 };
      scene.add(m); chispas.push(m);
    }
    while (chispas.length > 220) scene.remove(chispas.shift());
  }

  /* Textos flotantes (HTML sobre el lienzo, siguen la posición 3D) */
  const capaTextos = document.createElement('div'); capaTextos.className = 'mm-textos'; document.body.append(capaTextos);
  const textos = [];
  function texto(x, f, txt, clase = '') { const d = document.createElement('div'); d.className = 'mm-flota ' + clase; d.textContent = txt; capaTextos.append(d); textos.push({ d, x, f, t: 0 }); }

  /* ══════════ Cámara ══════════ */
  let modoPortada = false, sacudir = 0;
  const objetivo = new THREE.Vector3();
  /* En celular la vista se calcula para que el huerto llene lo que dejan libre el marcador y las cartas.
     En vertical se mira desde los puestos: los monstruos bajan desde arriba y las casillas quedan grandes */
  const cam2 = new THREE.PerspectiveCamera(40, 1, 0.1, 200), pv2 = new THREE.Vector3(); let hechoPara = '', vista = null;
  function encuadre() {
    const w = innerWidth, h = innerHeight, alto = w <= 600 && h > w, bajo = !alto && h <= 480; if (!alto && !bajo) return null;
    if (hechoPara === w + 'x' + h) return vista; hechoPara = w + 'x' + h;
    const e = alto ? 0.98 : 0.86, dir = alto ? [-Math.cos(e), Math.sin(e), 0] : [0, Math.sin(e), Math.cos(e)];
    const R = alto ? { x0: 6, x1: w - 6, y0: 66, y1: h - 186 } : { x0: 8, x1: w - 8, y0: 54, y1: h - 74 };
    const P = alto ? [[-1.6, 0, 0], [-1.6, 0, 5], [9.2, 0, -0.1], [9.2, 0, 5.1], [9.2, 0.7, 2.5]] : [[-1.5, 0, 5], [-1.5, 1.1, 0], [9.4, 0, 5], [9.4, 0.8, 0.5]];
    let D = 14, mx = 4, mz = 2.5; cam2.aspect = w / h; cam2.updateProjectionMatrix();
    for (let k = 0; k < 40; k++) {
      cam2.position.set(mx + dir[0] * D, dir[1] * D, mz + dir[2] * D); cam2.lookAt(mx, 0, mz); cam2.updateMatrixWorld();
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(p => { pv2.set(...p).project(cam2); const x = (pv2.x + 1) / 2 * w, y = (1 - pv2.y) / 2 * h; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); });
      const u = 2 * D * Math.tan(20 * Math.PI / 180) / h, dx = ((a + b) / 2 - (R.x0 + R.x1) / 2) * u, dy = ((c + d) / 2 - (R.y0 + R.y1) / 2) * u / Math.sin(e);
      if (alto) { mz += dx * 0.7; mx -= dy * 0.7; } else { mx += dx * 0.7; mz += dy * 0.7; }
      D *= 1 + (Math.max((b - a) / (R.x1 - R.x0), (d - c) / (R.y1 - R.y0)) - 1) * 0.7;
    }
    return vista = { ojo: [mx + dir[0] * D, dir[1] * D, mz + dir[2] * D], mira: [mx, 0, mz], D };
  }
  /* Cuánto giran los personajes para dar la cara: 0 en la vista de siempre, un cuarto de vuelta en vertical */
  const giroCara = () => { const az = Math.atan2(objetivo.x - camera.position.x, camera.position.z - objetivo.z); return modoPortada ? 0 : -Math.max(0, Math.min(1, (az - 0.7) / 0.8)) * Math.PI / 2; };
  function ubicarCamara(t, toma) {
    const asp = camera.aspect; camera.near = 0.1;
    if (!modoPortada && camera.view && camera.view.enabled) camera.clearViewOffset();
    if (toma) {   /* escena de cine: { ojo, mira, fov } */
      camera.fov = asp < 1 ? Math.min(80, toma.fov * 1.6) : toma.fov; camera.position.set(...toma.ojo); objetivo.set(...toma.mira); camera.near = Math.max(2, toma.cerca || 0);   /* sin aves ni hojas pegadas al lente */
      scene.fog.near = Math.max(22, camera.position.distanceTo(objetivo) + 8); scene.fog.far = scene.fog.near + 26;
    } else if (modoPortada) {
      const ancha = asp > 1.15, giro = Math.sin(t / 6000) * 0.6;
      /* Cámara baja y cerca, mirando un poco hacia arriba: los personajes quedan grandes en la franja de abajo */
      /* Que entren ~7 casillas a lo ancho, sea cual sea la forma de la pantalla */
      const hfov = (ancha ? 58 : 50) * Math.PI / 180, vfov = 2 * Math.atan(Math.tan(hfov / 2) / asp) * 180 / Math.PI;
      camera.fov = Math.max(ancha ? 33 : 40, Math.min(85, vfov));
      camera.position.set((ancha ? 4.75 : 4.5) + giro * 0.6, 1.15, 10);
      objetivo.set(ancha ? 4.75 : 4.5, 1.1 + Math.tan(camera.fov * Math.PI / 360) * 5.5 * (ancha ? 0.42 : 0.6), 4);
      if (ancha) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.19, 0, innerWidth, innerHeight); else if (camera.view && camera.view.enabled) camera.clearViewOffset();   /* el menú va a la izquierda y no tapa la batalla */
    } else {
      /* En pantallas angostas la cámara se aleja para que entren las 9 columnas */
      /* Distancia calculada para que entren los puestos y las 9 columnas (de x = -1.4 a 9.8) */
      camera.fov = 40; const enc = encuadre();
      if (enc) { objetivo.set(...enc.mira); camera.position.set(...enc.ojo); scene.fog.near = Math.max(22, enc.D + 10); scene.fog.far = scene.fog.near + 26; } else {
      const D = Math.max(11.5, 6.1 / (Math.tan(20 * Math.PI / 180) * asp));
      const zc = asp < 1 ? 1.4 : 2.2;   /* en pantallas altas se mira más al fondo: el huerto baja y queda centrado */
      objetivo.set(4.2, 0, zc);
      scene.fog.near = Math.max(22, D + 8); scene.fog.far = scene.fog.near + 26;   /* en celular la cámara está lejos: la bruma no debe cubrir el huerto */
      camera.position.set(4.2, 0.74 * D, zc + 0.67 * D); }
    }
    if (sacudir > 0) camera.position.x += (Math.random() - 0.5) * sacudir * 0.5, camera.position.y += (Math.random() - 0.5) * sacudir * 0.5;
    camera.updateProjectionMatrix(); camera.lookAt(objetivo);
  }
  function redimensionar() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', redimensionar); redimensionar();

  /* Casilla bajo el puntero (rayo contra el suelo) */
  const rayo = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.08), punto = new THREE.Vector3(), ndc = new THREE.Vector2();
  function celdaEn(cx, cy) {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    rayo.setFromCamera(ndc, camera);
    if (!rayo.ray.intersectPlane(plano, punto)) return null;
    const c = Math.floor(punto.x), f = Math.floor(punto.z);
    return (c >= 0 && c < COLS && f >= 0 && f < FILAS) ? { f, c } : null;
  }
  /* Posición en pantalla de un punto del huerto (para pruebas y textos) */
  const v = new THREE.Vector3();
  function aPantalla(x, f, y = 0.4) { v.set(x, y, f + 0.5).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }

  /* ══════════ Dibujar un cuadro ══════════ */
  const ambiente = crearAmbiente({ scene, renderer, hemi, sol, faroles: lucesFarol, ventana: luzVentana });   /* tarde, faroles, hojas y aves: solo se ve */
  const movi = crearMovimiento(scene, renderer, camera);   /* efectos de movimiento: solo dibujan */
  let tAnterior = performance.now();
  /* Portada: cielo, globos de precios y fuegos artificiales. Se quita al empezar a jugar */
  let fiesta = null, fuegoT = 1.2, fuegoN = 0; const FUEGOS = [[0.2, 8.4], [9.4, 7.6], [5.2, 9.6], [12.4, 9], [2.6, 9.9], [7.6, 8.8]], quietos = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function adornar(si, t, dt) {
    if (!si) { if (fiesta) { fiesta.cielo.quitar(); fiesta.globos.quitar(); fiesta = null; if (movi.efk) movi.efk.limpiar(); } return; }
    if (!fiesta) fiesta = { cielo: crearCielo(scene), globos: crearGlobos(scene, [{ x: -1.2, y: 6.6, z: -7, tam: 1.05, colores: ['#f2574a', '#fff3df'], letra: '%' }, { x: 9.8, y: 6.4, z: -6, tam: 1.25, colores: ['#7b4fd0', '#ffd23f'], letra: '$' }, { x: 5.6, y: 8.2, z: -10, tam: 0.95, colores: ['#2fa86a', '#fff3df'], letra: '%' }, { x: 14, y: 8.8, z: -11, tam: 1, colores: ['#2f8fd8', '#ffd9a0'], letra: '$' }]) };
    const s = quietos ? 0 : t / 1000; fiesta.cielo.mover(s, camera.aspect); fiesta.globos.mover(s, camera);
    if (!quietos && movi.efk && !document.hidden && (fuegoT -= dt) < 0) { fuegoT = 1.1 + Math.random() * 0.9; const [x, y] = FUEGOS[fuegoN % FUEGOS.length]; movi.efk.lanza(['fuego_oro', 'fuego_rosa', 'fuego_verde'][fuegoN++ % 3], x + Math.random() - 0.5, y + Math.random() - 0.5, -9, { esc: 1.25 }); }
  }
  function render(e, t) {
    const dt = Math.min(0.05, (t - tAnterior) / 1000); tAnterior = t;
    modoPortada = !!e.portada; scene.background = modoPortada ? null : cieloJuego; adornar(modoPortada, t, dt);
    sacudir = e.sacudir || 0;
    if (!listo) { ubicarCamara(t); fijo.visible = false; renderer.render(scene, camera); return; }
    fijo.visible = true;
    lucesFarol.forEach((l, k) => { l.material.emissiveIntensity = 1 + 0.3 * Math.sin(t / 400 + k); });

    /* Puestos y escobas */
    puestos.forEach((p, f) => {
      const abierto = e.puestos[f], u = p.userData;
      u.frutas.visible = abierto; u.cartelCerrado.visible = !abierto;
      if (u.estaba !== abierto) { u.pinta(abierto); u.estaba = abierto; }
      u.escoba.visible = !!(e.escobas && e.escobas[f] === true);
    });
    vivos.forEach(m => { m.userData.visto = false; }); const cara = giroCara();
    if (modoPortada || !encuadre()) { puestos.forEach(p => { p.position.x = -0.75; }); } else puestos.forEach(p => { p.position.x = cara ? -1.1 : -0.75; });   /* en vertical los toldos no tapan la primera columna */

    /* Verduras */
    (e.inst || []).forEach(i => {
      const m = obtener(i, () => crearVerdura(i.tipo)), u = m.userData;
      m.position.set(i.c + 0.5, 0.08, i.f + 0.5); u.giro0 ??= m.rotation.y; m.rotation.y = u.giro0 + cara;
      const cada = e.cada && e.cada[i.tipo], blanco = cada && i.tipo !== 'taller' && i.tipo !== 'lechuga' && (e.alzas || []).some(a => (a.f === i.f || (i.tipo === 'tomate' && Math.abs(a.f - i.f) === 1)) && a.x > i.c + 0.3 && a.x < COLS + 0.3);
      movi.verdura(m, i, t, dt, blanco ? Math.max(0, Math.min(1, ((i.carga || 0) - cada + 0.28) / 0.28)) : 0);
      if (i.tipo === 'rabano') { const l = Math.min(1, (i.carga || 0) / 9); m.position.y -= 0.26 * (1 - Math.max(0, l * 6 - 5)); if (l >= 1) u.cuerpo.rotation.z += Math.sin(t / 90) * 0.03; }   /* sale de la tierra cuando está listo */
      if (i.tipo === 'cebolla') { const l = Math.min(1, (i.carga || 0) / 1.3); u.cuerpo.scale.multiplyScalar(1 + l * 0.22 + Math.sin(t / 35) * 0.05 * l); }
      if (i.alto) m.position.y += i.alto; if (i.crece != null) m.scale.setScalar(Math.max(0.001, i.crece));   /* solo en las escenas de cine */
      if (i.tipo === 'zanahoria' && !e.toma) movi.impulso(i, e.inst, t);
      if (u.moneda) { const s = (t / 700 + i.c * 0.3) % 1; u.moneda.position.y = 0.62 + s * 0.3; u.moneda.rotation[u.gira || 'z'] = t / (u.gira ? 450 : 200); u.moneda.visible = s < 0.85; }
    });
    /* Monstruos */
    (e.alzas || []).forEach(a => {
      const m = obtener(a, () => crearMonstruo(a.tipo)), u = m.userData;
      m.position.set(a.x, 0.08, a.f + 0.5); u.giro0 ??= m.rotation.y; m.rotation.y = u.giro0 + cara;
      movi.monstruo(m, a, t, dt); if (a.alto) { m.position.y += a.alto; u.cuerpo.rotation.z = Math.sin(t / 260 + a.id) * 0.16; } if (a.giro) u.cuerpo.rotation.z += a.giro;
      const abre = a.mordiendo ? (0.5 + 0.5 * Math.sin(t / 70)) : 0.2;
      u.boca.scale.set(1, 1 + abre * 1.6, 1);
      u.matCuerpo.color.set(a.lentoT > 0 ? '#9fd9ee' : u.c1);
      u.matCuerpo.emissive.set(a.golpeT > 0 ? '#ffffff' : '#000000'); u.matCuerpo.emissiveIntensity = a.golpeT > 0 ? 0.8 : 0;
      if (u.burbuja) u.burbuja.visible = a.vida > (e.vidaBurbuja || 9);
    });
    /* Tiros */
    (e.tiros || []).forEach(b => {
      const m = obtener(b, () => malla(geoTiro, b.ancla ? M('#bfe6f5', { emissive: '#6fc3e6', emissiveIntensity: 0.5 }) : b.tomate ? M('#ff4a32', { emissive: '#a01c10', emissiveIntensity: 0.4 }) : M('#f5cf3a', { emissive: '#b07a12', emissiveIntensity: 0.3 })));
      m.position.set(b.x, 0.48 + Math.sin(b.x * 3) * 0.04, b.f + 0.5); b.x0 ??= b.x; if (b.de != null) m.position.z = 0.5 + b.de + (b.f - b.de) * Math.min(1, (b.x - b.x0) / 0.7); movi.tiro(m, b);
    });
    /* Escobas que barren */
    (e.barridas || []).forEach(b => {
      const m = obtener(b, () => { if (hay('escoba')) { const e = modelo('escoba'); e.scale.setScalar(1.25); return e; } const g = new THREE.Group(); g.add(malla(G.cil, M('#9a6a3a'), [0, 0.5, 0], [0.03, 0.8, 0.03])); g.add(malla(G.cono, M('#e9c46a'), [0, 0.1, 0], [0.18, 0.28, 0.18])); return g; });
      m.position.set(b.x, 0.08, b.f + 0.5); m.rotation.z = -0.6 + Math.sin(t / 60) * 0.4; movi.barre(b, dt);
      if (Math.random() < 0.4) chispear(b.x, b.f, '#e9c46a', 1, 0.6, 0.15);
    });
    /* Lo que ya no está en el juego se quita de la escena */
    vivos.forEach((m, obj) => { if (!m.userData.visto) { if (!movi.despedir(m, obj)) scene.remove(m); vivos.delete(obj); } });

    ambiente.mover(dt, e.avance || 0, movi.fx.potencia, modoPortada, t); movi.cerrar(dt, e.lento);

    /* Avisos de entrada */
    avisos.forEach((s, f) => { s.visible = !!(e.avisos && e.avisos.includes(f)); s.position.y = 0.75 + Math.sin(t / 180) * 0.08; });

    /* Zanahoria: las verduras que ayuda quedan sobre una casilla dorada y con un «x2» encima */
    const ayuda = e.impulsadas || []; dobles.forEach((d, k) => { const i = ayuda[k]; d.g.visible = !!i; if (i) { d.g.position.set(i.c + 0.5, 0.1, i.f + 0.5); d.piso.material.opacity = 0.3 + 0.14 * Math.sin(t / 260); d.s.position.set(cara ? 0.1 : 0.3, 0.92 + Math.sin(t / 260 + k) * 0.03, cara ? 0.3 : 0.1); } });
    const zan = e.toma || !e.duraZan ? [] : (e.inst || []).filter(i => i.tipo === 'zanahoria');
    barras.forEach((b, k) => { const i = zan[k]; b.g.visible = !!i; if (i) { const q = Math.max(0.02, 1 - (i.carga || 0) / e.duraZan); b.g.position.set(i.c + 0.5, 1.02, i.f + 0.5); b.nivel.scale.set(0.6 * q, 0.09, 1); b.nivel.material.color.set(q < 0.25 ? '#ff4b36' : '#7be04a'); } });
    /* Vista previa */
    const pv = e.previa; alcance.visible = !!(pv && pv.tipo === 'zanahoria' && pv.ok); if (alcance.visible) alcance.position.set(pv.c + 0.5, 0.11, pv.f + 0.5);
    resalte.visible = !!pv;
    if (pv) {
      resalte.position.set(pv.c + 0.5, 0.1, pv.f + 0.5);
      resalte.material.color.set(pv.ok ? '#8be05a' : '#e4513f');
      if (pv.tipo && !pv.ocupada) {
        if (fantasmaTipo !== pv.tipo) {
          if (fantasma) scene.remove(fantasma);
          fantasma = crearVerdura(pv.tipo); fantasmaTipo = pv.tipo;
          fantasma.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.5; o.castShadow = false; } });
          scene.add(fantasma);
        }
        fantasma.visible = true; fantasma.position.set(pv.c + 0.5, 0.08, pv.f + 0.5); fantasma.userData.giro0 ??= fantasma.rotation.y; fantasma.rotation.y = fantasma.userData.giro0 + cara;
      } else if (fantasma) fantasma.visible = false;
    } else if (fantasma) fantasma.visible = false;

    /* Chispas y textos */
    for (let k = chispas.length - 1; k >= 0; k--) {
      const c = chispas[k], u = c.userData; u.t += dt;
      c.position.x += u.vx * dt; c.position.y += u.vy * dt; c.position.z += u.vz * dt; u.vy -= 6 * dt;
      if (c.position.y < 0.1) { c.position.y = 0.1; u.vy *= -0.3; }
      if (u.t > u.vida) { scene.remove(c); chispas.splice(k, 1); }
    }
    ubicarCamara(t, e.toma);
    for (let k = textos.length - 1; k >= 0; k--) {
      const o = textos[k]; o.t += dt;
      const p = aPantalla(o.x, o.f, 0.9 + o.t * 0.5);
      o.d.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) translate(-50%,-50%)'; o.d.style.opacity = String(1 - o.t / 1.1);
      if (o.t > 1.1) { o.d.remove(); textos.splice(k, 1); }
    }
    renderer.render(scene, camera); movi.encima(dt);
  }

  /* Golpe único del Rábano (chispas) y de la Cebolla (frío en 3 calles); curación de la Lechuga */
  function estallar(x, f, tipo) { const z = f + 0.5, fx = movi.fx, c = tipo === 'cebolla'; if (movi.ef(c ? 'cebolla' : 'rabano', x, 0.4, z, c ? 0.44 : 0.5)) return; fx.fogonazo(x, 0.5, z, c ? '#e6b8ff' : '#ffd0de', c ? 2.4 : 1.4); fx.estallido(x, 0.45, z, c ? '#c98cff' : '#ff5a8a', c ? 34 : 22, c ? 1.3 : 1, { color2: c ? '#bfeaff' : '#fff0a8', tam: 0.26 }); fx.onda(x, 0.14, z, c ? '#bfeaff' : '#ff8ab0', { radio: c ? 3.4 : 1.6, vida: 0.6 }); chispear(x, f, c ? '#d9b3ff' : '#8a5a32', 14, 1.4); }
  function curar(x, f, x2, f2) { const fx = movi.fx; for (let k = 0; k < 7; k++) { const p = k / 6; fx.luz(x + (x2 - x) * p, 0.6 + Math.sin(p * Math.PI) * 0.35, f + 0.5 + (f2 - f) * p, k % 2 ? '#9dff8a' : '#ff9ab0', { vy: 0.5, tam: 0.2, vida: 0.5 + p * 0.25 }); } if (!movi.ef('cura', x2, 0.3, f2 + 0.6, 0.5)) fx.onda(x2, 0.14, f2 + 0.5, '#9dff8a', { radio: 0.9, vida: 0.5 }); }
  /* Dónde pone la cámara el juego, para que las escenas empiecen y terminen ahí */
  const vistaJuego = () => { const v = encuadre(); if (v) return { ojo: v.ojo, mira: v.mira, fov: camera.aspect < 1 ? 25 : 40 }; const D = Math.max(11.5, 6.1 / (Math.tan(20 * Math.PI / 180) * camera.aspect)), zc = camera.aspect < 1 ? 1.4 : 2.2; return { ojo: [4.2, 0.74 * D, zc + 0.67 * D], mira: [4.2, 0, zc], fov: camera.aspect < 1 ? 25 : 40 }; };
  const cine = crearCine({ scene, movi, cargar, hay, modelo, vistaJuego, chispear });
  /* quieto(): cuándo se puede arrancar sin que se note */
  async function conEfk(quieto) { while (!listo) await new Promise(r => setTimeout(r, 300)); movi.ponEfk(await crearEfk({ renderer, camera, quieto: () => modoPortada || quieto(), activo: () => movi.fx.potencia > 0.5, nombres: ['tiro_sol', 'golpe_sol', 'planta', 'vence', 'cosecha', 'tiro_frio', 'golpe_frio', 'tiro_tomate', 'rabano', 'cebolla', 'cura', 'barre', 'fuego_oro', 'fuego_verde', 'fuego_rosa'] })); return !!movi.efk; }
  return { cine, conEfk, estallar, curar, render, movi, ambiente, get info() { return renderer.info.render; }, celdaEn, aPantalla, chispear, texto, redimensionar, get camara() { return camera; } };
}
