# mobile-porter — memoria

Auditorías responsive ya hechas. Viewports estándar: laptop 1366×768; tablet 768×1024 y 1024×768; celular 390×844 y 844×390.

| Fecha | Rutas | Viewports | Spec | Hallazgos | Estado |
| --- | --- | --- | --- | --- | --- |
| 2026-11-22 | `/`, `/games`, `/hall-of-fame`, `/about`, `/auth` | todos | `specs/16-responsive-pages.md` | desborde 35 px y cabecera encimada en salón a 390; objetivos táctiles <44 px en nav/chips/botones/auth | Implementado (sin commit, rama `spec-16-responsive-pages`) |
| 2026-11-28 | `/games/frog-crossing/play` | todos + 360×740 | `specs/19-responsive-frog-crossing-player.md` | canvas más alto que el viewport en 1366/1024×768 y 844×390 (rana sale abajo, invisible); botones de la barra y del modal <44 px; desborde 2 px a 390 por el `<select>` | Implementado (sin commit, rama `spec-17-frog-crossing-game`); gamepad táctil pendiente |

## Trucos de Chrome

- Chrome de escritorio no baja de ~500 px de ancho: tablet/celular se prueban con un iframe del tamaño exacto en una página del mismo origen (`javascript_tool`).
- `resize_window` no da el viewport pedido (escalado de Windows: 1366 pide → `innerWidth` 1680). Para laptop usar también el iframe de 1366×768.
- `resize_window` justo después de `tabs_create_mcp` sacó la pestaña del grupo y ya no se pudo cerrar: primero `navigate`, después `resize_window`, o no redimensionar.
- `pointer: coarse` y touch real no se pueden emular: marcar como "verificar en dispositivo". Aproximación: inyectar en el iframe un `<style>` con las reglas del bloque coarse y medir.
- `javascript_tool` bloquea salidas con `=` mezcladas con rutas (filtro "Cookie/query string"): devolver `JSON.stringify` de objetos.
- Si `screenshot` da timeout, la pestaña quedó congelada: cerrarla y abrir otra con `tabs_context_mcp {createIfEmpty:true}`.
- Auditoría automática: guardar `window.audit(w,h)` (crea el iframe, espera onload + 2.5 s, mide) y reutilizarla; comparar `documentElement.scrollWidth` vs `clientWidth` (el scrollbar resta ~10 px) y medir `getBoundingClientRect` de a/button/input/select; ignorar `.av-mobile-panel` (fuera de pantalla).
- El viewport visible de Chrome es ~1260×646: para capturas de iframes altos, `window.scrollTo` en la página exterior.
- Sin Python en el entorno: editar con Edit (sed sirve para cambios de una línea).

## Notas del player

- El player es compartido: arreglos en `.av-player`/`.crt` afectan a todos los juegos; revisar Asteroids como regresión.
- `--player-chrome` (estimación de alto alrededor del canvas) acota `.crt` por altura: 276 px base, 176 px compacto, 116 px horizontal táctil.
- Las flechas hacen `preventDefault` (`shared/keyboard-input.ts`): si el canvas no cabe en altura, el jugador no puede desplazar con teclado.

## Pendientes conocidos

- Error de consola `Date.now()` al prerenderizar en `/games` y `/hall-of-fame` (cacheComponents); no es responsive.
- Error de consola en `/games/[id]/play`: `params` fuera de `<Suspense>` ("URL data during prerendering"); no es responsive.
- Frog Crossing sin entrada en `src/lib/games/touch-controls-registry.ts`: sin gamepad no se puede jugar en táctil (fuera del alcance del agente).

## Preferencias del usuario

- Prefiere probar con Claude in Chrome en lugar de Playwright.
- No hace commits el agente.
- Desde `/spec-impl-game` pide quedarse en la rama del juego (no crear rama).
