# SPEC 03 — Power pellets y modo miedo

> **Status:** Implemented
> **Depends on:** —
> **Date:** 2026-12-22
> **Objective:** Agregar 4 power pellets al laberinto que al comerlos activan el modo miedo: los fantasmas activos se vuelven azules, más lentos, aleatorios y comibles durante 6 segundos.

_Nota: la numeración arranca en 03 por decisión del usuario, aunque `specs/` está vacía._

## Scope

**In:**

- Tile `'o'` → `4` en `MAZE_STR` para los 4 power pellets, en las celdas `(1,1)`, `(26,1)`, `(1,29)`, `(26,29)`.
- Dibujo de los power pellets en `render.js` con radio pulsante.
- Comer un power pellet: +50 puntos, descuenta de `dotsRemaining`, activa el modo miedo.
- Modo miedo en `game.js`: temporizador de 6 s, inversión de dirección de los fantasmas activos, velocidad al 60 %, IA de dirección aleatoria.
- Colisión con fantasma asustado: lo come, da 200/400/800/1600 en combo y lo devuelve a la pen saliendo de inmediato.
- Color azul de los fantasmas asustados, con parpadeo a blanco en el último segundo.
- Reinicio del modo miedo al perder una vida.

**Out of scope (for future specs):**

- Efectos distintos por cada power pellet (velocidad, invulnerabilidad, etc.). Los 4 son idénticos.
- Sprite de "ojos" para el fantasma que regresa a la pen.
- Popup de puntos flotante al comer un fantasma.
- Sonidos o música.
- HUD con barra o contador del tiempo restante del modo miedo.
- Que los fantasmas en la pen (`waiting` / `exiting`) se asusten o cambien de color.

## Data model

Tile nuevo en el laberinto:

```js
// maze.js — parseTile
if ( ch === 'o' ) return 4;   // power pellet
// MAZE_STR: fila 1 y fila 29, columnas 1 y 26: '.' → 'o'
```

Estado de la partida (se agrega a lo que devuelve `createGame`):

```js
{
  // ...existente...
  frightenedTimer: 0,  // frames restantes del modo miedo; 0 = apagado
  eatCombo: 0,         // fantasmas comidos durante el efecto actual: 0..3
}
```

Constantes nuevas en `game.js`:

```js
const PELLET_SCORE = 50;
const FRIGHT_DURATION = 360;              // 6 s a 60 fps
const FRIGHT_SPEED_FACTOR = 0.6;
const FRIGHT_GHOST_SCORES = [ 200, 400, 800, 1600 ]; // combo, tope en [3]
```

Regla central (sin campo nuevo por fantasma):

```js
// Un fantasma está asustado solo si:
g.mode === 'active' && game.frightenedTimer > 0
```

Convenciones:

- Coordenadas: origen arriba-izquierda, celda (x, y).
- Velocidades en celdas/frame (las existentes: hunter 0.11, ambusher/flanker 0.1, coward 0.09; asustado = valor × 0.6).
- El modo miedo vive solo en el estado de la partida, no por fantasma.

## Implementation plan

1. **`maze.js` + `render.js`: tile y dibujo del power pellet.** Cambiar `'.'` → `'o'` en las 4 celdas de `MAZE_STR`, mapear `'o'` → `4` en `parseTile`, actualizar el comentario de tiles, y agregar `drawPowerPellets` en `render.js` (círculo con radio pulsante, `DOT_COLOR`) llamado desde `draw`. Verificación manual: 4 pellets grandes pulsando en las esquinas; el resto del juego igual.
2. **`game.js`: comer el pellet.** En `createGame`: contar tiles `4` dentro de `dotsRemaining` e inicializar `frightenedTimer: 0` y `eatCombo: 0`. En `movePacman`: si la celda es `4`, ponerla en 0, `score += 50`, `dotsRemaining--`, `frightenedTimer = FRIGHT_DURATION`, `eatCombo = 0` e invertir `g.dir` de todos los fantasmas `active`. En `update`: decaer el temporizador y, al llegar a 0, poner `eatCombo = 0`. En `resetPositions`: `frightenedTimer = 0` y `eatCombo = 0`. Verificación: comer un pellet da +50 y los fantasmas activos cambian de dirección.
3. **`game.js`: IA y velocidad con miedo.** Al inicio de `decideGhost`, si el fantasma está asustado, elegir dirección al azar entre las válidas (manteniendo la regla de no girar 180°) y salir sin usar el target. En `moveGhost`, usar `g.speed × FRIGHT_SPEED_FACTOR` cuando está asustado. Verificación: durante 6 s los fantasmas se mueven lento y de forma aleatoria; al acabar el tiempo recuperan su persecución normal.
4. **`game.js`: colisión con fantasma asustado.** En el bucle de colisión de `update`, si el fantasma está asustado: `score += FRIGHT_GHOST_SCORES[Math.min(eatCombo, 3)]`, `eatCombo++`, y respawn del fantasma en su celda de `GHOST_STARTS` con `dir: 'up'` y `mode: 'exiting'` (sale de la pen de inmediato). Si no está asustado, el comportamiento actual de restar vida no cambia. Verificación: perseguir un fantasma asustado da +200 la primera vez; chocar con uno normal resta vida.
5. **`render.js`: color de fantasmas asustados.** En `draw`, calcular el color por fantasma: si está asustado, azul `#2121ff`; si quedan ≤ 60 frames, alternar azul/blanco cada 15 frames según `Math.floor(game.frightenedTimer / 15) % 2`; si no, su color de `GHOST_COLORS`. Verificación: fantasma azul durante el efecto, parpadea al final, los de la pen mantienen su color.

## Acceptance criteria

- [ ] El juego carga sin errores en la consola.
- [ ] Hay 4 power pellets pulsando en `(1,1)`, `(26,1)`, `(1,29)` y `(26,29)`.
- [ ] Comer un power pellet da exactamente 50 puntos.
- [ ] Comer un power pellet descuenta de `dotsRemaining`.
- [ ] Al comerlo, los fantasmas en modo `active` invierten su dirección.
- [ ] El modo miedo dura 6 segundos exactos (360 frames) y comer otro pellet lo reinicia.
- [ ] Durante el modo miedo, los fantasmas activos se mueven al 60 % de su velocidad.
- [ ] Durante el modo miedo, los fantasmas activos eligen dirección al azar en cada intersección.
- [ ] Los fantasmas activos asustados se pintan de azul y parpadean a blanco en el último segundo.
- [ ] Los fantasmas en `waiting` / `exiting` no cambian de color y no se pueden comer.
- [ ] Comer un fantasma asustado da 200, luego 400, luego 800, luego 1600 como máximo durante un mismo efecto.
- [ ] El fantasma comido reaparece en su celda de la pen y sale de inmediato.
- [ ] `eatCombo` vuelve a 0 al acabar el efecto o al comer otro pellet.
- [ ] Chocar con un fantasma no asustado resta una vida (comportamiento actual intacto).
- [ ] Perder una vida pone `frightenedTimer` en 0.
- [ ] El nivel solo se gana cuando no quedan dots ni power pellets.
- [ ] Los fantasmas asustados no atraviesan muros.

## Decisions

- **Yes:** tile `'o'` → `4` en `MAZE_STR`. Es la fuente de verdad única del laberinto y `createGame` ya copia el grid.
- **No:** lista `POWER_PELLET_POSITIONS` aparte. Duplicaría la fuente de verdad y obligaría a manejar la condición de victoria por separado.
- **Yes:** los pellets descuentan de `dotsRemaining` (se cuentan tiles `2` y `4` al crear la partida). La condición de victoria no cambia.
- **No:** contador `pelletsRemaining` propio. Un solo contador para todo lo comible es suficiente.
- **Yes:** efecto idéntico para los 4 pellets (decisión confirmada por el usuario).
- **No:** efectos distintos por pellet. Si algún día se quiere, va en su propio spec.
- **Yes:** duración fija de 360 frames, reiniciada por cada pellet (decisión confirmada por el usuario).
- **No:** duración decreciente por nivel estilo arcade. Se puede añadir después sin tocar este diseño.
- **Yes:** fantasma asustado = `mode === 'active' && frightenedTimer > 0`. Sin campo `frightened` por fantasma.
- **No:** reservar un sprite de "ojos" durante el regreso a la pen. El fantasma conserva su forma normal y vuelve a su color propio al estar fuera del modo miedo.
- **Yes:** invertir la dirección de los fantasmas activos al activar el efecto, como en el arcade.
- **No:** mantener la IA de persecución con los fantasmas azules. Elegir dirección al azar es lo que hace jugable el efecto.
- **Yes:** parpadeo cada 15 frames en los últimos 60 frames del efecto.
- **No:** popup de puntos flotante, sonidos y HUD de temporizador. Cada uno iría en su propio spec.
- **Yes:** numeración `03` del archivo, pedida por el usuario.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Velocidades con factor 0.6 (0.066, 0.06, 0.054 celdas/frame) rozan la tolerancia de `aligned` (0.05) y los fantasmas podrían girar tarde o trabarse. | Verificar en el paso 3 que giran sin atascarse; si se traban, subir `FRIGHT_SPEED_FACTOR` a 0.75 o ampliar la tolerancia de `aligned`. |
| Comer un fantasma en `exiting` por error (saliendo de la pen justo al activar el efecto). | La regla es explícita: solo `mode === 'active'` cuenta como asustado y comible. |
| Cambiar `'.'` → `'o'` en filas 1 y 29 altera la geometría del laberinto. | No la altera: las 4 celdas ya eran transitables (tenían dot), solo cambia el tipo de tile. |

## What is **not** in this spec

- Efectos distintos por cada power pellet.
- Sprite de "ojos" para el fantasma que regresa a la pen.
- Popup de puntos flotante.
- Sonidos.
- HUD con el tiempo restante del modo miedo.
- Fantasmas de la pen asustados o comibles.

Cada uno de esos, si algún día entra, va en su propio spec.
