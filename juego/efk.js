/* Efectos hechos con Effekseer (licencia MIT, ver efk/LICENCIA-Effekseer.txt), con dibujos propios. Copia de base-juegos-economia/efekseer/efk.js.
   Solo dibuja: nunca cambia reglas ni nota. Si algo no carga devuelve null y el juego sigue con sus efectos de siempre. */
const AQUI = new URL('./efk/', import.meta.url).href;
const guion = src => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => mal(new Error('no llegó ' + src)); document.head.append(s); });
/* nombres: archivos .efk sin extensión · quieto(): true cuando una traba de ~0,16 s no se nota (portada, pregunta) · activo(): false para ahorrar en equipos lentos */
export async function crearEfk({ renderer, camera, nombres, quieto = () => true, activo = () => true }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  try {
    const aire = ms => new Promise(r => setTimeout(r, ms));
    if (!window.effekseer) await guion(AQUI + 'effekseer.min.js'); const E = window.effekseer;
    if (!E.trListo) await (E.trListo = new Promise((ok, mal) => E.initRuntime(AQUI + 'effekseer.wasm', ok, () => mal(new Error('wasm')))));
    do await aire(60); while (!quieto());
    const c = E.createContext(); c.init(renderer.getContext(), { instanceMaxCount: 2000, squareMaxCount: 2000 }); c.setRestorationOfStatesFlag(false); renderer.resetState();
    const F = {}; for (const n of nombres) { await aire(34); await new Promise((ok, mal) => { F[n] = c.loadEffect(AQUI + n + '.efk', 1, ok, (r, q) => mal(new Error(n + ' ' + r + ' ' + q))); }); renderer.resetState(); }
    const guias = new Map(); let sueltos = [], vivo = 0;
    const pon = (h, o) => { h.setRotation(0, o.giro || 0, 0); const e = o.esc || 1; h.setScale(e, e, e); };
    return {
      /* Efecto suelto. Devuelve false si no se pudo: entonces el juego usa su efecto de siempre */
      lanza(n, x, y, z, o = {}) { if (!F[n] || !activo() || c.getRestInstancesCount() < 400) return false; const h = c.play(F[n], x, y, z); if (!h) return false; pon(h, o); vivo = 3; sueltos.push(h); if (sueltos.length > 60) sueltos = sueltos.filter(q => q.exists); return true; },
      /* Efectos que acompañan a algo que se mueve: lista de { id, n, x, y, z, giro, esc }. Al salir de la lista se apagan solos */
      siguen(L) { const ya = new Set(); if (activo()) for (const q of L) { ya.add(q.id); let h = guias.get(q.id); if (!h) { if (c.getRestInstancesCount() < 400) continue; h = c.play(F[q.n], q.x, q.y, q.z); if (!h) continue; guias.set(q.id, h); } h.setLocation(q.x, q.y, q.z); pon(h, q); vivo = 3; } for (const [k, h] of guias) if (!ya.has(k)) { h.stopRoot(); guias.delete(k); } },
      limpiar() { c.stopAll(); guias.clear(); sueltos = []; },
      /* Una vez por cuadro, justo después de renderer.render. Si no hay nada vivo no gasta */
      cuadro(dt) { if (vivo <= 0) return; vivo -= dt; if (dt > 0) c.update(Math.min(4, dt * 60)); c.setProjectionMatrix(camera.projectionMatrix.elements); c.setCameraMatrix(camera.matrixWorldInverse.elements); renderer.resetState(); c.draw(); renderer.resetState(); },
      get libres() { return c.getRestInstancesCount(); }
    };
  } catch (e) { console.warn('Effekseer no disponible:', e && e.message); return null; }
}
