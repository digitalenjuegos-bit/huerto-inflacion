/* Ambiente del huerto: la tarde cae con cada oleada, se encienden faroles y ventanas, y hay hojas, mariposas, aves, humo y luciérnagas.
   Solo se ve: los monstruos, las casillas y los tiempos son los mismos. */
import * as THREE from 'three';
import { crearVida } from './vida.js';

export function crearAmbiente({ scene, renderer, hemi, sol, faroles, ventana }) {
  const vida = crearVida({ scene, renderer }), foco = new THREE.Vector3(4.6, 0, 1.4), lejos = new THREE.Vector3(6, 1.2, -4), COL = ['#ffd23f', '#ff8fb1', '#8fd8ff', '#ffffff', '#ff9a4d'];
  vida.hojas(38, ['#e8a33d', '#d9682f', '#b9c84a', '#ffd98a'], [24, 5, 13], 0.1, 0.1);
  vida.alas([...Array.from({ length: 7 }, (_, i) => ({ c: [3 + vida.az(-7, 9), 0.75 + vida.az(0, 0.5), i % 2 ? 5.6 : 0.1 + vida.az(-0.5, 0.4)], r: 0.8 + vida.az(0, 0.6), v: (i % 2 ? 1 : -1) * (0.6 + vida.az(0, 0.3)), tam: 0.13, bate: 17 + i, color: COL[i % 5], loco: 1 })),
    ...Array.from({ length: 5 }, (_, i) => ({ c: [4 - (i % 3) * 0.9, 4.2 + (i % 2) * 0.35, -3 + i * 0.5], r: 13, v: 0.17, tam: 0.24, bate: 7 + i % 3, color: '#4b4668' }))]);
  const humo = vida.humo([[-3.4, 2.3, -3.6], [1.8, 2.4, -3.6], [7, 2.3, -3.6], [12.2, 2.4, -3.6]]), luces = vida.halos(faroles.map(l => [l.position.x, 1.82, -0.9]), '#ffc65a', 1.9), lucier = vida.motas(34, '#e9ff80', [18, 1.7, 9], 0.2, 0.25, 1.6);
  const C = [['#fff4e0', '#d9c6ff'], ['#fff1d6', '#ffb884'], ['#ffd9b0', '#c89ab8']].map(p => p.map(c => new THREE.Color(c))); let hora = 0;
  function mover(dt, avance, potencia, portada, t) {
    if (portada) { hora = 0; const k = potencia ? 1 : 0; humo.fuerza.value = 0.8 * k; luces.fuerza.value = 0.5 + 0.1 * Math.sin(t / 500); lucier.fuerza.value = k; vida.mover(dt, potencia, lejos); return; }
    hora += (Math.max(0, Math.min(1, avance)) - hora) * Math.min(1, dt * 0.4); const h = hora * hora * (3 - 2 * hora);
    hemi.color.copy(C[0][0]).lerp(C[0][1], h); hemi.intensity = 1.15 - 0.14 * h; sol.color.copy(C[1][0]).lerp(C[1][1], h); sol.intensity = (1.6 - 0.2 * h) * (0.96 + 0.04 * Math.sin(t / 5200)); scene.fog.color.copy(C[2][0]).lerp(C[2][1], h);
    ventana.emissiveIntensity = 0.55 + h * 0.75; faroles.forEach(l => { l.material.emissiveIntensity = 1.2 + h * 1.6; }); luces.fuerza.value = 0.12 + h * 0.6; lucier.fuerza.value = Math.max(0, h * 1.5 - 0.5); humo.fuerza.value = 0.75; vida.mover(dt, potencia, foco);
  }
  return { mover, vida, get hora() { return hora; }, saltar(h) { hora = h; } };
}
