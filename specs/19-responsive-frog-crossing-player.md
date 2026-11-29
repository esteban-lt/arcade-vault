# SPEC 19 — Responsive del player de Frog Crossing

> **Status:** Implementado
> **Depends on:** SPEC 15, SPEC 16, SPEC 17, SPEC 18
> **Date:** 2026-11-28
> **Objective:** Que `/games/frog-crossing/play` muestre el canvas completo dentro del viewport y tenga objetivos táctiles de al menos 44 px en laptop, tablet y celular, sin tocar el motor.

---

## Por qué existe esta spec

Auditoría en Chrome de `/games/frog-crossing/play` (juego recién añadido en SPEC 17, con skins de SPEC 18) en 1366×768, 768×1024, 1024×768, 390×844 y 844×390 (iframes del tamaño exacto). En Frog Crossing la rana sale de la fila de abajo del canvas: si esa fila queda bajo el pliegue, no se ve dónde arranca la partida, y las flechas no pueden desplazar la página porque el motor les hace `preventDefault`. El player es compartido (`components/game-player.tsx`, `.av-player` en `globals.css`), así que los arreglos benefician también a los demás juegos.

## Alcance

**Dentro:** `src/app/globals.css` (reglas del player en `@layer components`).
**Fuera:** motor y registros de `src/lib/games/**`, `game-player.tsx` (sin cambios de markup), textos.

## Hallazgos

| # | Ruta | Viewport | Problema | Causa | Arreglo |
| --- | --- | --- | --- | --- | --- |
| 1 | `/games/frog-crossing/play` | 1366×768, 1024×768 | El canvas mide 904×678 y empieza en y=217: su parte inferior (fila de salida de la rana) termina en y≈895, por debajo del pliegue | `.crt` ocupa todo el ancho de `.av-player` (1100 px) sin tope por altura | `.av-player { --player-chrome: 276px }` y `.crt { width: 100%; max-width: max(320px, calc((100dvh - var(--player-chrome)) * 4 / 3 + 48px)); margin-inline: auto }` (con fallback `100vh`) |
| 2 | `/games/frog-crossing/play` | 844×390 (sin táctil) | Canvas de 790×592 en un viewport de 390 px de alto: hay que desplazar tres pantallas | Igual que #1; el ajuste a la altura solo existía para `pointer: coarse` | En el bloque compacto (`max-width: 720px`, horizontal `max-height: 560px`) `--player-chrome: 176px` y `.crt { max-width: max(240px, calc((100dvh - var(--player-chrome)) * 4 / 3 + 16px)) }` |
| 3 | `/games/frog-crossing/play` | ≤1180 px y táctil | Botones de la barra (`PAUSA`, `FIN`, `SALIR`) a 41 px, `skin-select` a 38 px; en el player compacto bajan a 30–31 px. Botones del modal de fin (`JUGAR DE NUEVO`, `VOLVER AL VAULT`) a 41–42 px | Padding fijo sin alto mínimo (SPEC 16 dejó fuera el player) | Añadir `.hud-actions .btn`, `.hud-actions .skin-select` y `.modal .btn` al bloque `@media (max-width: 1180px), (pointer: coarse)` con `min-height: 44px`; en horizontal táctil `--player-chrome` pasa de 100 px a 116 px por la barra más alta |
| 4 | `/games/frog-crossing/play` | 390×844 | Desborde horizontal de ~2 px (`.av-player` 392 px) | En vertical `.hud-actions` es `nowrap` y el `<select>` aporta su ancho intrínseco (~139 px) al min-content, aunque tenga `min-width: 0` | En `@media (max-width: 720px) and (orientation: portrait)`: `.hud-actions .skin-select { width: 0 }` (sigue creciendo con `flex: 1 1 0`) |

Sin hallazgos en: navegación, HUD legible en todos los tamaños, pausa/reanudar, `skin-select` (4 opciones), modal de fin centrado y completo en 390×844 y 844×390, canvas siempre 4:3.

## Plan de implementación

1. Tope de altura del CRT en escritorio y tablet (`.av-player --player-chrome`, `.crt max-width` + `margin-inline: auto`).
2. Tope equivalente en el bloque del player compacto.
3. Objetivos táctiles de 44 px para la barra del player y el modal; `--player-chrome: 116px` en horizontal táctil.
4. `width: 0` del `skin-select` en vertical estrecho.

Cada paso deja la app funcionando.

## Criterios de aceptación

- Laptop 1366×768 y tablet 1024×768: el canvas entero (y el marco CRT) visible sin desplazar; relación 4:3.
- Tablet 768×1024 y celular 390×844: el canvas ocupa el ancho disponible como antes, `scrollWidth == clientWidth`.
- Celular 844×390 (sin táctil): canvas entero visible por debajo de la barra, sin desplazar.
- ≤1180 px: botones de la barra, `skin-select` y botones del modal con al menos 44 px de alto.
- Pantallas grandes (≥1080 px de alto): sin cambios visibles (el tope no actúa).

## Decisiones

- El usuario invocó al agente con la ruta, lo que cuenta como aprobación (Status: Aprobado, ahora Implementado).
- El arreglo va en el CSS compartido del player: el problema existe en todos los juegos, pero en Frog Crossing es crítico porque la rana empieza abajo. Se acepta que los demás juegos también muestren un CRT algo más pequeño en laptops de 768 px de alto.
- `--player-chrome` es una estimación fija (nav + barra + márgenes + marco) en lugar de medir con JS: no se toca `game-player.tsx`.
- El `max(320px, …)` / `max(240px, …)` evita que el canvas quede ilegible en ventanas muy bajas; en esos casos se vuelve a desplazar.
- No se añade el gamepad táctil: Frog Crossing no está en `src/lib/games/touch-controls-registry.ts` (SPEC 17 dejó los controles táctiles fuera) y ese archivo queda fuera del alcance de este agente.

## Riesgos

- **Sin gamepad, Frog Crossing no se puede jugar en móviles ni tablets táctiles.** Basta con añadir una entrada `"frog-crossing"` con `up/down/left/right` = `ArrowUp/ArrowDown/ArrowLeft/ArrowRight` y `action: null` en `touch-controls-registry.ts` (spec aparte).
- `pointer: coarse` y tacto real no se pueden emular en Chrome de escritorio: el ajuste horizontal táctil (116 px) hay que verificarlo en dispositivo.
- Error de consola en `/games/[id]/play`: "Next.js encountered URL data during prerendering" (`params` fuera de `<Suspense>` en `page.tsx`). No es de responsive y requiere una spec aparte.

## Qué no entra

Gamepad táctil de Frog Crossing, cambios en el motor o en los registros, el error de consola de `params`, cambios de copy.
