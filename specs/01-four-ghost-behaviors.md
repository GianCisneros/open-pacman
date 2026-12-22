# SPEC 01 — Cuatro fantasmas con comportamientos distintos

> **Status:** Approved
> **Date:** 2026-12-21
> **Objective:** Cuatro fantasmas con comportamientos estilo arcade —uno persigue agresivamente a Pac-Man, otro embosca, otro flanquea y el tímido huye de cerca— con salida escalonada de la pen.

## Scope

**In:**

- Expandir `GHOST_STARTS` en `src/js/maze.js` a 4 fantasmas con `kind` y posición dentro de la pen.
- Cuatro ramas de comportamiento en `decideGhost` (`src/js/game.js`): `hunter`, `ambusher`, `flanker`, `coward`.
- Velocidad por tipo: 0.11 / 0.1 / 0.1 / 0.09 celdas por frame.
- Salida escalonada por temporizador en frames (0 / 120 / 240 / 360): espera con pacing en la pen, salida por la puerta, luego modo activo.
- Reinicio completo de espera y temporizadores al perder una vida.

**Out of scope (for future specs):**

- Puntos de poder y estado de miedo / fantasma comestible.
- Contador de dots como disparador de salida.
- Boost de velocidad al acercarse a Pac-Man.
- Cambios visuales (los 4 colores ya existen en `GHOST_COLORS`, `render.js`).
- Laberinto, puntuación, vidas, HUD o controles.

## Data model

```js
// src/js/maze.js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'hunter' },    // rojo
  { x: 12, y: 14, kind: 'ambusher' },  // rosa
  { x: 15, y: 14, kind: 'flanker' },   // cian
  { x: 14, y: 14, kind: 'coward' },    // naranja
];

// src/js/game.js
const GHOST_SPEEDS   = { hunter: 0.11, ambusher: 0.1, flanker: 0.1, coward: 0.09 };
const RELEASE_DELAYS = { hunter: 0, ambusher: 120, flanker: 240, coward: 360 }; // frames

// game.ghosts[] — por fantasma
{
  x, y, dir, kind,
  speed,             // desde GHOST_SPEEDS
  releaseDelay,      // desde RELEASE_DELAYS
  releaseTimer: 0,   // acumulado en modo 'waiting'
  mode: 'waiting' | 'exiting' | 'active',
  paceDir: 1,        // pacing vertical: 1 abajo, -1 arriba
}
```

Target de decisión por `kind`:

- `hunter`: casilla de Pac-Man (ya implementado, se conserva).
- `ambusher`: casilla 4 posiciones delante de Pac-Man en su dirección.
- `flanker`: `2 × (Pac-Man + 2 adelante) − posición del hunter`.
- `coward`: si la distancia de Manhattan a Pac-Man > 8 → casilla de Pac-Man; si no → esquina `{ x: 1, y: 29 }`.

Convenios: coordenadas de celda con origen arriba-izquierda; velocidades en celdas/frame; temporizadores en frames (el juego ya es por frame, sin `dt`).

## Implementation plan

1. En `src/js/maze.js`, expandir `GHOST_STARTS` a los 4 fantasmas anteriores. Prueba manual: aparecen 4 fantasmas con los 4 colores y el juego sigue jugable.
2. En `src/js/game.js`, añadir `GHOST_SPEEDS` y `RELEASE_DELAYS`; `createGame` los aplica por `kind` e inicializa `releaseTimer`, `mode: 'waiting'` y `paceDir`. Prueba: el juego arranca igual.
3. En `moveGhost`, implementar `mode 'waiting'`: pacing vertical entre las filas 13 y 15 de la pen en la columna de inicio, incrementando `releaseTimer` hasta `releaseDelay`, momento en que pasa a `'exiting'`. `decideGhost` solo se llama en `'active'`. Prueba: rosa, cian y naranja se mecen en la pen; el rojo no espera.
4. Implementar `mode 'exiting'`: si `x !== 13`, moverse horizontalmente hacia la columna 13; una vez ahí, subir hasta `y <= 11` y pasar a `'active'`. Prueba: los fantasmas salen uno por uno por la puerta.
5. En `resetPositions`, restaurar `mode: 'waiting'`, `releaseTimer: 0`, `paceDir: 1` y `dir: 'up'` en los 4. Prueba: al chocar, todos vuelven a la pen y la escalera se repite.
6. Añadir la rama `ambusher` en `decideGhost` (target 4 delante de Pac-Man, minimizar distancia entre opciones legales). Prueba: el rosa corta el paso.
7. Añadir la rama `flanker` (vector `2×(Pac-Man+2 adelante) − rojo`). Prueba: el cian ataca por la otra punta.
8. Añadir la rama `coward` (umbral de 8 casillas y esquina `{x:1,y:29}`). Prueba: el naranja huye al acercarse.

## Acceptance criteria

- [ ] El juego carga sin errores en la consola y dibuja 4 fantasmas con los 4 colores de `GHOST_COLORS`.
- [ ] Al iniciar solo el rojo sale de la pen; el rosa sale a los ~2 s, el cian a los ~4 s y el naranja a los ~6 s.
- [ ] Mientras espera, cada fantasma se mueve de arriba abajo dentro de la pen sin salirse.
- [ ] El rojo elige siempre la opción legal que más reduce la distancia a Pac-Man (nunca al azar).
- [ ] El rosa elige la opción legal más cercana a la casilla 4 delante de Pac-Man.
- [ ] El cian elige la opción legal más cercana al vector `2×(Pac-Man+2 adelante) − posición del rojo`.
- [ ] El naranja persigue a más de 8 casillas y elige su esquina `{x:1,y:29}` a 8 o menos.
- [ ] Velocidades: rojo 0.11, rosa 0.1, cian 0.1, naranja 0.09 celdas/frame.
- [ ] Al perder una vida los 4 vuelven a la pen, esperan de nuevo y los temporizadores reinician.
- [ ] Túnel, colisiones, dots, victoria y derrota siguen funcionando igual.

## Decisions

- **Yes:** comportamientos estilo clásico arcade. Probados y reconocibles.
- **Yes:** temporizador de salida en frames (0/120/240/360). El juego ya es por frame, así que es consistente.
- **Yes:** variación pequeña de velocidad. Perceptible sin desbalancear.
- **Yes:** pacing dentro de la pen durante la espera. Fiel al arcade.
- **Yes:** reinicio total al perder una vida. Cada vida empieza igual.
- **No:** boost de velocidad del cazador. Velocidad fija; la agresividad está en la decisión.
- **No:** puntos de poder / miedo. Spec futuro.
- **No:** contador de dots para salir. El temporizador no depende del jugador.
- **No:** cambios en `render.js`, `main.js` o `index.html`. Los 4 colores y el bucle ya existen.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Target del flanker depende del rojo | Se usa su posición actual esté donde esté; sin dependencia de modo. |
| Timing distinto en displays de 120 Hz | El juego completo ya es por-frame; los frames de salida siguen la misma convención (2 s = 120 frames a 60 fps). |
| Fantasma atascado en `'exiting'` | Regla determinista `x → 13, luego y → 11`; no pasa por `decideGhost`. |

## What is **not** in this spec

- Puntos de poder, fantasmas comestibles o estado de miedo.
- Contador de dots, dificultad por nivel o niveles.
- Boost de velocidad, sonido o animaciones nuevas.
- Cambios de laberinto, puntuación, HUD o controles.
