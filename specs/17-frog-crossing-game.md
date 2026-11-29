# SPEC 17 — Juego FROG CROSSING

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-11-28
> **Objective:** Convertir la tarjeta simulada FROG CROSSING en un juego real de cruzar carretera y río, como motor TypeScript sobre canvas conectado al Reproductor de `/games/frog-crossing/play`, con sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

El catálogo tiene una tarjeta simulada `frog-crossing` (FROG CROSSING) que describe un juego de cruzar carriles de coches y un río con troncos. Esta spec la convierte en el **quinto juego real de la plataforma**. Sigue el patrón de SPEC 05: motor TypeScript sin React, registro por id y `GameCanvas` dentro de `GamePlayer`. También sigue el de SPEC 06: la fila de `public.games` pasa a `accepts_scores = true` para que las puntuaciones lleguen al ranking.

Reescribe el borrador `specs/game-jam/frogger/01-frogger-core.md`, que venía de otro proyecto. Se conserva su jugabilidad (rejilla, carretera, río con troncos y tortugas que se sumergen, 5 bocas, temporizador, 3 vidas y su puntuación). Se descarta todo lo que no encaja con esta plataforma:

- Un componente React propio con callbacks: aquí el juego es un motor que cumple `GameEngine`.
- Una play-page propia: aquí se usa la ruta compartida `/games/[id]/play`.
- Un modal propio con nombre en `localStorage` e inserción con `user_id = null`: aquí guarda `saveScoreAction` con sesión, y RLS exige el usuario.
- Columnas inexistentes en `public.games`.
- Un canvas de tamaño propio: aquí todos usan 800×600.
- El nombre del juego comercial: se usa el título propio FROG CROSSING.

No hay código de referencia: esta spec fija la jugabilidad completa y sus valores iniciales.

Reutiliza el código compartido de `src/lib/games/shared/` (`canvas.ts`, `keyboard-input.ts`). No hay paso de generalización.

---

## Alcance

**Dentro:**

- Motor en `src/lib/games/frog-crossing/`, en TypeScript estricto, sin globals y sin React. Contiene:
  - Las constantes y tipos (`constants.ts`).
  - Los carriles (`lanes.ts`): definición por nivel, movimiento en bucle, inmersión de tortugas, choque con vehículos, soporte en el río y dibujo.
  - La rana (`frog.ts`): posición, salto animado, arrastre sobre el río y dibujo.
  - La clase `FrogCrossingEngine`, con la fábrica `createFrogCrossingEngine` que cumple `GameEngineFactory`.
- Entrada `"frog-crossing"` en `GAME_ENGINE_FACTORIES` (`src/lib/games/engine-registry.ts`). `GamePlayer` y `GameCanvas` no cambian.
- Tablero:
  - Rejilla de 20 columnas × 15 filas de celdas de 40 px. Ocupa el canvas entero de 800×600.
  - Fila 0: franja del temporizador.
  - Fila 1: metas. Cinco bocas de 2 columnas en las columnas 1–2, 5–6, 9–10, 13–14 y 17–18. El resto de la fila es seto.
  - Filas 2–7: río, 6 carriles.
  - Fila 8: mediana segura.
  - Filas 9–13: carretera, 5 carriles.
  - Fila 14: salida segura.
- Rana:
  - Empieza en la columna 10 de la fila 14 (x = 400 px).
  - Cada pulsación de dirección da un salto de exactamente una celda (40 px) en esa dirección. El salto dura 0,12 s y se dibuja interpolado.
  - Durante un salto se guarda como máximo una dirección pendiente (la última pulsada), que se aplica al terminar el salto.
  - Un salto lateral se ignora si dejaría la rana fuera del tablero (x < 0 o x > 760). Bajar desde la fila 14 se ignora.
  - En el río la posición horizontal es continua (la arrastra lo que pisa). Al aterrizar en una fila que no es de río, x se redondea a la celda más cercana.
- Carriles:
  - Cada carril tiene una dirección, una velocidad y entidades de 1 a 4 celdas de largo, separadas por huecos (tabla del modelo de datos).
  - Las entidades recorren un bucle de 960 px (24 celdas). Al salir por un lado reaparecen por el opuesto conservando los huecos.
  - Velocidad = velocidad base × 1,15^(min(nivel, 8) − 1). El nivel 8 va a ×2,66 y a partir de ahí no acelera más.
  - Algunos grupos de tortugas se sumergen en ciclo: 3 s visibles y 1,5 s bajo el agua. Bajo el agua no sostienen a la rana.
- Muerte (la rana pierde una vida) cuando:
  - Toca un vehículo en su fila (comprobado en cada cuadro mientras no salta).
  - Está en una fila de río sin tronco ni tortuga visible bajo su centro, al aterrizar o en cualquier cuadro posterior (incluida la tortuga que se sumerge bajo ella).
  - Lo que la arrastra la saca del tablero (centro fuera de 0–800 px).
  - Aterriza en la fila 1 fuera de una boca o en una boca ya ocupada.
  - Se agota el temporizador.
- Tras morir:
  - Se resta una vida en ese momento.
  - Durante 1 s (fase `dying`) la rana se dibuja en rojo donde murió, los carriles siguen moviéndose, el temporizador se congela y las teclas se descartan.
  - Después reaparece en la salida con el temporizador completo. Las bocas ocupadas se conservan.
  - Si no quedan vidas, la partida termina en ese momento, sin fase `dying`. Los carriles se congelan.
- Bocas:
  - Aterrizar con el centro de la rana dentro de una boca libre la ocupa. La rana se dibuja sentada en ella y otra rana sale de la salida. El temporizador no se reinicia.
  - Con las 5 bocas ocupadas se completa la ronda: sube el nivel, se vacían las bocas, se reconstruyen los carriles con la velocidad del nuevo nivel, se reinicia el temporizador y la rana sale de la salida.
- Temporizador de ronda: 60 s en el nivel 1, 5 s menos por nivel, mínimo 30 s (nivel 7 en adelante). Se reinicia al morir y al empezar cada ronda.
- Controles (`KeyboardEvent.code`), todos de una pulsación (mantener la tecla no repite):
  - `ArrowUp` o `KeyW`: arriba.
  - `ArrowDown` o `KeyS`: abajo.
  - `ArrowLeft` o `KeyA`: izquierda.
  - `ArrowRight` o `KeyD`: derecha.
  - Mientras la partida está en curso, esas teclas no desplazan la página. `P`/`Esc` siguen siendo la pausa del Reproductor.
- Puntuación, vidas y nivel enviados al HUD con `GameSnapshot`:
  - +10 por cada fila de la 13 a la 2 alcanzada por primera vez en el trayecto actual. El trayecto se reinicia cada vez que la rana sale de la salida.
  - +50 al ocupar una boca, más `floor(segundos restantes) × 10` de bonus de tiempo.
  - +200 al completar la ronda.
  - `lives` = 3 al empezar; baja 1 por muerte.
  - `level` = ronda actual, desde 1, sin máximo.
- Canvas lógico compartido de 800×600, escalado por CSS dentro del marco CRT. Estilo vectorial plano por zonas (colores en el modelo de datos), sin imágenes.
- Indicadores propios del juego dibujados en el canvas: la barra del temporizador en la fila 0 y las ranas sentadas en las bocas. El motor no dibuja puntuación, vidas, nivel, PAUSA ni GAME OVER.
- La tarjeta `frog-crossing` conserva su id, su posición en `GAMES`, su título, su categoría, su acento y el nombre de su clase de portada `cover-rana`. Se reescriben sus descripciones para describir el juego real.
- La portada `.cover-rana` de `globals.css` se redibuja con el estilo del juego real (añadido tras el plan, a petición del usuario):
  - Fondo `#000` y un `::after` con un SVG en data URI (`#` escapado como `%23`), sin el `drop-shadow` neón anterior.
  - El SVG es el tablero a media escala (400×300, celdas de 20 px) con los colores de la skin `classic`: la barra del temporizador al 75 %, el seto con las 5 bocas y una rana en la segunda, y el río con troncos y tortugas (dos de ellas sumergidas, solo con el contorno). Debajo van una rana sobre un tronco, la mediana, la carretera con coches, camiones y líneas discontinuas, y la salida.
- Migración en Supabase que activa `accepts_scores` en `frog-crossing`. Así sus puntuaciones se guardan y aparecen en el ranking, el Salón de la Fama y las estadísticas.
- Texto de la UI en español. Rutas, código, nombres y comentarios en inglés, con nombres descriptivos y sin abreviaturas (`deltaSeconds`, no `dt`; `context`, no `ctx`).

**Fuera de alcance (para otras specs):**

- Las 4 skins (`classic`, `neon`, `pixel-art`, `experimental`). Las añade `skin-designer` después del plan (fase 5 de `/spec-impl-game`), con su propia spec. Los colores de esta spec son los de `classic`.
- Bonus en las bocas (mosca), enemigos disfrazados (cocodrilo), animaciones de muerte con partículas y otros power-ups.
- Una pantalla o pausa de "ronda completada".
- Sonido y música.
- Mando de juego y teclas configurables. (El gamepad táctil se añadió tras el plan, a petición del usuario: entrada `"frog-crossing"` en `src/lib/games/touch-controls-registry.ts` con las 4 flechas y sin botón de acción.)
- Nitidez en pantallas de alta densidad (`devicePixelRatio`).
- Cambios en el contrato `GameSnapshot`, en `GamePlayer`, en `saveScoreAction` o en el leaderboard.
- Los datos simulados de la Home que mencionan `frog-crossing` (`src/lib/home.ts`).
- Pruebas automatizadas y semilla determinista del azar.

---

## Modelo de datos

```ts
// src/lib/games/frog-crossing/constants.ts
export const GAME_KEY_CODES = [
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "KeyW", "KeyS", "KeyA", "KeyD",
] as const;
export const INITIAL_LIVES = 3;

export const BOARD_COLUMNS = 20;
export const BOARD_ROWS = 15;
export const CELL_SIZE_PIXELS = 40;                  // 20 × 40 = 800, 15 × 40 = 600

export const TIMER_ROW = 0;
export const GOAL_ROW = 1;
export const RIVER_TOP_ROW = 2;
export const RIVER_BOTTOM_ROW = 7;
export const MEDIAN_ROW = 8;
export const ROAD_TOP_ROW = 9;
export const ROAD_BOTTOM_ROW = 13;
export const START_ROW = 14;
export const START_COLUMN = 10;

export const GOAL_BAY_FIRST_COLUMNS = [1, 5, 9, 13, 17] as const; // each bay is 2 columns wide
export const GOAL_BAY_WIDTH_CELLS = 2;

export const JUMP_DURATION_SECONDS = 0.12;
export const FROG_HIT_HALF_WIDTH_PIXELS = 14;        // road collision box: frog center ± 14 px
export const DYING_DURATION_SECONDS = 1;

export const LANE_LOOP_PIXELS = 960;                 // 24 cells
export const LEVEL_SPEED_MULTIPLIER = 1.15;
export const MAXIMUM_SPEED_LEVEL = 8;
export const TURTLE_VISIBLE_SECONDS = 3;
export const TURTLE_SUBMERGED_SECONDS = 1.5;

export const INITIAL_ROUND_SECONDS = 60;
export const ROUND_SECONDS_DECREMENT_PER_LEVEL = 5;
export const MINIMUM_ROUND_SECONDS = 30;

export const POINTS_PER_NEW_ROW = 10;
export const POINTS_PER_GOAL = 50;
export const POINTS_PER_REMAINING_SECOND = 10;
export const POINTS_PER_ROUND = 200;
```

```ts
// src/lib/games/frog-crossing/ types
export type Direction = "up" | "down" | "left" | "right";
export type LaneEntityKind = "car" | "truck" | "log" | "turtles";
export type LaneEntity = {
  kind: LaneEntityKind;
  x: number;                 // left edge in pixels, inside the lane loop
  widthCells: number;        // 1–4
  divesUnderwater: boolean;  // only turtles
  diveTimerSeconds: number;  // position inside the 4.5 s cycle
  isSubmerged: boolean;
};
export type Lane = {
  row: number;
  direction: 1 | -1;         // 1 = moves right
  speedPixelsPerSecond: number;
  color: string;             // body color of the lane's vehicles (unused by river lanes)
  entities: LaneEntity[];
};
```

Carriles del nivel 1 (`buildLanes(level)` aplica el multiplicador de velocidad; columnas = posición inicial dentro del bucle de 24 celdas):

| Fila | Zona | Entidad | Largo (celdas) | Dirección | Velocidad base (px/s) | Columnas iniciales | Notas |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 13 | carretera | coche | 1 | izquierda | 60 | 0, 6, 12, 18 | color `#f0d040` |
| 12 | carretera | coche | 1 | derecha | 90 | 2, 10, 18 | color `#e04848` |
| 11 | carretera | camión | 2 | izquierda | 75 | 1, 9, 17 | |
| 10 | carretera | coche | 1 | derecha | 150 | 4, 16 | color `#4a8cf0` |
| 9 | carretera | camión | 3 | izquierda | 70 | 0, 12 | |
| 7 | río | tortugas | 3 | izquierda | 50 | 0, 6, 12, 18 | se sumergen los grupos de las columnas 6 (desfase 0 s) y 18 (desfase 2,25 s) |
| 6 | río | tronco | 3 | derecha | 45 | 0, 8, 16 | |
| 5 | río | tronco | 4 | derecha | 80 | 0, 9, 17 | |
| 4 | río | tortugas | 2 | izquierda | 60 | 0, 5, 10, 15, 20 | se sumergen los grupos de las columnas 0 (desfase 0 s) y 15 (desfase 2,25 s) |
| 3 | río | tronco | 2 | derecha | 70 | 0, 6, 12, 18 | |
| 2 | río | tronco | 3 | derecha | 55 | 1, 9, 17 | |

```ts
// src/lib/games/frog-crossing/frog.ts (internal shape)
// Frog: x (left edge, pixels), row, isJumping, jumpElapsedSeconds, jumpFromX, jumpFromRow,
//   jumpToX, jumpToRow, pendingDirection: Direction | null, isDead
//   requestJump(direction): starts a jump, or stores it as pending while jumping; applies the board limits.
//   update(deltaSeconds): advances the jump; returns true on the frame it lands.
//   carry(deltaPixels): moves x while standing on a river entity.
//   centerX(): x + 20. draw(context): interpolated while jumping.
```

```ts
// src/lib/games/frog-crossing/lanes.ts (internal shape)
// buildLanes(level): Lane[] — the table above with the level speed.
// updateLanes(lanes, deltaSeconds): moves entities, wraps them in the 960 px loop, advances dive cycles.
// hitsVehicle(lanes, row, centerX): true when a road entity of that row overlaps [centerX − 14, centerX + 14].
// findSupport(lanes, row, centerX): the log or visible turtle group under centerX in that row, or null.
// drawLanes(context, lanes)
```

```ts
// src/lib/games/frog-crossing/frog-crossing-engine.ts (internal state, not exported)
type FrogCrossingPhase = "playing" | "dying" | "game-over";
// state: lanes, frog, occupiedBays: boolean[5], score, lives, level, highestRowThisTrip,
//   roundSecondsRemaining, dyingSecondsRemaining, phase
```

```ts
// src/lib/games/engine-registry.ts
export const GAME_ENGINE_FACTORIES: Record<string, GameEngineFactory> = {
  asteroids: createAsteroidsEngine,
  "block-stack": createBlockStackEngine,
  "wall-breaker": createWallBreakerEngine,
  "fruit-snake": createFruitSnakeEngine,
  "frog-crossing": createFrogCrossingEngine,
};
```

```ts
// src/lib/games.ts → GAMES (existing entry; only the descriptions change)
{
  id: "frog-crossing",
  title: "FROG CROSSING",
  shortDescription: "Cruza la carretera y el río saltando casilla a casilla.",
  longDescription:
    "Salta con las flechas o WASD entre cinco carriles de coches y camiones y seis de troncos y tortugas que se sumergen. Llena las cinco bocas del otro lado antes de que se acabe el tiempo para completar la ronda. Cada ronda acelera los carriles y acorta el reloj, y tienes tres vidas.",
  category: "ARCADE",
  coverClassName: "cover-rana",
  accentColor: "green",
}
```

```sql
-- supabase/migrations/<timestamp>_enable_scores_for_frog_crossing.sql
update public.games set accepts_scores = true where id = 'frog-crossing';
```

Dibujo (800×600, en este orden):

- **Zonas** (una banda de 40 px por fila):
  - Fila 0: `#000`.
  - Fila 1: seto `#0f3d1a`. Cada boca es un rectángulo de 80×40 `#0a2a4a` con borde de 2 px `#d4a017`.
  - Filas 2–7: río `#0a2a4a`.
  - Filas 8 y 14: zona segura `#1f3a1f`.
  - Filas 9–13: carretera `#111`, con líneas discontinuas `rgba(255,255,255,0.15)` de 20 px cada 40 px entre carriles.
- **Barra del temporizador** (fila 0): rectángulo de 760×12 px en (20, 14). El ancho es proporcional al tiempo restante de la ronda. Color `#39d353` por encima del 50 %, `#f0d040` por encima del 25 % y `#e04848` en el resto.
- **Carriles:**
  - Coche: rectángulo de (largo − 8)×28 px centrado en su espacio, con el color del carril, y 4 ruedas (círculos de radio 4 `#000`) en las esquinas.
  - Camión: rectángulo `#b0b0b0` con una cabina de 10 px `#e0e0e0` en el extremo hacia el que avanza.
  - Tronco: rectángulo `#8b5a2b` de alto 28 px, con dos líneas horizontales de 2 px `#6b4220`.
  - Tortugas: un círculo de radio 15 `#2fa05a` por celda, con un círculo interior de radio 8 `#1f7a40`. Sumergidas: solo el contorno, `rgba(47,160,90,0.35)`, sin relleno.
- **Ranas en las bocas:** la rana dibujada en el centro de cada boca ocupada.
- **Rana:**
  - Cuerpo: elipse de semiejes 14×12 px `#39d353` (`#e04848` si está muerta).
  - Ojos: dos círculos blancos de radio 4 en (±7, −8) desde el centro, con pupilas negras de radio 2.
  - Durante el salto: cuatro patas (rectángulos de 6×3 px `#39d353`) extendidas en diagonal desde el cuerpo.

Convenciones:

- Coordenadas con origen arriba a la izquierda. Filas y columnas desde (0, 0) arriba a la izquierda. Posiciones en píxeles lógicos, velocidades en px/s, tiempos en segundos (`deltaSeconds` con tope `MAXIMUM_FRAME_SECONDS`).
- Los carriles se mueven de forma continua. La rana salta por celdas, pero en el río su x es continua porque la arrastran.
- El salto, el ciclo de inmersión, la fase `dying` y el temporizador acumulan `deltaSeconds`; nunca cuentan cuadros.
- En pausa no avanza nada. Las pulsaciones hechas en pausa se descartan (`consumePress` de las 8 teclas sin aplicarlas).
- En `game-over` no se mueve nada. El canvas sigue mostrando la escena como quedó, con la rana en rojo.
- `GameSnapshot` es lo único que cruza del motor a React. El Reproductor es el único dueño de la pausa.
- Mapeo:
  - `score` = suma de filas nuevas, bocas, bonus de tiempo y rondas.
  - `lives` = 3 al empezar y baja a 0 en la última muerte. Con el botón FIN se queda como esté.
  - `level` = ronda actual.

---

## Plan de implementación

Antes de empezar: releer `.claude/skills/add-game/integration-guide.md` y las guías de `node_modules/next/dist/docs/01-app/` sobre componentes cliente y Cache Components. Cargar las skills `supabase` y `supabase-postgres-best-practices` antes del paso de migración.

1. **Constantes y tipos.**
   - Crear `src/lib/games/frog-crossing/constants.ts` con los valores y tipos del modelo de datos.
   - Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
2. **Carriles.**
   - Crear `lanes.ts` con `buildLanes` (la tabla del nivel 1 y el multiplicador de velocidad con tope en el nivel 8), `updateLanes` (movimiento, bucle de 960 px y ciclo de inmersión de 3 s + 1,5 s con su desfase), `hitsVehicle`, `findSupport` y `drawLanes`.
   - Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
3. **Rana.**
   - Crear `frog.ts` con la rana en la salida, `requestJump` (límites del tablero y dirección pendiente), `update` con el salto de 0,12 s, el redondeo de x al aterrizar fuera del río, `carry`, `centerX` y el dibujo (patas durante el salto, rojo si está muerta).
   - Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
4. **Motor: bucle, movimiento y dibujo.**
   - Crear `frog-crossing-engine.ts` con `FrogCrossingEngine` y `createFrogCrossingEngine`, siguiendo las reglas de ciclo de vida de la guía:
     - Estado del modelo de datos y `KeyboardInput` con `GAME_KEY_CODES`.
     - Bucle con `requestAnimationFrame` idempotente.
     - En `playing`: leer las 8 teclas y pasarlas a `requestJump`, mover los carriles, avanzar la rana, arrastrarla con `findSupport` en el río y descontar el temporizador.
     - En pausa: descartar pulsaciones y no acumular tiempo.
     - Dibujo de zonas, bocas, barra del temporizador, carriles y rana.
     - `startNewGame()` reinicia todo (puntuación 0, 3 vidas, nivel 1, bocas vacías, carriles del nivel 1, temporizador de 60 s, rana en la salida, trayecto nuevo) y vuelve a enganchar el teclado. `finishGame()` y `destroy()` lo desenganchan.
   - Este paso todavía no aplica muertes, bocas ni puntos.
   - Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
5. **Motor: reglas.**
   - Añadir al motor:
     - Las cinco causas de muerte, la resta de vida, la fase `dying` de 1 s y la reaparición con el temporizador completo.
     - El fin de partida al llegar a 0 vidas.
     - Ocupar bocas, la ronda completada (nivel + 1, bocas vacías, `buildLanes(level)`, temporizador del nuevo nivel).
     - La puntuación de filas nuevas, bocas, bonus de tiempo y ronda.
   - Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
6. **Tarjeta del catálogo.**
   - Reescribir `shortDescription` y `longDescription` de `frog-crossing` en `GAMES` con los textos del modelo de datos. El resto de la entrada no cambia. (Tras el plan, a petición del usuario, se redibujó además `.cover-rana` en `globals.css`; ver Alcance.)
   - Hasta el paso 7 su Reproductor es la simulación.
   - Verificación: `/games` y `/games/frog-crossing` muestran los textos nuevos y `npm run build` pasa.
7. **Registro.**
   - Añadir `"frog-crossing": createFrogCrossingEngine` en `engine-registry.ts`.
   - Verificación: `/games/frog-crossing/play` se juega de verdad. `/games/asteroids/play`, `/games/block-stack/play`, `/games/wall-breaker/play`, `/games/fruit-snake/play` y `/games/block-fall/play` no cambian.
8. **Leaderboard.**
   - Aplicar con `apply_migration` (`enable_scores_for_frog_crossing`) el `update` del modelo de datos.
   - Guardar el mismo SQL en `supabase/migrations/<timestamp>_enable_scores_for_frog_crossing.sql`, con el timestamp de `list_migrations`.
   - Revisar `get_advisors` (seguridad y rendimiento).
   - Verificación: `public.games` tiene `frog-crossing` con `accepts_scores = true`, los ids coinciden con `GAMES` y una partida guardada con sesión aparece en `/games/frog-crossing`.

---

## Criterios de aceptación

Propios del juego:

- [ ] `/games/frog-crossing/play` arranca directamente:
  - Tablero de 20×15 celdas con las zonas diferenciadas: barra del temporizador, seto con 5 bocas vacías, río de 6 carriles, mediana, carretera de 5 carriles y salida.
  - La rana en la columna 10 de la fila 14.
  - Carriles moviéndose y la barra del temporizador llena.
  - HUD en 0 / 3 vidas / 01.
- [ ] Cada pulsación de flecha o WASD mueve la rana exactamente una celda (40 px) con un salto de 0,12 s. Mantener la tecla no repite el salto.
- [ ] La rana no sale por los bordes laterales ni baja de la fila de salida.
- [ ] Coches, camiones, troncos y tortugas se mueven en las direcciones y velocidades de la tabla y reaparecen por el lado opuesto conservando sus huecos.
- [ ] Los grupos de tortugas marcados se sumergen 1,5 s cada 4,5 s y se dibujan solo con su contorno mientras están bajo el agua.
- [ ] Sobre un tronco o unas tortugas visibles la rana se desplaza con ellos.
- [ ] La rana muere al tocar un vehículo, al caer al agua, cuando las tortugas que la sostienen se sumergen, al ser arrastrada fuera del tablero, al aterrizar en el seto o en una boca ocupada, y al agotarse el temporizador.
- [ ] Al morir, el HUD baja una vida en ese momento; la rana se ve en rojo durante 1 s y reaparece en la salida con el temporizador lleno. Las bocas ocupadas se conservan.
- [ ] Avanzar a una fila nueva del trayecto suma 10 puntos. Volver a una fila ya alcanzada en el mismo trayecto no suma.
- [ ] Ocupar una boca libre suma 50 puntos más `floor(segundos restantes) × 10`, y la boca muestra una rana sentada.
- [ ] Con la quinta boca se suman 200 puntos, el HUD pasa a nivel 02, las bocas se vacían, los carriles van un 15 % más rápido y el temporizador empieza en 55 s.
- [ ] La velocidad deja de subir a partir del nivel 8, y el temporizador no baja de 30 s (nivel 7 en adelante).
- [ ] Perder la tercera vida termina la partida: la escena se congela con la rana en rojo y el HUD muestra "—" en vidas.
- [ ] El canvas no dibuja puntuación, nivel, vidas, PAUSA ni GAME OVER, y no carga ninguna imagen.

Integración (comunes a todos los juegos reales):

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] Las teclas del juego (flechas y `KeyW`, `KeyA`, `KeyS`, `KeyD`) funcionan como se describe y la página no se desplaza al usarlas, ni siquiera con el botón PAUSA enfocado.
- [ ] El HUD muestra el username (o `INVITADO`), la puntuación, las vidas y el nivel reales, y se actualizan al cambiar.
- [ ] PAUSA, `P` y `Esc` detienen por completo el juego y muestran "EN PAUSA":
  - Carriles, rana y temporizador se congelan.
  - Las teclas pulsadas en pausa no hacen saltar a la rana al reanudar.
  - Al reanudar no hay saltos de posición.
- [ ] Perder la última vida abre el modal "FIN DEL JUEGO" con la puntuación real. El motor deja de procesar teclas y se puede escribir en el modal.
- [ ] El botón FIN abre el mismo modal con la puntuación actual.
- [ ] "JUGAR DE NUEVO" reinicia sin duplicar el bucle (los carriles van igual de rápido que en la primera partida):
  - Puntuación 0, 3 vidas y nivel 1.
  - Bocas vacías, carriles del nivel 1, temporizador de 60 s y la rana en la salida.
- [ ] Salir con SALIR, VOLVER AL VAULT o cambiando de ruta detiene el motor y quita los listeners. Al volver con Atrás, la partida es nueva, sin modal ni pausa heredados y con un solo motor.
- [ ] En desarrollo (React Strict Mode) solo corre un motor a la vez, y recargar con y sin sesión no produce advertencias de hidratación.
- [ ] El canvas se escala al marco CRT en escritorio y en ≤ 480 px sin barras de desplazamiento horizontal ni deformarse (4:3).
- [ ] Con sesión y puntuación > 0, "GUARDAR PUNTUACIÓN" crea una fila en `scores` con `game_id = 'frog-crossing'`. La marca aparece en `/games/frog-crossing` y en `/hall-of-fame?game=frog-crossing`.
- [ ] Sin sesión, el modal muestra "INICIA SESIÓN PARA GUARDAR TU PUNTUACIÓN".
- [ ] `public.games` contiene `frog-crossing` con `accepts_scores = true` y sus ids coinciden con `GAMES`. `supabase/migrations/` contiene el SQL aplicado y `get_advisors` no reporta problemas nuevos.
- [ ] `/games` muestra la tarjeta FROG CROSSING en su posición de siempre, con los textos nuevos y la portada `cover-rana` redibujada como el tablero del juego (bocas, río con troncos y tortugas, carretera con vehículos y dos ranas), sin cargar imágenes externas.
- [ ] `/games/asteroids/play`, `/games/block-stack/play`, `/games/wall-breaker/play` y `/games/fruit-snake/play` funcionan igual que antes, y los juegos sin motor mantienen la simulación.
- [ ] Ningún archivo nuevo usa `any` ni variables globales de módulo mutables.

---

## Decisiones tomadas y descartadas

- **Sí:** motor TypeScript sin React registrado en `engine-registry.ts`, con el HUD, la pausa y el modal del Reproductor (patrón de SPEC 05). **No:** el componente `FroggerGame.tsx` con callbacks, la play-page `app/games/frogger/play/page.tsx` ni el modal propio del borrador original, que no encajan con la plataforma.
- **Sí:** guardar con `saveScoreAction` y sesión, como todos los juegos (SPEC 06). **No:** nombre en `localStorage` (`av_player_name`) e inserción con `user_id = null`: RLS exige el usuario dueño de la fila.
- **Sí:** convertir la tarjeta simulada `frog-crossing`, conservando id, posición, título, categoría, acento y portada. Decisión del usuario. Su texto ya describía este juego y evita dos juegos de rana en el catálogo. **No:** tarjeta nueva. **No:** el título FROGGER, nombre de un juego comercial.
- **Sí:** redibujar `cover-rana` como el tablero del juego a media escala, con los colores de `classic`, igual que las portadas de los otros juegos reales (p. ej. `.cover-fruit-snake`). Decisión del usuario, tomada tras el plan; al principio se había decidido conservarla. Se mantiene el nombre de la clase para no tocar `GAMES`. **No:** la portada anterior (rayas cian y un círculo verde), que no representaba el juego real. **No:** renombrar la clase a `cover-frog-crossing`.
- **Sí:** canvas compartido de 800×600 con una rejilla de 20×15 celdas de 40 px que lo ocupa entero, con una fila extra para el temporizador. Decisión del usuario. **No:** 16×14 centrado (640×560). **No:** los 480×640 del borrador.
- **Sí:** temporizador por ronda de 60 s, −5 s por nivel, mínimo 30 s. Decisión del usuario. **No:** 15 s por ronda del borrador, que no alcanza para 5 bocas. **No:** 15 s por intento.
- **Sí:** el temporizador se reinicia al morir y las bocas ocupadas se conservan. Decisión del usuario. Evita cadenas de muertes por tiempo. **No:** que siga corriendo tras morir.
- **Sí:** velocidad ×1,15 por nivel con tope en el nivel 8 (×2,66). Decisión del usuario. **No:** crecimiento sin tope, que hace los carriles imposibles.
- **Sí:** fase `dying` de 1 s con la rana en rojo. Decisión del usuario. **No:** reaparición instantánea. **No:** partículas.
- **Sí:** flechas y WASD, de una pulsación, con una dirección pendiente durante el salto. Decisión del usuario. **No:** solo flechas. **No:** repetir el salto al mantener la tecla.
- **Sí:** velocidades en px/s (45–150 en el nivel 1) en lugar de px/cuadro. Las de la guía son independientes de la frecuencia de pantalla. **No:** los 1,5–4 px/cuadro del borrador, que a 60 Hz darían hasta 240 px/s y con el multiplicador superarían 600 px/s.
- **Sí:** +10 por fila nueva del trayecto, no de la ronda. Con "de la ronda" solo la primera rana de cada ronda sumaría puntos por avanzar. **Sí:** el resto de la puntuación del borrador (+50 boca, bonus `segundos × 10`, +200 ronda). Una ronda da como mucho unos 4.000 puntos, lejos del tope de 9.999.999.
- **Sí:** solo algunos grupos de tortugas se sumergen, con desfase. **No:** que se sumerjan todos a la vez, que haría el río infranqueable 1,5 s de cada 4,5 s.
- **Sí:** el choque con vehículos se comprueba en cada cuadro mientras la rana no salta, y el río al aterrizar y en cada cuadro posterior. Durante el salto la rana no es arrastrada ni atropellada. Mantiene el movimiento por celdas sencillo, como pedía el borrador.
- **Sí:** x continua en el río y redondeo al aterrizar en tierra. Sin eso la rana no podría bajarse de un tronco a la rejilla.
- **Sí:** reutilizar `shared/` (`CANVAS_WIDTH`, `CANVAS_HEIGHT`, `MAXIMUM_FRAME_SECONDS`, `KeyboardInput`). **No:** copiar código compartido.
- **Sí:** juego desde cero con los valores iniciales de balance fijados en esta spec. Se pueden reequilibrar en una spec posterior. **No:** dejarlos para la implementación.
- **Sí:** las skins las añade `skin-designer` tras el plan, en su propia spec. **No:** mezclarlas en este plan.
- **Sí:** fuera de alcance la mosca, el cocodrilo, las partículas y el sonido, como en el borrador.
- **Sí:** gamepad táctil con el registro compartido de SPEC 15 (`touch-controls-registry.ts`): arriba, abajo, izquierda y derecha envían `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`, sin botón de acción; cada toque es un salto. Decisión del usuario tras el plan, sin spec propia, para dejar el juego completo y jugable en móvil (mobile-porter lo detectó como pendiente). **No:** gestos de deslizar sobre el canvas.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| React Strict Mode o la página oculta de Next dejan dos bucles o listeners | `start()` idempotente y `destroy()` en la limpieza de `GameCanvas`, que desengancha `KeyboardInput`. Criterios explícitos. |
| Las flechas desplazan la página o activan el botón enfocado | Las 8 teclas en `GAME_KEY_CODES` con `preventDefault`; se verifica con PAUSA enfocado. |
| Al reanudar o volver a la pestaña los carriles saltan | Marca de tiempo reiniciada en pausa y tope `MAXIMUM_FRAME_SECONDS`. |
| Un carril queda sin huecos o sin soporte posible | La tabla fija huecos de al menos 3 celdas en la carretera y siempre deja entidades no sumergibles en los carriles de tortugas. |
| Errores de redondeo al bajar de un tronco dejan la rana entre celdas | x se redondea a la celda más cercana al aterrizar fuera del río. |
| Muertes injustas en el borde de una boca | La boca se decide por el centro de la rana, no por su borde. |
| `GAMES` y `public.games` se desincronizan | Migración en el mismo plan y criterio que compara ids. |

---

## Qué **no** entra en esta spec

- Las 4 skins (las hace `skin-designer` en su propia spec).
- Mosca, cocodrilo, partículas, power-ups y pantalla de ronda completada.
- Sonido.
- Mando, teclas configurables y nitidez en alta densidad.
- Los datos simulados de la Home.
- Cambios en `GameSnapshot`, `GamePlayer`, `GameCanvas`, `saveScoreAction` o el leaderboard.
- Pruebas automatizadas y azar determinista.

Cada uno de estos puntos, si se aborda, va en su propia spec.
