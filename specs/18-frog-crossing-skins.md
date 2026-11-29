# SPEC 18 — Skins de FROG CROSSING

> **Status:** Implementado
> **Depends on:** SPEC 14, SPEC 17
> **Date:** 2026-11-28
> **Objective:** Ofrecer en FROG CROSSING las cuatro skins de la plataforma (`classic`, `neon`, `pixel-art` y `experimental`) elegibles desde el selector global del reproductor, sin tocar la jugabilidad.

---

## Por qué existe esta spec

FROG CROSSING (SPEC 17) dibuja con una sola apariencia: todos los colores están en `constants.ts` (zonas, bocas, barra del tiempo, vehículos, troncos, tortugas y rana), y el color de los coches de cada carril va dentro de `LANE_DEFINITIONS` y del tipo `Lane` (`color`). Esta spec reúne todo lo que se dibuja en un módulo de skins y añade tres apariencias nuevas. `classic` conserva exactamente los valores de hoy: por defecto no cambia nada.

Auditoría previa (2026-11-28):

1. No existe `skins.ts` ni ningún otro módulo de skins en `src/lib/games/frog-crossing/`.
2. No hay `classic`: los valores actuales están repartidos en `constants.ts`.
3. El motor no implementa `setSkin`, no hay `skin-selector.ts` ni `<select>` propio (correcto) y `frog-crossing` no está en `skin-registry.ts`.
4. Quedan fuera de skin 31 colores de dibujo en `constants.ts` (26 constantes de color + 5 `color` de carril). No hay `font`, `shadowBlur` ni colores escritos en el motor, `frog.ts` o `lanes.ts` (todos importan de `constants.ts`). El juego no dibuja texto (el HUD es de React), así que las skins no definen fuente.

No hay `retro` que eliminar.

---

## Alcance

**Dentro:**

- `skins.ts`: `FrogCrossingSkin` y las cuatro skins; reexporta `SkinId`, `SKIN_IDS`, `DEFAULT_SKIN_ID` e `isSkinId` de `../shared/skins` y usa `SKIN_LABELS` y `SKIN_BASE_TOKENS`.
- `skin-draw.ts`: rectángulos, elipses, discos, anillos y patas según la skin (plano, contorno con brillo, bloques, halo térmico) y la retícula de `experimental`.
- `constants.ts` conserva solo constantes de jugabilidad y disposición. El `color` de los carriles se sustituye por un rol `vehicleColorRole` (`"slow-car" | "medium-car" | "fast-car" | "truck"`), y cada skin da el color de cada rol.
- `lanes.ts` y `frog.ts` dibujan con la skin (`drawLanes(context, lanes, skin)`, `frog.draw(context, skin)`, `drawFrogFigure(context, skin, ...)`).
- `frog-crossing-engine.ts`: guarda `skinId` (empieza en `DEFAULT_SKIN_ID`), implementa `setSkin(skinId)` y dibuja con `SKINS[this.skinId]`. No crea DOM ni lee `localStorage`.
- `src/lib/games/skin-registry.ts`: se añade el id `frog-crossing`.

**Fuera de alcance:**

- Cambios en puntuación, vidas, nivel, tiempos, velocidades, colisiones, `GameSnapshot`, leaderboard, pausa o controles.
- Cambios en `GamePlayer`, `GameCanvas`, `game-engine.ts`, `engine-registry.ts`, `shared/`, `globals.css`, `GAMES`, Supabase y otros juegos.
- La portada `.cover-rana` (no cambia con la skin).
- Sonido, imágenes, fuentes nuevas y pruebas automatizadas.

---

## Modelo de datos

```ts
// src/lib/games/frog-crossing/constants.ts
export type VehicleColorRole = "slow-car" | "medium-car" | "fast-car" | "truck";
// Lane y LaneDefinition: `color: string` se sustituye por
//   vehicleColorRole: VehicleColorRole | null; // null en los carriles del río

// src/lib/games/frog-crossing/skins.ts
export { DEFAULT_SKIN_ID, isSkinId, SKIN_IDS, type SkinId } from "../shared/skins";

export type BodyStyle = "flat" | "outline";

export type HeatStyle = {            // halo térmico de experimental
  haloSpreadPixels: number;          // el halo sobresale del cuerpo
  haloAlpha: number;
};

export type ReticleStyle = {         // esquinas de enfoque alrededor de la rana
  color: string;
  lineWidthPixels: number;
  armPixels: number;
  marginPixels: number;              // separación respecto de la casilla de 40 px
};

export type FrogCrossingSkin = {
  id: SkinId;
  label: string;
  // zonas
  roadColor: string;                 // también fondo de todo el canvas
  timerZoneColor: string;
  hedgeColor: string;
  bayColor: string;
  bayBorderColor: string;
  bayBorderWidthPixels: number;
  riverColor: string;
  safeZoneColor: string;
  laneDashColor: string;
  // barra del tiempo
  timerHighColor: string;            // > 50 %
  timerMediumColor: string;          // > 25 %
  timerLowColor: string;
  // obstáculos (carretera)
  vehicleColors: Readonly<Record<VehicleColorRole, string>>;
  truckCabColor: string;
  wheelColor: string;
  // soportes (río)
  logColor: string;
  logStripeColor: string;
  turtleColor: string;
  turtleShellColor: string;
  turtleSubmergedStrokeColor: string;
  // jugador
  frogColor: string;
  frogDeadColor: string;
  frogEyeColor: string;
  frogPupilColor: string;
  // estilo
  bodyStyle: BodyStyle;              // cuerpos de vehículos, troncos, tortugas y rana
  outlineWidthPixels: number;        // outline
  outlineFillAlpha: number;          // outline: relleno translúcido
  glowBlurPixels: number;            // shadowBlur de cuerpos, bocas y barra; 0 = sin brillo
  isPixelated: boolean;              // imageSmoothingEnabled = false, formas en bloques
  pixelSizePixels: number;           // lado del bloque (divide los 40 px de la casilla)
  pixelHighlightColor: string | null; // banda superior de vehículos y troncos en pixel-art
  pixelShadeColor: string | null;    // banda inferior
  heat: HeatStyle | null;
  reticle: ReticleStyle | null;
};

export const SKINS: Readonly<Record<SkinId, FrogCrossingSkin>>;
```

Valores:

| Campo | classic | neon | pixel-art | experimental |
| --- | --- | --- | --- | --- |
| `label` | Clásico | Neón | Pixel art | Experimental |
| `roadColor` | `#111` | `#05020d` (`SKIN_BASE_TOKENS.neon`) | `#14122b` (`SKIN_BASE_TOKENS["pixel-art"]`) | `#1c0a33` |
| `timerZoneColor` | `#000` | `#000000` | `#0b0a1a` | `#08020f` |
| `hedgeColor` | `#0f3d1a` | `#06240f` | `#1e4d2b` | `#2b0b4f` |
| `bayColor` | `#0a2a4a` | `#020a1f` | `#1d2b53` | `#04103f` |
| `bayBorderColor` | `#d4a017` | `#f5ff00` | `#ffd23f` | `#ff6a00` |
| `bayBorderWidthPixels` | 2 | 2 | 4 | 2 |
| `riverColor` | `#0a2a4a` | `#020a1f` | `#1d2b53` | `#04103f` |
| `safeZoneColor` | `#1f3a1f` | `#0d0624` | `#2a3d2f` | `#3a0f5c` |
| `laneDashColor` | `rgba(255,255,255,0.15)` | `rgba(0,245,255,0.30)` | `#3c3a5e` | `rgba(180,140,255,0.20)` |
| `timerHighColor` | `#39d353` | `#39ff14` | `#5be37d` | `#fff3b0` |
| `timerMediumColor` | `#f0d040` | `#f5ff00` | `#ffd23f` | `#ffb000` |
| `timerLowColor` | `#e04848` | `#ff006e` | `#ff5964` | `#ff2d55` |
| `vehicleColors` slow-car (fila 13) | `#f0d040` | `#f5ff00` | `#ffd23f` | `#ffd000` |
| medium-car (fila 12) | `#e04848` | `#ff006e` | `#ff5964` | `#ff6a00` |
| fast-car (fila 10) | `#4a8cf0` | `#00f5ff` | `#41d6f5` | `#ff2d55` |
| truck (filas 11 y 9) | `#b0b0b0` | `#d400ff` | `#c2c3c7` | `#ff8c1a` |
| `truckCabColor` | `#e0e0e0` | `#ffffff` | `#f4f4f4` | `#fff3b0` |
| `wheelColor` | `#000` | `#c8c8ff` | `#0b0a1a` | `#fff3b0` |
| `logColor` | `#8b5a2b` | `#ff8a00` | `#c98a4b` | `#7a2a8c` |
| `logStripeColor` | `#6b4220` | `#ffb347` | `#8a5a2e` | `#5a1a6e` |
| `turtleColor` | `#2fa05a` | `#00f5ff` | `#b45cff` | `#c2187a` |
| `turtleShellColor` | `#1f7a40` | `#00a8b0` | `#7d3cc0` | `#8a0f5a` |
| `turtleSubmergedStrokeColor` | `rgba(47,160,90,0.35)` | `rgba(0,245,255,0.35)` | `rgba(180,92,255,0.40)` | `rgba(194,24,122,0.40)` |
| `frogColor` | `#39d353` | `#39ff14` | `#5be37d` | `#ffffff` |
| `frogDeadColor` | `#e04848` | `#ff006e` | `#ff5964` | `#4a2bd1` |
| `frogEyeColor` | `#fff` | `#ffffff` | `#f4f4f4` | `#ffd000` |
| `frogPupilColor` | `#000` | `#05020d` | `#0b0a1a` | `#1c0a33` |
| `bodyStyle` | flat | outline | flat | flat |
| `outlineWidthPixels` | 0 | 2 | 0 | 0 |
| `outlineFillAlpha` | 1 | 0.25 | 1 | 1 |
| `glowBlurPixels` | 0 | 12 (`SKIN_BASE_TOKENS.neon`) | 0 | 0 |
| `isPixelated` | false | false | true | false |
| `pixelSizePixels` | 1 | 1 | 4 | 1 |
| `pixelHighlightColor` | `null` | `null` | `rgba(255,255,255,0.35)` | `null` |
| `pixelShadeColor` | `null` | `null` | `rgba(0,0,0,0.30)` | `null` |
| `heat` | `null` | `null` | `null` | `{ haloSpreadPixels: 5, haloAlpha: 0.3 }` |
| `reticle` | `null` | `null` | `null` | `{ color: "rgba(255,255,255,0.75)", lineWidthPixels: 2, armPixels: 8, marginPixels: 2 }` |

Selección de skin: la hace el selector global del reproductor (SPEC 14). El motor implementa `setSkin(skinId)`, arranca con `DEFAULT_SKIN_ID` (`classic`), nunca lee `localStorage` y no crea DOM. La persistencia (clave `arcade-vault:skin:frog-crossing`) es de la infraestructura compartida. El id `frog-crossing` se añade a `skin-registry.ts`.

---

## Disposición del dibujo

La rejilla (20×15 casillas de 40 px), las zonas, las medidas de vehículos, troncos, tortugas y rana, y el orden de dibujo (zonas, bocas con ranas, barra del tiempo, carriles, rana) no cambian.

- **classic:** idéntico al de hoy, píxel a píxel.
- **neon:** fondo casi negro y zonas oscuras con matiz (seto verde, río azul, zona segura violeta). Vehículos, troncos, tortugas y rana en contorno de 2 px con relleno al 25 % y `shadowBlur` 12 del mismo color. Detalles (ruedas, cabina, vetas, caparazón, ojos) rellenos planos sin brillo. Bocas con borde amarillo brillante y barra del tiempo con brillo. Coches amarillo, magenta y cian; camiones violeta; troncos naranja; tortugas cian; rana verde (magenta al morir).
- **pixel-art:** `imageSmoothingEnabled = false`. Todo se dibuja en bloques de 4 px alineados a la rejilla (coordenadas enteras): rectángulos ajustados a múltiplos de 4, elipses y discos como los bloques cuyo centro cae dentro de la figura (al menos un bloque), anillo de tortuga sumergida como los bloques a menos de 4 px del borde, patas como bloques a lo largo de la diagonal. Vehículos y troncos llevan banda clara de 4 px arriba y oscura abajo. Borde de bocas de 4 px. Sin brillo y sin texto, así que no hace falta `Press Start 2P`.
- **experimental (cámara térmica):** el tablero se ve como en falso color de una cámara térmica: frío en violetas y azules profundos (río `#04103f`, carretera `#1c0a33`), tibio en púrpura y magenta (troncos, tortugas), caliente en naranja, amarillo y blanco (vehículos, cabinas, rana). Cada cuerpo lleva un halo del mismo color al 30 % que sobresale 5 px (un rectángulo o elipse más grande, sin `shadowBlur`). La rana es lo más caliente (blanco, ojos amarillos) y lleva una retícula de enfoque (cuatro esquinas en L de 8 px, 2 px de grosor) alrededor de su casilla; al morir se "enfría" a azul `#4a2bd1`. Las ranas ya colocadas en las bocas no llevan retícula.
- **Contraste:** en las 4 skins la rana, los obstáculos (carretera) y los soportes (río) se distinguen por color y forma; la rana muerta se distingue de la viva; los tres tramos de la barra del tiempo se distinguen entre sí.

---

## Plan de implementación

1. **Módulo de skins.** Crear `skins.ts` con los tipos y las cuatro skins, y añadir `VehicleColorRole` en `constants.ts`. Nadie lo usa aún; la app sigue igual.
2. **Dibujo con skin.** Crear `skin-draw.ts`; `lanes.ts`, `frog.ts` y el motor dibujan con `SKINS[DEFAULT_SKIN_ID]`; `Lane.color` pasa a `vehicleColorRole` y se quitan de `constants.ts` todas las constantes de color. `classic` se ve igual.
3. **Skin global.** El motor implementa `setSkin(skinId)` (solo asigna: el bucle redibuja cada cuadro, también en pausa y tras el fin de partida) y se añade `frog-crossing` a `skin-registry.ts`. El selector aparece en la barra del reproductor.

---

## Criterios de aceptación

- [ ] Con `localStorage` vacío, `/games/frog-crossing/play` se ve idéntico a antes.
- [ ] La barra del reproductor muestra el selector con "Clásico", "Neón", "Pixel art", "Experimental".
- [ ] Cambiar de skin jugando y en pausa repinta al instante sin reiniciar; puntuación, vidas, nivel, tiempo y posición de la rana no cambian.
- [ ] Tras elegir una skin, flechas y WASD siguen moviendo la rana; `P` y `Esc` siguen pausando.
- [ ] La skin elegida se conserva al recargar y al "JUGAR DE NUEVO".
- [ ] `pixel-art` no muestra suavizado y todo está hecho de bloques de 4 px; `neon` brilla; `experimental` muestra la paleta térmica, halos y la retícula sobre la rana.
- [ ] No queda color, fuente ni estilo de dibujo fuera de `skins.ts` en la carpeta del juego.
- [ ] `npx tsc --noEmit` y `npm run lint` sin errores propios.
- [ ] Solo cambian `src/lib/games/frog-crossing/`, `skin-registry.ts` (una línea), esta spec y la memoria del agente.

---

## Decisiones tomadas y descartadas

- **Sí:** la spec queda `Aprobado` (y luego `Implementado`) porque el usuario invocó a `skin-designer` para este juego tras implementar SPEC 17; esa invocación es la aprobación.
- **Sí:** `classic` conserva exactamente los valores de SPEC 17 (incluidos `#000`, `#fff`, `#111` abreviados). **No:** retocarlos.
- **Sí:** el `color` de cada carril sale de `LANE_DEFINITIONS` y del tipo `Lane` y se sustituye por un rol (`slow-car`, `medium-car`, `fast-car`, `truck`) cuyo color da la skin. Es un cambio de forma del modelo de SPEC 17, no de jugabilidad. **No:** dejar colores en los datos de carril (incumpliría "ningún color fuera de la skin").
- **Sí:** paletas de `neon` y `pixel-art` reutilizadas de la plataforma (`#00f5ff`, `#f5ff00`, `#ff006e`, `#d400ff`, `#39ff14`, `#ff8a00`; `#14122b`, `#41d6f5`, `#ffd23f`, `#ff5964`, `#b45cff`, `#5be37d`, `#c98a4b`). En `neon` y `pixel-art` las tortugas no son verdes (cian y violeta) para no confundirse con la rana.
- **Sí:** `neon` con cuerpos en contorno y relleno translúcido, como los bloques de wall-breaker. **No:** brillo en ruedas, ojos y vetas (unas 150 llamadas más con `shadowBlur` sin ganar legibilidad).
- **Sí:** `experimental` = **cámara térmica** (falso color por calor, halos y retícula de enfoque sobre la rana). Es único: los otros juegos usan cristal holográfico (block-stack), plano técnico (asteroids), atardecer synthwave (wall-breaker) y recortes de papel (fruit-snake). Tiene sentido en este juego: el peligro (vehículos) es "caliente", el río "frío", y la retícula señala siempre al jugador. Es barato: halos como una figura más grande con `globalAlpha`, sin `shadowBlur` ni gradientes. **No:** mapa topográfico (demasiado cercano al plano técnico de asteroids), acuarela (manchas costosas y bordes poco legibles), noche con faros (sería otra variante de brillo, como `neon`), bordado en punto de cruz (demasiado parecido a `pixel-art`).
- **Sí:** sin fuente en las skins, porque el juego no dibuja texto. **No:** añadir `fontFamily` sin uso.
- **Sí:** `setSkin` solo asigna la skin: el bucle de SPEC 17 dibuja cada cuadro, también en pausa y tras el fin de partida. **No:** redibujo extra.
- **Sí:** selector, persistencia y lectura del valor guardado los hace la infraestructura global de SPEC 14. **No:** `<select>` propio, `skin-selector.ts` ni acceso a `localStorage` desde el juego. No se asignan teclas (ni `P` ni `Escape`).
- **Sí:** trabajo en la rama actual `spec-17-frog-crossing-game`, sin crear ni cambiar ramas, por indicación del usuario; sin commits.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| `shadowBlur` en `neon` sobre unas 50 figuras por cuadro | Solo los cuerpos llevan brillo, un `save/restore` por figura; asteroids y wall-breaker usan cantidades parecidas sin problemas. |
| Bloques de 4 px en `pixel-art` dejan pupilas y ruedas diminutas | Cada disco dibuja al menos un bloque en su centro ajustado; la rana se reconoce por silueta y color. |
| La rana blanca de `experimental` se confunde con la cabina caliente del camión | Forma distinta (elipse con ojos frente a rectángulo), zona distinta en el río y retícula de enfoque siempre alrededor de la rana. |
| Ajustar a bloques mueve 1–3 px la posición dibujada en `pixel-art` | Solo afecta al dibujo; colisiones y apoyo usan las posiciones reales. |
| Romper `classic` al pasar por los helpers | Con `bodyStyle: "flat"`, sin halo, sin brillo y sin bloques, los helpers emiten las mismas llamadas de canvas que SPEC 17 (círculos con `arc`, patas con la misma rotación). |

---

## Qué **no** entra en esta spec

- Cambios de jugabilidad, puntuación, `GameSnapshot` o leaderboard.
- Skins de otros juegos.
- Imágenes, sonido o fuentes nuevas.
- Reestilizar el HUD de React, el marco CRT, la portada `.cover-rana` o los modales.
- Pruebas automatizadas.

Cada uno de estos puntos, si se aborda, va en su propia spec.
