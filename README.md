# Huerto contra la Inflación

Juego original de defensa por calles (género «defensa por carriles») para Economía IB, hecho sobre la base de evaluación (`~/Desktop/base-juegos-economia`). Personajes, nombres, arte y reglas propios: no usa nada de Plants vs. Zombies ni de otro juego comercial.

## Cómo se juega

- Antes de cada oleada, una pregunta del banco Aiken: acierto = 150 monedas; error = 50 y llegan 2 monstruos más.
- Los monstruos de la inflación (Inflatón, Especulín, Burbujón) avanzan por 5 calles hacia los puestos del mercado; un «!» rojo avisa por dónde entran.
- Verduras defensoras: Calabaza Ahorro (produce monedas), Mazorca Bonos (dispara), Papa Reserva (aguanta), Coliflor Ancla (dispara y congela). «Cosechar» devuelve la mitad.
- Ranking: aciertos (ocultos), luego puestos a salvo, luego monstruos detenidos. Ajuste por ADA: dificultad de las oleadas (suave por defecto).
- Al recargar a mitad de una oleada, esa oleada empieza de nuevo con las mismas verduras y monedas guardadas.

## Segunda pasada (lo que piden los jugadores del género)

- Velocidad x2 (botón ⏩ o tecla V) con pasos fijos de física: los resultados no cambian con la velocidad.
- Barra de avance de la oleada con banderín; carteles «¡OLEADA SUPERADA!» y «¡ÚLTIMA OLEADA!» (la última cierra con avalancha).
- Recarga por verdura (la tarjeta se oscurece): Calabaza 3 s, Mazorca 3 s, Papa 10 s, Coliflor 12 s.
- Escoba de emergencia en cada puesto: la primera vez que un monstruo llega, barre toda la calle; lo barrido no cuenta en el ranking.
- Física: retroceso al recibir un grano, los monstruos no se apilan en la misma calle, chispas al golpear y al morder, «plop» al plantar, sacudón al perder un puesto.
- Vista previa al pasar el ratón (verde se puede, rojo no) y atajos 1–4, 5 cosechar, Espacio pausa.
- Portada ilustrada propia: cielo de tormenta de precios, verduras gigantes contra monstruos y una insignia «VS».

## Versión 3D

- Todo se dibuja en 3D con Three.js 0.160 (`juego/escena3d.js`): huerto de surcos, puestos con toldo, barrio con casas y faroles, sombras suaves.
- Personajes con volumen hechos con formas simples (diseño propio): verduras que respiran y hacen «plop», monstruos que caminan, muerden y se ponen blancos al recibir un grano.
- La cámara calcula su distancia según la forma de la pantalla para que siempre entren los puestos y las 9 columnas. Los clics se convierten en casilla con un rayo contra el suelo.
- Si el equipo no tiene WebGL, aparece un aviso.

## Archivos

- `juego/juego.js`: reglas y bucle. `juego/escena3d.js`: escena 3D. `juego/sonido.js`: sonidos sintetizados. `base/config.js`: id `huerto-inflacion`.

## Probar

```
python3 qa/fake-firebase.py 8766
python3 -m http.server 8772
```
y abrir `http://localhost:8772/?db=http://localhost:8766`.
