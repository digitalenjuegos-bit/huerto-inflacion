/* Escenas cortas dentro del juego, con los personajes de la partida: la llegada del Globo de la Inflación y el final.
   Globo, canasta y paracaídas: modelos/cine.py (Blender). Impactos, reventón y fuegos: los efectos de Effekseer que ya usa el juego; si no cargaron, los destellos de efectos.js.
   Solo dibuja: arma un estado de mentira para escena3d.render y nunca toca la partida, los puntos ni la nota. */
import * as THREE from 'three';
export const ENTRADA = 8, FINAL = 10.2;
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suave = x => { x = lim(x); return x * x * (3 - 2 * x); }, mez = (a, b, k) => a + (b - a) * k, sale = x => 1 - (1 - lim(x)) ** 3;
const mez3 = (a, b, k) => a.map((v, i) => mez(v, b[i], k)), entre = (A, B, k) => ({ ojo: mez3(A.ojo, B.ojo, k), mira: mez3(A.mira, B.mira, k), fov: mez(A.fov, B.fov, k) }), toma = (ojo, mira, fov = 40) => ({ ojo, mira, fov });
export function crearCine({ scene, movi, cargar, hay, modelo, vistaJuego, chispear }) {
  cargar('cine'); let e = null; const fx = movi.fx, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lanza = (n, x, y, z, esc = 1) => movi.ef(n, x, y, z, esc);
  const una = (k, f) => { if (!e.ya.has(k)) { e.ya.add(k); f(); } };   /* cada cosa pasa una sola vez */
  const verd = (tipo, c, f) => ({ tipo, c, f, vida: 9, carga: 0, golpeT: 0 }), mons = (id, tipo, x, f) => ({ id, tipo, x, f, vida: 99, lentoT: 0, golpeT: 0, llego: true });
  function globo() {
    const g = new THREE.Group(), tela = new THREE.Group(), cara = modelo('cn_cara'), susto = modelo('cn_susto'), canasta = modelo('cn_canasta'); g.rotation.order = 'YXZ';
    tela.add(modelo('cn_globo'), cara, susto); susto.visible = false; g.add(tela, canasta); scene.add(g); e.cosas.push(g);
    return { g, pon(x, y, z, esc, giro = 0, lado = 0, blando = 0) { g.position.set(x, y, z); g.rotation.set(0, giro, lado); g.scale.setScalar(esc); tela.scale.set(1 - blando * 0.25, 1 + blando * 0.2, 1 - blando * 0.25); canasta.position.y = -1.42 * tela.scale.y; }, asusta() { cara.visible = false; susto.visible = true; } };
  }
  /* Monedas de Blender que llueven sobre el mercado y rebotan */
  function monedas(n) {
    const p = hay('moneda') && modelo('moneda').children[0]; if (!p) return () => {};
    const m = new THREE.InstancedMesh(p.geometry, p.material, n), O = new THREE.Object3D(), L = Array.from({ length: n }, () => ({ x: -2 + fx.azar() * 9, y: 4.5 + fx.azar() * 9, z: -0.4 + fx.azar() * 6, v: -1, g: fx.azar() * 6, w: 4 + fx.azar() * 5 })); m.frustumCulled = false; m.castShadow = true; scene.add(m); e.cosas.push(m);
    return dt => { L.forEach((q, i) => { q.v -= 6.5 * dt; q.y += q.v * dt; if (q.y < 0.24) { q.y = 0.24; q.v = q.v < -1 ? -q.v * 0.42 : 0; if (!q.v) q.w *= 0.8; } q.g += q.w * dt; O.position.set(q.x, q.y, q.z); O.rotation.set(0, q.g, 0); O.scale.setScalar(1.45); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; };
  }
  const base = (que, dura, o, eventos) => { e = { que, dura, t: 0, ya: new Set(), cosas: [], inst: [], alzas: [], tiros: [], barridas: [], cada: {}, tiembla: 0, ...o, oye: eventos.oye, dice: eventos.dice }; e.G = globo(); };

  /* ── Entrada: mercado en calma, llega el globo, suelta monstruos y brotan las verduras ── */
  const CAEN = [['alza', 7.2, 1, 3.5], ['veloz', 8.3, 3, 3.75], ['blindada', 7.9, 2, 4.0], ['alza', 6.9, 4, 4.2], ['veloz', 8.9, 0, 4.4]], BROTAN = [['torre', 3, 3], ['taller', 2, 4], ['muro', 4, 4], ['ancla', 2, 2], ['tomate', 3, 1], ['zanahoria', 1, 3], ['lechuga', 4, 2]];
  function pasoEntrada() {
    const t = e.t, G = e.G;
    una('calma', () => { e.oye('calma'); e.dice('El mercado amanece en calma…'); });
    if (t > 1.9) una('llega', () => { e.oye('llega'); e.dice('¡Llega el Globo de la Inflación!'); });
    if (t > 5.1) una('brota', () => e.dice('¡Tus verduras defienden el mercado!'));
    /* el globo entra por la derecha, flota y se aparta */
    const en = sale((t - 1.6) / 1.9), atras = suave((t - 4.5) / 0.9), va = suave((t - 6.2) / 1.8), b = Math.sin(t * 2.1);
    G.pon(mez(17, 8.2, en) + va * 9 + atras * 0.6, mez(6.6, 4.1, en) + b * 0.13 + va * 3.4, mez(-2.5, 0.6, en) - va * 3 - atras * 6.4, 1.02 + b * 0.015, -0.28, mez(0.26, 0, en) + Math.sin(t * 1.5) * 0.05, Math.sin(t * 4.2) * 0.12);
    G.g.visible = t > 1.5;
    CAEN.forEach(([tipo, x, f, s], i) => {
      if (t < s) return; const m = e.M[i] || (e.M[i] = (e.oye('suelta'), { a: mons(900 + i, tipo, x, f), p: (() => { const p = modelo('cn_para'); scene.add(p); e.cosas.push(p); return p; })() }));
      const k = lim((t - s) / 1.15), a = m.a; a.alto = mez(1.9, 0, k * (0.55 + 0.45 * k)); a.x = mez(8.2, x, sale(k)) - Math.max(0, t - s - 1.15) * 0.16; if (!e.alzas.includes(a)) e.alzas.push(a);
      const cierra = suave((t - s - 1.15) / 0.3); m.p.visible = cierra < 1; m.p.position.set(a.x + cierra * 0.35, 0.08 + a.alto + (tipo === 'blindada' ? 0.72 : 0.58) - cierra * 0.35, f + 0.5); m.p.scale.set(1.05, 1.05 * (1 - cierra * 0.85), 1.05); m.p.rotation.z = Math.sin(t * 3.8 + i) * 0.13 + cierra * 1.1;
      if (k >= 1) una('piso' + i, () => { e.oye('cae'); e.tiembla = tipo === 'blindada' ? 0.35 : 0.14; chispear(a.x, f, '#a8713f', 8, 0.8, 0.12); });
    });
    BROTAN.forEach(([tipo, c, f], i) => { const s = 4.95 + i * 0.13; if (t < s) return; una('v' + i, () => { e.inst.push({ ...verd(tipo, c, f), nace: performance.now() }); if (i % 2 === 0) e.oye('brota'); }); });
    if (t > 6.9) { una('listo', () => e.dice('¡Prepárate para defenderlo!')); const k = suave((t - 6.9) / 0.8); e.inst.forEach(i => { i.crece = 1 - k; }); e.alzas.forEach((a, i) => { a.x += e.dt * k * (5 + i * 0.5); }); }   /* el huerto queda libre para plantar */
    const J = vistaJuego();
    if (t < 1.9) { const k = suave(t / 2.1); e.toma = toma([mez(1.7, 2.5, k), mez(1.3, 1.7, k), mez(7.8, 7.5, k)], [mez(-1.1, -0.2, k), 0.85, mez(2.7, 2.2, k)], 38); }
    else if (t < 4.85) { const k = suave((t - 1.9) / 2.6); e.toma = toma([mez(4.4, 5.2, k), mez(1.3, 1.6, k), mez(9.4, 10.2, k)], [mez(8.6, 7.7, k), mez(3.6, 2.5, k), 0.8], mez(42, 47, k)); }
    else { const A = toma([1.1, 1.75, 8.4], [4.4, 1.15, 2.1], 46), B = toma([2.1, 2.3, 9.4], [4.6, 1.1, 2.2], 46), k = lim((t - 4.85) / 1.75); e.toma = t < 6.6 ? entre(A, B, k) : entre(B, J, suave((t - 6.6) / (ENTRADA - 6.6))); }
  }

  /* ── Final: último ataque. Con puestos a salvo el globo se desinfla; sin ninguno, se escapa ── */
  const TIROS = Array.from({ length: 13 }, (_, i) => 0.5 + i * 0.16), T1 = 2.75, T2 = 3.6, T3 = 5.9;
  const vuelo = u => { const w = u * 15, r = mez(3.1, 0.9, u); return [mez(8, 5, u) + Math.sin(w) * r, mez(3.7, 6.4, u) + Math.sin(w * 1.7) * 0.75 * (1 - u * 0.5), mez(0.8, 0, u) + Math.cos(w) * 0.8]; };
  function pasoFinal() {
    const t = e.t, G = e.G, gana = e.gana, u = lim((t - T2) / (T3 - T2)), J = vistaJuego();
    una('ataque', () => e.dice('¡Último ataque de las verduras!'));
    TIROS.forEach((s, i) => {
      if (t < s || t > s + 0.62) { if (t > s) una('da' + i, () => { e.bolas[i].visible = false; const [x, y, z] = e.blanco(i); e.oye('golpe'); e.tiembla = 0.1; e.pega = 1; if (!lanza('golpe_sol', x, y, z, 0.9)) { fx.fogonazo(x, y, z, '#ffe27a', 1.6); fx.estallido(x, y, z, '#ffd23f', 9, 0.9, { color2: '#ffffff', tam: 0.2 }); } }); return; }
      const v = e.tira[i % e.tira.length], b = e.bolas[i]; una('t' + i, () => { e.oye('disparo'); v.carga = 0; v.salta = 1; });
      const k = (t - s) / 0.62, [x, y, z] = e.blanco(i), px = mez(v.c + 0.85, x, k), py = mez(0.55, y, k) + Math.sin(k * Math.PI) * 0.9, pz = mez(v.f + 0.5, z, k); b.visible = true; b.position.set(px, py, pz);
      movi.guia({ id: b, n: 'tiro_sol', x: px, y: py, z: pz, giro: Math.PI / 2, esc: 0.95 });
    });
    e.pega = Math.max(0, (e.pega || 0) - e.dt * 6);
    e.inst.forEach((i, k) => { i.salta = Math.max(0, (i.salta || 0) - e.dt * 4); const baile = t > T3 + 0.25 && gana ? Math.abs(Math.sin((t - T3) * 5.2 + k * 0.9)) * 0.34 : 0; i.alto = Math.sin(i.salta * Math.PI) * 0.16 + baile; });
    const b = Math.sin(t * 2.3), hin = suave((t - T1) / 0.75);
    if (t < T2) {
      G.pon(8 + e.pega * 0.14, 3.7 + b * 0.12, 0.8, 1.05 * (1 + (gana ? hin * 0.24 : 0)) + (t > T1 && gana ? Math.sin(t * 60) * 0.018 : 0), -0.28, e.pega * -0.1 + Math.sin(t * 1.6) * 0.04, Math.sin(t * 5) * 0.12 + e.pega * 0.3);
      if (t > T1) una('hincha', () => { if (gana) { G.asusta(); e.oye('hincha'); } });
    } else if (gana) {
      una('fuga', () => { e.oye('fuga'); e.dice('¡La inflación se desinfla!'); e.tiembla = 0.3; });
      const [x, y, z] = vuelo(u), [x2, y2] = vuelo(Math.min(1, u + 0.01)), esc = mez(1.3, 0.3, suave(u)); G.pon(x, y, z, esc, -0.2, Math.atan2(y2 - y, x2 - x) * 0.55 + Math.sin(t * 17) * 0.24, Math.sin(t * 24) * 0.5); G.g.visible = u < 1;
      if (u < 1) { const g = G.g.rotation.z, bx = x + Math.sin(g) * 1.45 * esc, by = y - Math.cos(g) * 1.45 * esc;   /* el aire sale por la boca del globo */
        movi.guia({ id: G, n: 'tiro_frio', x: bx, y: by, z, giro: 0, esc: 1.6 }); for (let k = 0; k < 3; k++) fx.luz(bx, by, z, k ? '#ffffff' : '#d9c4ff', { vx: Math.sin(g) * 4 + (fx.azar() - 0.5) * 2, vy: -Math.cos(g) * 4 + (fx.azar() - 0.5) * 2, tam: 0.35 + fx.azar() * 0.4, vida: 0.5 }); }
      if (u >= 1) una('pum', () => { e.oye('revienta'); e.tiembla = 0.6; const [a, h, c] = vuelo(1); lanza('fuego_oro', a, h, c, 1.1); if (!lanza('vence', a, h, c, 2.6)) { fx.fogonazo(a, h, c, '#ffe27a', 7); fx.estallido(a, h, c, '#ffd23f', 40, 2.4, { color2: '#c9a6ff', tam: 0.4 }); } });
    } else {
      una('huye', () => { e.oye('escapa'); e.dice('El globo se escapa… por hoy'); }); const k = (t - T2) / 2.6; G.pon(8 + k * k * 13, 3.7 + k * 3.6, 0.8 - k * 3, 1.05, -0.28, -0.16 * lim(k * 3), Math.sin(t * 5) * 0.1); G.g.visible = k < 1.4;
    }
    /* los monstruos huyen por donde vinieron */
    e.alzas.forEach((a, k) => { const h = Math.max(0, t - T2 - 0.12 * k); a.x = e.x0[k] + h * h * 2.4 + h * 0.8; a.alto = h > 0 ? Math.abs(Math.sin(h * 9 + k)) * 0.35 : 0; a.giro = h > 0 ? -0.35 : 0; }); e.alzas = e.alzas.filter(a => a.x < 15);
    if (t > T3 + 0.35) una('cierre', () => { e.dice(e.texto); if (gana) { e.oye('fiesta'); e.llueve = monedas(46); } }); if (e.llueve) e.llueve(e.dt);
    if (gana && t > T3 + 0.5) { const n = Math.floor((t - T3 - 0.5) / 0.55); una('f' + n, () => { const [x, y] = [[0.5, 4.6], [5.6, 5], [2.8, 5.6], [7, 4.4], [-1.4, 5.2], [4.4, 4.7], [1.4, 5.3]][n % 7]; if (!lanza(['fuego_oro', 'fuego_rosa', 'fuego_verde'][n % 3], x, y, -6, 0.9)) fx.estallido(x, y, -6, '#ffd23f', 22, 2, { color2: '#ff8ac4', tam: 0.3 }); }); }
    const A = toma([0.6, 1.9, 10.6], [5.2, 2.25, 1.4], 45), A2 = toma([1.6, 1.7, 9.9], [5.9, 2.7, 1.1], 45);
    if (t < 0.55) e.toma = entre(J, A, suave(t / 0.55)); else if (t < T2) e.toma = entre(A, A2, suave((t - 0.55) / (T2 - 0.55)));
    else if (t < T3 + 0.3) { const k = suave((t - T2) / 0.9), x = G.g.position.x, y = G.g.position.y, q = gana ? 0.45 : 0.2; e.mx = mez(e.mx ?? 5.9, 5 + (x - 5) * q, 0.12); e.my = mez(e.my ?? 2.7, 3 + (y - 3) * 0.6, 0.12); e.toma = toma([mez(1.6, 4.2, k), mez(1.7, 1.5, k), mez(9.9, 12.2, k)], [e.mx, e.my, 0.8], mez(45, 47, k)); e.toma.cerca = 5 * k; }
    else { const k = suave((t - T3 - 0.3) / (FINAL - T3 - 0.3)); e.toma = toma([mez(4.4, 3.6, k), mez(1.6, 2.1, k), mez(8.6, 9.3, k)], [mez(1.35, 1.6, k), mez(1.25, 1.7, k), 2.1], 46); }
  }
  const lista = () => hay('cn_globo') && !quieto && !e, limpio = () => { if (movi.efk) movi.efk.limpiar(); };
  function cerrar() { if (!e) return; e.cosas.forEach(o => scene.remove(o)); limpio(); e = null; }
  return {
    get lista() { return lista(); }, get t() { return e ? e.t : 0; }, get dura() { return e ? e.dura : 0; },
    /* eventos: { oye(sonido), dice(texto) } */
    entrada(eventos) { if (!lista()) return false; limpio(); base(pasoEntrada, ENTRADA, { puestos: [true, true, true, true, true], escobas: [true, true, true, true, true], avance: 0, M: [] }, eventos); return true; },
    /* p: { puestos, escobas, inst, avance } de la partida; se copian, no se tocan */
    final(p, eventos) {
      if (!lista()) return false; limpio(); const n = p.puestos.filter(Boolean).length;
      base(pasoFinal, FINAL, { puestos: [...p.puestos], escobas: [...(p.escobas || [])], avance: p.avance, gana: n > 0, texto: n === 5 ? '¡Los 5 puestos del mercado están a salvo!' : n > 1 ? '¡' + n + ' de los 5 puestos siguen abiertos!' : n ? '¡Un puesto sigue abierto!' : 'El huerto volverá a brotar mañana' }, eventos);
      e.inst = (p.inst || []).map(i => ({ tipo: i.tipo, c: i.c, f: i.f, vida: 9, carga: 9, golpeT: 0 }));
      /* si quedaron pocas verduras, llegan refuerzos a las casillas libres */
      [['torre', 2, 3], ['taller', 1, 4], ['ancla', 1, 2], ['muro', 3, 4], ['tomate', 3, 2], ['torre', 2, 1], ['zanahoria', 0, 3]].forEach(([q, c, f]) => { if (e.inst.length < 7 && !e.inst.some(i => i.c === c && i.f === f)) e.inst.push({ ...verd(q, c, f), carga: 9 }); });
      e.tira = e.inst.filter(i => ['torre', 'ancla', 'tomate'].includes(i.tipo) && i.c < 6).slice(0, 6); if (!e.tira.length) e.tira = e.inst.slice(0, 3);
      e.alzas = [mons(950, 'alza', 7, 1), mons(951, 'veloz', 7.9, 3), mons(952, 'blindada', 8.5, 2), mons(953, 'alza', 6.7, 4)]; e.x0 = e.alzas.map(a => a.x);
      const geo = new THREE.SphereGeometry(0.11, 12, 8), mat = new THREE.MeshStandardMaterial({ color: '#f5cf3a', emissive: '#c08a18', emissiveIntensity: 0.5 }); e.bolas = TIROS.map(() => { const b = new THREE.Mesh(geo, mat); b.visible = false; scene.add(b); e.cosas.push(b); return b; });
      e.blanco = i => [7.2 + (i * 37 % 10) / 14, 2.9 + (i * 53 % 10) / 6, 2.05]; return true;
    },
    /* un cuadro: devuelve el estado para dibujar, o null al terminar */
    cuadro(dt) { if (!e) return null; e.dt = dt; e.t += dt; if (e.t >= e.dura) { cerrar(); return null; } e.tiembla = Math.max(0, e.tiembla - dt); e.que(); return Object.assign(e, { sacudir: e.tiembla, vidaBurbuja: 1 }); },
    cerrar
  };
}
