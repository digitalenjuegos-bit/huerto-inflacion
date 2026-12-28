/* Efectos de movimiento del huerto: pisadas, empujones, caídas, impulso al disparar y estelas.
   Solo dibuja: lee dónde está cada personaje, pero nunca cambia su posición, su vida ni sus tiempos. */
import * as THREE from 'three';
import { crearEfectos } from './efectos.js';

const MAX = 60, lim = (v, a, b) => Math.max(a, Math.min(b, v));
/* Azar propio: así los efectos no alteran los sorteos del juego */
let semilla = 20261223; const azar = () => { semilla = semilla * 16807 % 2147483647; return (semilla - 1) / 2147483646; };
export function crearMovimiento(scene, renderer, camera) {
  const fx = crearEfectos({ scene, renderer }), TONO = { alza: '#b07bff', veloz: '#ff9a3d', blindada: '#ff6f91' };
  /* Effekseer: mejora los efectos cuando ya cargó; si no está, ef devuelve false y queda el efecto de siempre */
  let efk = null, guias = []; const ef = (n, x, y, z, esc) => !!efk && efk.lanza(n, x, y, z, { esc });
  const O = new THREE.Object3D(), col = new THREE.Color(), BL = new THREE.Color('#ffffff');
  const tanda = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, BL); scene.add(m); return m; };
  const polvo = tanda(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.55, emissive: '#ffffff', emissiveIntensity: 0.12, depthWrite: false }), MAX), lista = Array.from({ length: MAX }, () => ({ t: 9, vida: 1 })); let sig = 0, denso = 1;
  const estela = tanda(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }), 90); let ne = 0;
  function nube(x, y, z, vx, vy, vz, tam, vida, color) { const i = sig; sig = (sig + 1) % MAX; Object.assign(lista[i], { t: 0, x, y, z, vx, vy, vz, tam, vida }); polvo.setColorAt(i, col.set(color)); polvo.instanceColor.needsUpdate = true; }
  function anillo(x, y, z, n, f, color) { n = Math.max(2, Math.round(n * denso)); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; nube(x + Math.cos(a) * 0.12, y, z + Math.sin(a) * 0.12, Math.cos(a) * 0.9 * f, 0.3 + azar() * 0.3, Math.sin(a) * 0.6 * f, 0.28 + 0.1 * f, 0.42 + azar() * 0.15, color); } }
  const cayendo = [];   /* vencidos: terminan su caída después de salir del juego */

  function verdura(m, i, t, dt, listo) {   /* listo: 0 a 1, cuánto le falta para disparar (toma impulso) */
    const u = m.userData, q = u.mov || (u.mov = { nace: i.nace != null ? 0 : 1, retro: 0, v: 0, carga: i.carga || 0, piso: false }), c = u.cuerpo;
    q.nace = Math.min(1, q.nace + dt / 0.38); const cae = Math.max(0, 1 - q.nace / 0.55); if (!q.piso && cae === 0) { q.piso = true; if (i.nace != null && q.nace < 1) { q.v = 5; anillo(i.c + 0.5, 0.12, i.f + 0.5, 7, 1, '#e3c39a'); if (!ef('planta', i.c + 0.5, 0.14, i.f + 0.5, 0.5)) { fx.onda(i.c + 0.5, 0.14, i.f + 0.5, '#a8f56b', { radio: 1, vida: 0.5 }); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; fx.luz(i.c + 0.5 + Math.cos(a) * 0.4, 0.2, i.f + 0.5 + Math.sin(a) * 0.4, k % 2 ? '#c8ff7a' : '#fff6a8', { vy: 1.3 + fx.azar(), tam: 0.2, vida: 0.7 }); } } } }
    if (i.tipo === 'lechuga' && (i.carga || 0) < q.carga - 0.3) { q.v = -3; } else if ((i.carga || 0) < q.carga - 0.3) { q.v = i.tipo === 'taller' ? -4 : 4.5; q.tira = 1; if (i.tipo === 'taller') { if (!ef('cosecha', i.c + 0.5, 0.95, i.f + 0.6, 0.45)) { fx.estallido(i.c + 0.5, 0.95, i.f + 0.5, '#ffd23f', 12, 0.5, { color2: '#fff6c0', tam: 0.2 }); fx.fogonazo(i.c + 0.5, 0.95, i.f + 0.5, '#ffd84a', 0.9); } } else fx.fogonazo(i.c + 0.85, 0.5, i.f + 0.55, i.tipo === 'ancla' ? '#8fe0ff' : '#ffd23f', 0.5); if (i.tipo !== 'taller') for (let k = 0; k < 3; k++) nube(i.c + 0.82, 0.48, i.f + 0.55, 0.7 + k * 0.35, 0.15 + k * 0.12, 0, 0.12, 0.28, i.tipo === 'ancla' ? '#d9f2ff' : '#fff1b0'); } q.carga = i.carga || 0; q.tira = Math.max(0, (q.tira || 0) - dt / 0.22);
    q.v += (-q.retro * 240 - q.v * 14) * dt; q.retro = lim(q.retro + q.v * dt, -0.25, 0.3);
    const golpe = i.golpeT > 0, resp = Math.sin(t / 300 + i.c + i.f) * 0.03, s = q.retro + listo * 0.13;
    c.scale.set(1 + s * 0.6, (1 - s) * (1 + resp), 1 + s * 0.6); c.rotation.z = Math.sin(t / 620 + i.c * 2 + i.f) * 0.035 + listo * 0.14 + q.tira * 0.1 + (golpe ? Math.sin(t / 28) * 0.09 : 0); c.position.x = -listo * 0.05 - q.tira * 0.06;
    m.position.y += cae * cae * 1.5; if (u.canon) u.canon.scale.y = (u.largo || 0.12) * (1 + q.tira * 0.45 - listo * 0.15);
  }
  /* La Zanahoria manda chispas de engranaje a las verduras que acelera */
  function impulso(z, inst, t) { const q = z.imp || (z.imp = { t: 0 }); if (t < q.t) return; q.t = t + 900; (inst || []).forEach(i => { if (i !== z && i.tipo !== 'zanahoria' && i.tipo !== 'muro' && Math.abs(i.f - z.f) <= 1 && Math.abs(i.c - z.c) <= 1) for (let k = 0; k < 2; k++) fx.luz(i.c + 0.3 + k * 0.4, 0.25, i.f + 0.5, '#ffb03a', { vy: 1.1, tam: 0.16, vida: 0.6 }); }); }
  const PASO = { alza: 0.17, veloz: 0.2, blindada: 0.2 };
  function monstruo(m, a, t, dt) {
    const u = m.userData, q = u.mov || (u.mov = { x: a.x, fase: a.id * 1.7, g: 0, e: 0, v: 0, lado: 0, marcha: 0, nace: 0 }), c = u.cuerpo, dx = lim(q.x - a.x, 0, 0.2); q.x = a.x; q.nace = Math.min(1, q.nace + dt / 0.3);
    q.fase += dx / PASO[a.tipo] * Math.PI; q.marcha += ((dx > 0 ? 1 : 0) - q.marcha) * Math.min(1, dt * 10);
    const s = Math.sin(q.fase), lado = s > 0 ? 1 : -1; if (lado !== q.lado) { if (q.lado && dx > 0) { nube(a.x + 0.05 + lado * 0.06, 0.12, a.f + 0.62, 0.35, 0.3, 0.1, a.tipo === 'blindada' ? 0.42 : 0.3, 0.45, '#e3c39a'); q.v += a.tipo === 'blindada' ? 1.5 : 0.8; } q.lado = lado; }
    if (a.golpeT > 0 && q.g <= 0) { q.v += 3.2; q.e = 1; const y = 0.5, frio = a.lentoT > 0; if (!ef(frio ? 'golpe_frio' : 'golpe_sol', a.x - 0.25, y, a.f + 0.72, 0.5)) { fx.fogonazo(a.x - 0.25, y, a.f + 0.6, frio ? '#9fe8ff' : '#ffe27a', 0.62); fx.estallido(a.x - 0.25, y, a.f + 0.6, frio ? '#8fe0ff' : '#ffd23f', 9, 0.6, { color2: '#ffffff', tam: 0.16, vida: 0.4 }); fx.onda(a.x - 0.2, y, a.f + 0.62, frio ? '#bff0ff' : '#fff0a0', { radio: 0.6, vida: 0.28, suelo: false }); } }
    if (a.lentoT > 0 && fx.azar() < dt * 9) fx.luz(a.x + (fx.azar() - 0.5) * 0.5, 0.2 + fx.azar() * 0.7, a.f + 0.6, '#c8f4ff', { vy: 0.5, tam: 0.13, vida: 0.7 }); q.g = a.golpeT; q.e = Math.max(0, q.e - dt / 0.24);
    q.v += (-(q.r || 0) * 230 - q.v * 13) * dt; q.r = lim((q.r || 0) + q.v * dt, -0.2, 0.28);
    const M = q.marcha, alza = Math.abs(Math.cos(q.fase)), muerde = a.mordiendo ? 0.5 + 0.5 * Math.sin(t / 95) : 0, emp = q.e * q.e;
    c.position.set(emp * 0.2 - muerde * 0.1, alza * 0.075 * M + Math.sin(t / 420 + a.id) * 0.008 * (1 - M), 0); c.rotation.z = s * 0.15 * M + 0.12 * M - emp * 0.5 + muerde * 0.22; c.scale.set(1 + q.r * 0.6, 1 - q.r, 1 + q.r * 0.6);
    u.piernas.forEach((p, k) => { const w = Math.sin(q.fase + k * Math.PI), sube = Math.max(0, Math.cos(q.fase + k * Math.PI)); p.position.x = (k ? 1 : -1) * u.r * 0.45 - w * 0.07 * M; p.position.y = 0.1 + sube * 0.065 * M; p.rotation.z = w * 0.35 * M; });
    m.scale.setScalar(0.4 + 0.6 * q.nace); if (u.burbuja) u.burbuja.scale.setScalar(u.r * 1.5 * (1 + q.r * 0.5 + emp * 0.12));
  }
  function tiro(m, b) { if (efk && fx.potencia > 0.5) { m.scale.set(1.5, 0.9, 0.9); m.rotation.set(0, 0, 0); guias.push({ id: b, n: b.ancla ? 'tiro_frio' : b.tomate ? 'tiro_tomate' : 'tiro_sol', x: b.x, y: m.position.y, z: m.position.z, giro: Math.PI / 2, esc: 0.7 }); return; } if (fx.azar() < 0.6) fx.luz(b.x - 0.05, m.position.y, m.position.z, b.ancla ? '#8fe0ff' : b.tomate ? '#ff7a5a' : '#ffc94a', { vx: -0.6, vy: (fx.azar() - 0.5) * 0.5, tam: 0.24, vida: 0.26 }); m.scale.set(1.75, 0.82, 0.82); m.rotation.set(0, 0, 0); for (let k = 1; k < 5 && ne < 90; k++) { O.position.set(b.x - k * 0.115, m.position.y, m.position.z); if (O.position.x < b.x0) continue; O.scale.setScalar(1.05 - k * 0.2); O.rotation.set(0, 0, 0); O.updateMatrix(); estela.setMatrixAt(ne, O.matrix); estela.setColorAt(ne, col.set(b.ancla ? '#bfe6f5' : b.tomate ? '#ff9a80' : '#ffe06a')); ne++; } }
  /* Devuelve true si se queda un momento más en escena para terminar de caer */
  function despedir(m, obj) { if (!('mordiendo' in obj || 'lentoT' in obj) || obj.llego || obj.vida > 0 || cayendo.length > 14) return false; if (m.userData.burbuja) m.userData.burbuja.visible = false; if (m.userData.matCuerpo) m.userData.matCuerpo.emissiveIntensity = 0; { const x = m.position.x, z = m.position.z, c = TONO[obj.tipo] || '#ffd23f', g = obj.tipo === 'blindada' ? 1.5 : 1; if (!ef('vence', x, 0.5, z, 0.42 * g)) { fx.fogonazo(x, 0.5, z, '#fff3c4', 1.15 * g); fx.onda(x, 0.13, z, c, { radio: 1.3 * g, vida: 0.5 }); fx.estallido(x, 0.5, z, c, 24 * g, 0.95 * g, { color2: '#ffd23f', vida: 0.8 }); } }
    cayendo.push({ m, t: 0, x: m.position.x, y: m.position.y, barrida: !!obj.barrida }); return true; }
  function cerrar(dt, lento) {
    fx.cuadro(dt, camera); denso = lento || fx.potencia < 0.6 ? 0.5 : 1;
    for (let i = cayendo.length - 1; i >= 0; i--) { const c = cayendo[i], T = c.barrida ? 0.6 : 0.55; c.t += dt; const u = c.t / T; if (u >= 1) { nube(c.m.position.x, 0.2, c.m.position.z, 0, 0.5, 0, 0.36, 0.4, '#e9d3b4'); scene.remove(c.m); cayendo.splice(i, 1); continue; }
      c.m.position.set(c.x + u * (c.barrida ? 1.9 : 0.6), c.y + Math.sin(u * Math.PI) * (c.barrida ? 1.2 : 0.6), c.m.position.z); c.m.rotation.z = -u * (c.barrida ? 9 : 4.4); c.m.scale.setScalar(1 - u * u * 0.85); }
    estela.count = ne; if (ne) { estela.instanceMatrix.needsUpdate = true; estela.instanceColor.needsUpdate = true; } estela.visible = ne > 0; ne = 0;
    let hay = false; lista.forEach((p, i) => { if (p.t < p.vida) { hay = true; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const f = Math.exp(-dt * 4); p.vx *= f; p.vz *= f; const q = Math.min(1, p.t / p.vida); O.position.set(p.x, p.y, p.z); O.rotation.set(i, i * 2, 0); O.scale.setScalar(Math.max(0.0001, p.tam * (0.5 + q * 0.8) * (1 - q * q))); } else O.scale.setScalar(0); O.updateMatrix(); polvo.setMatrixAt(i, O.matrix); }); polvo.visible = hay; if (hay) polvo.instanceMatrix.needsUpdate = true;
  }
  function barre(b, dt) { if (efk && fx.potencia > 0.5) { guias.push({ id: b, n: 'barre', x: b.x - 0.1, y: 0.45, z: b.f + 0.5, giro: Math.PI / 2, esc: 0.55 }); return; } for (let k = 0; k < 2; k++) fx.luz(b.x - 0.2, 0.15 + fx.azar() * 0.8, b.f + 0.25 + fx.azar() * 0.5, fx.azar() < 0.5 ? '#fff0b8' : '#ffffff', { vx: -2 - fx.azar() * 2, vy: 0.6, tam: 0.26, vida: 0.45 }); if (Math.floor(b.x) !== b.onda) { b.onda = Math.floor(b.x); fx.onda(b.x, 0.13, b.f + 0.5, '#fff0b8', { radio: 0.9, vida: 0.4 }); } }
  /* Llamar justo después de renderer.render */
  function encima(dt) { if (efk) { efk.siguen(guias); efk.cuadro(dt); } guias = []; }
  return { fx, ef, encima, guia: q => { if (!efk || fx.potencia <= 0.5) return false; guias.push(q); return true; }, ponEfk: q => { efk = q; }, get efk() { return efk; }, impulso, barre, verdura, monstruo, tiro, despedir, cerrar, get cayendo() { return cayendo.length; } };
}
