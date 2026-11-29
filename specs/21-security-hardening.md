# SPEC 21 — Endurecimiento de seguridad básico

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 06, SPEC 20
> **Date:** 2026-11-29
> **Objective:** Cerrar los puntos del checklist de seguridad básico: revocar la ejecución pública de `rls_auto_enable()`, exigir contraseñas fuertes también en el cliente, limitar registros por IP y enviar cabeceras de seguridad en todas las rutas.

---

## Por qué existe esta spec

El checklist local (`references/security/checklist.md`) y los advisors de Supabase marcan cinco puntos. Su estado al escribir esta spec:

- **RLS en `games` y `scores`:** ya está activo (migración `20261119034813_create_games_and_scores.sql`), igual que en `profiles`. Verificado en la base remota (`relrowsecurity = true` en las tres). Aquí solo se verifica.
- **Warnings 1 y 2 (`rls_auto_enable`):** `public.rls_auto_enable()` es la función `SECURITY DEFINER` del event trigger `ensure_rls` (lo creó Supabase para activar RLS automáticamente en tablas nuevas; no está en nuestras migraciones). Hoy `anon` y `authenticated` pueden ejecutarla vía `/rest/v1/rpc/rls_auto_enable`.
- **Contraseña mínima de 8:** el usuario ya la configuró en el panel de Supabase, junto con el requisito "minúsculas, mayúsculas, dígitos y símbolos". El formulario todavía no lo valida y su mensaje `weakPassword` dice "al menos 6 caracteres".
- **Warning 4 (leaked password protection):** requiere el plan Pro; el proyecto está en Free. Queda pospuesto.
- **Límite de signups por IP:** sigue en el valor por defecto (30 por 5 minutos).
- **Cabeceras de seguridad:** `next.config.ts` no define `headers()`.

---

## Alcance

**Dentro:**

- Migración `supabase/migrations/<timestamp>_revoke_rls_auto_enable_execute.sql`:
  - `revoke execute on function public.rls_auto_enable() from public, anon, authenticated;`
  - Dentro de un bloque `do` que primero comprueba que la función existe, porque no la crea ninguna migración nuestra.
  - El event trigger `ensure_rls` y el cuerpo de la función no se tocan.
- Nuevo `src/lib/password.ts` con las reglas de contraseña que reflejan el panel de Supabase:
  - `PASSWORD_RULES` (mínimo 8 caracteres).
  - `isStrongPassword(password)`: al menos 8 caracteres, una minúscula, una mayúscula, un dígito y un símbolo del conjunto que usa Supabase: `` !@#$%^&*()_+-=[]{};':"|<>?,./`~ ``.
- `src/components/auth-form.tsx`:
  - En la pestaña de registro, la validación local rechaza una contraseña que no cumpla `isStrongPassword` antes de llamar a Supabase.
  - La pestaña de inicio de sesión no valida fuerza (las cuentas antiguas con contraseñas de 6–7 caracteres siguen entrando).
  - Nuevo texto de `weakPassword`: "La contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas, números y símbolos." Se usa en la validación local y en el error `weak_password` del servidor.
- `next.config.ts`: `headers()` que aplica a `source: "/(.*)"`:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
- Pasos manuales del usuario en el panel de Supabase (Authentication):
  - Rate Limits → "Rate limit for sign-ups and sign-ins": 10 por 5 minutos por IP.
  - Comprobar que siguen guardados el mínimo de 8 caracteres y los requisitos de contraseña.
- Verificación de RLS en las tres tablas y de los advisors de seguridad.
- Actualizar `CLAUDE.md`: reglas de contraseña en `lib/password.ts` (línea **Auth**) y cabeceras de seguridad (línea de `next.config.ts`).
- Texto de la UI en español; código, nombres y comentarios en inglés.

**Fuera de alcance (para otras specs):**

- Leaked password protection (HaveIBeenPwned): requiere el plan Pro.
- Content-Security-Policy, `Strict-Transport-Security` y `Permissions-Policy`.
- CAPTCHA u otra protección anti-bot en el registro.
- Validar la fuerza de la contraseña en el inicio de sesión.
- Obligar a las cuentas antiguas con contraseñas débiles a cambiarla.
- Medidor visual de fuerza o lista de requisitos en vivo bajo el campo.
- Recuperación o cambio de contraseña.
- Pruebas automatizadas.

---

## Modelo de datos

No hay tablas, columnas ni vistas nuevas. Solo cambian los privilegios de una función existente (`public.rls_auto_enable()`).

Reglas de contraseña en el cliente:

```ts
// src/lib/password.ts
// Mirrors Supabase Auth: minimum length 8, lowercase + uppercase + digits + symbols.
export const PASSWORD_RULES = { minLength: 8 } as const;

export function isStrongPassword(password: string): boolean;
```

---

## Plan de implementación

Antes de empezar: cargar las skills `supabase` y `supabase-postgres-best-practices`; leer en `node_modules/next/dist/docs/` la guía de `headers` en `next.config`.

1. **Revocar `rls_auto_enable()`.** Aplicar la migración con `apply_migration` y guardar el mismo SQL en `supabase/migrations/`. Verificación: `has_function_privilege` devuelve `false` para `anon` y `authenticated`, y `get_advisors` (seguridad) ya no lista los warnings 1 y 2.
2. **Reglas de contraseña.** Crear `src/lib/password.ts` con `PASSWORD_RULES` e `isStrongPassword`. Verificación: `npx tsc --noEmit` pasa.
3. **Validación en el formulario.** En `auth-form.tsx`, validar con `isStrongPassword` solo en modo registro y actualizar el texto de `weakPassword`. Verificación: registrar con `abc12345` muestra el mensaje nuevo sin petición a Supabase.
4. **Cabeceras de seguridad.** Añadir `headers()` en `next.config.ts`. Verificación: `curl -I http://localhost:3000/` muestra las tres cabeceras.
5. **Configuración del panel (manual, usuario).** Fijar el rate limit de sign-ups y sign-ins en 10 por 5 minutos y confirmar los ajustes de contraseña. Verificación: el panel muestra los valores guardados.
6. **Documentación.** Actualizar `CLAUDE.md`. Ejecutar `npm run lint`, `npx tsc --noEmit` y `npm run build`.

---

## Criterios de aceptación

- [ ] `get_advisors` (seguridad) no lista `anon_security_definer_function_executable` ni `authenticated_security_definer_function_executable` para `rls_auto_enable`.
- [ ] `has_function_privilege('anon', 'public.rls_auto_enable()', 'execute')` y el mismo con `authenticated` devuelven `false`.
- [ ] Una tabla creada en `public` dentro de una transacción de prueba (con `rollback`) sale con `relrowsecurity = true` (el event trigger sigue funcionando).
- [ ] `relrowsecurity = true` en `public.profiles`, `public.games` y `public.scores`.
- [ ] El archivo de migración existe en `supabase/migrations/` y coincide con lo aplicado.
- [ ] En registro, `abc12345` muestra "La contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas, números y símbolos." y no se envía ninguna petición a Supabase.
- [ ] En registro, `Abc12!` (6 caracteres) muestra el mismo mensaje.
- [ ] En registro, `Abcdef1!` con correo y username válidos crea la cuenta.
- [ ] En inicio de sesión, una contraseña de 6 caracteres llega a Supabase (no aparece el mensaje de fuerza).
- [ ] `curl -I http://localhost:3000/` devuelve `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] `curl -I http://localhost:3000/games/asteroids/play` devuelve las mismas tres cabeceras.
- [ ] Con las cabeceras activas, un juego real carga, se juega y guarda la puntuación, y el login con Google o GitHub sigue funcionando.
- [ ] El panel de Supabase muestra 10 sign-ups/sign-ins por 5 minutos por IP.
- [ ] `CLAUDE.md` menciona `lib/password.ts` y las cabeceras de `next.config.ts`.
- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan sin errores.

---

## Decisiones tomadas y descartadas

- **Sí:** revocar `EXECUTE` en `rls_auto_enable()`. Elimina el endpoint `/rpc` y conserva el RLS automático en tablas futuras.
- **No:** borrar el event trigger y la función. Perderíamos una red de seguridad gratuita para tablas nuevas.
- **No:** mover la función a un schema no expuesto. Más trabajo para el mismo resultado que revocar.
- **Sí:** el bloque `do` comprueba que la función existe. No la crea ninguna migración nuestra, así que la migración no debe fallar en un entorno donde no exista.
- **Sí:** validar la fuerza solo en el registro. Validarla en el login bloquearía a cuentas antiguas creadas con el mínimo de 6.
- **Sí:** el mismo conjunto de símbolos que Supabase. Si el cliente aceptara otro símbolo (p. ej. `ñ`), el servidor rechazaría la contraseña igualmente.
- **Sí:** un único mensaje `weakPassword` para la validación local y el error `weak_password` del servidor. El jugador ve el mismo texto venga de donde venga.
- **Sí:** 10 por 5 minutos. Frena bots sin molestar a jugadores reales; el formulario ya tiene el mensaje `tooManyRequests`. Este límite de Supabase cuenta registros e inicios de sesión juntos.
- **No:** 5 por 5 minutos. Molestaría en pruebas o con varios jugadores tras la misma IP.
- **No (por ahora):** leaked password protection. Requiere el plan Pro; se activa en el panel si el proyecto sube de plan.
- **Sí:** solo las tres cabeceras del checklist. No rompen nada de lo existente.
- **No:** Content-Security-Policy. Exige nonces o listas de orígenes para Next.js, Supabase, OAuth y las fuentes; merece su propia spec.
- **Sí:** RLS solo se verifica. Ya está activo en las tres tablas desde SPEC 04 y SPEC 06.

---

## Riesgos identificados

| Riesgo | Mitigación |
| ------ | ---------- |
| Revocar `EXECUTE` impide que el event trigger `ensure_rls` funcione. | Postgres no comprueba `EXECUTE` al disparar un event trigger. Un criterio de aceptación lo comprueba con una tabla de prueba y `rollback`. |
| El conjunto de símbolos del cliente diverge del de Supabase en el futuro. | El servidor sigue siendo la fuente de verdad: su error `weak_password` muestra el mismo mensaje. |
| El límite de 10 por 5 minutos bloquea pruebas manuales o un aula tras una misma IP. | Es un ajuste del panel, reversible sin desplegar; el formulario ya muestra `tooManyRequests`. |
| `X-Frame-Options: DENY` rompe algo que se cargue en un iframe. | La app no se incrusta a sí misma; las ventanas de OAuth son redirecciones, no iframes. Un criterio verifica juegos y OAuth. |

---

## Qué **no** entra en esta spec

- Leaked password protection (plan Pro).
- Content-Security-Policy, HSTS y `Permissions-Policy`.
- CAPTCHA o protección anti-bot adicional.
- Validación de fuerza en el inicio de sesión o cambio forzado de contraseñas antiguas.
- Medidor de fuerza o requisitos en vivo bajo el campo.
- Recuperación o cambio de contraseña.
- Pruebas automatizadas.

Cada uno de esos puntos, si llega, va en su propia spec.
