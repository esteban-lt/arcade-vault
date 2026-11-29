# SPEC 20 — Inicio de sesión con Google y GitHub

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 06
> **Date:** 2026-11-28
> **Objective:** Activar los botones GOOGLE y GITHUB de `/auth` con OAuth de Supabase, de modo que un jugador nuevo obtenga un perfil con username autogenerado y uno existente con el mismo correo conserve su cuenta.

---

## Por qué existe esta spec

SPEC 04 dejó los botones sociales de `components/auth-form.tsx` sin función. El obstáculo no es el botón sino el trigger `public.handle_new_user`: inserta en `profiles` el `username` de `raw_user_meta_data`, y un alta por OAuth no trae ese campo. Con el trigger actual, el primer login con Google o GitHub violaría el `NOT NULL`/`CHECK` de `profiles.username` y Supabase rechazaría el alta. Esta spec resuelve primero el perfil y después conecta los botones.

---

## Alcance

**Dentro:**

- Migración que reemplaza `public.handle_new_user()`:
  - Si los metadatos traen `username` (alta con correo y contraseña), se comporta como hoy: lo inserta tal cual y un username ocupado sigue haciendo fallar el alta.
  - Si no lo traen (alta por OAuth), deriva un username de los datos del proveedor, lo limpia, y resuelve colisiones con un sufijo numérico creciente.
  - Nunca usa el correo ni su parte local para derivar el username.
- Ruta `src/app/auth/callback/route.ts` (GET) que canjea el `code` por la sesión (PKCE) y redirige a `/games`, o a `/auth?error=oauth` si falla.
- `components/auth-form.tsx`:
  - Los botones GOOGLE y GITHUB llaman a `signInWithOAuth` con `redirectTo` = `<origen actual>/auth/callback`.
  - Al pulsar uno, todo el formulario (pestañas, campos, envío, invitado y ambos botones sociales) queda deshabilitado y el botón pulsado muestra `CONECTANDO…` hasta salir hacia el proveedor.
  - Si `signInWithOAuth` devuelve error, se rehabilita el formulario y se muestra el mensaje en `.form-error`.
  - Con `?error=oauth` en la URL, el formulario muestra en `.form-error`: "No se pudo iniciar sesión con Google o GitHub. Inténtalo de nuevo."
- `src/app/auth/page.tsx`: envolver `<AuthForm />` en `<Suspense>` si leer `searchParams` lo exige con `cacheComponents`.
- Vinculación automática de identidades de Supabase: entrar con Google o GitHub usando el correo de una cuenta existente añade la identidad a ese usuario (mismo `auth.users.id`, mismo perfil y puntuaciones).
- Pasos manuales del usuario (paneles externos, documentados en el plan): OAuth App de GitHub, cliente OAuth de Google Cloud, activar ambos proveedores en Supabase y registrar `http://localhost:3000/auth/callback` en Redirect URLs.
- Actualizar la línea **Auth** de `CLAUDE.md` con la ruta de callback y la regla del username autogenerado.
- Texto de la UI en español; código, nombres y comentarios en inglés.

**Fuera de alcance (para otras specs):**

- Cambiar el username (ni el autogenerado ni el elegido).
- Pantalla para elegir username tras el primer login OAuth.
- UI para vincular o desvincular proveedores desde una cuenta.
- Volver a la página de origen tras el login (parámetro `next`).
- Producción y la IP LAN de `allowedDevOrigins` como Redirect URLs (solo configuración; el código ya usa el origen de la petición).
- Otros proveedores (Discord, Apple…), magic link, confirmación de correo, recuperación de contraseña.
- Logos oficiales de marca en los botones.
- Pruebas automatizadas.

---

## Modelo de datos

No hay tablas ni columnas nuevas. Cambia solo la función del trigger existente (`on_auth_user_created` no se toca).

```sql
-- supabase/migrations/<timestamp>_generate_username_for_oauth_users.sql
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  requested_username text := new.raw_user_meta_data ->> 'username';
  base_username text;
  candidate text;
  suffix integer := 1;
begin
  -- Email sign-up: keep the current behavior (a taken username fails the sign-up).
  if requested_username is not null then
    insert into public.profiles (id, username) values (new.id, requested_username);
    return new;
  end if;

  -- OAuth sign-up: GitHub handle, then Google full name; never the email.
  base_username := coalesce(
    new.raw_user_meta_data ->> 'user_name',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    ''
  );
  -- Sanitize: accents → ASCII, spaces/dots/hyphens → "_", drop the rest,
  -- collapse "__", trim "_" at both ends, cut to 20; shorter than 3 → 'player'.
  -- (exact expressions decided during implementation)

  candidate := base_username;
  loop
    begin
      insert into public.profiles (id, username) values (new.id, candidate);
      return new;
    exception when unique_violation then
      suffix := suffix + 1;
      candidate := left(base_username, 20 - length('_' || suffix)) || '_' || suffix;
    end;
  end loop;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
```

Ejemplos de la regla de derivación:

| Proveedor | Metadato | Username |
| --- | --- | --- |
| GitHub | `user_name = "neon-fox"` | `neon_fox` |
| GitHub | `user_name = "neon-fox"`, `neon_fox` ya existe | `neon_fox_2` |
| Google | `full_name = "José Pérez"` | `Jose_Perez` |
| Google | `full_name = "李"` (sin caracteres válidos) | `player` (o `player_2`, `player_3`…) |
| Google | `full_name` de 30 caracteres | primeros 20 caracteres limpios |

Convenciones:

- La unicidad sigue siendo la del índice `profiles_username_lower_key` (`lower(username)`): el bucle reintenta ante `unique_violation`, así que dos altas simultáneas con la misma base no se bloquean.
- El sufijo recorta la base para que el total no pase de 20 (`left(base, 20 - length('_' || n))`), así el `CHECK` `^[A-Za-z0-9_]{3,20}$` se cumple siempre.
- Una identidad vinculada a un usuario existente no inserta en `auth.users`, así que el trigger no corre y el perfil no cambia.
- Los secretos de Google y GitHub viven solo en el panel de Supabase: no entran en `.env`, `.env.example` ni en el repositorio.

---

## Plan de implementación

Antes de empezar: cargar las skills `supabase` y `supabase-postgres-best-practices`; leer en `node_modules/next/dist/docs/01-app/` las guías de Route Handlers, `searchParams`/`useSearchParams` y Cache Components; confirmar en la documentación de Supabase (MCP `search_docs`) el flujo PKCE con `@supabase/ssr` y la vinculación automática de identidades.

1. **Configuración externa (manual, usuario).**
   - GitHub → Settings → Developer settings → OAuth Apps: Homepage `http://localhost:3000`, Authorization callback URL `https://<proyecto>.supabase.co/auth/v1/callback` (URL de `get_project_url`).
   - Google Cloud Console → Credenciales → ID de cliente OAuth (aplicación web): origen JavaScript `http://localhost:3000`, URI de redirección `https://<proyecto>.supabase.co/auth/v1/callback`; pantalla de consentimiento en modo prueba con el correo del usuario como tester.
   - Supabase → Authentication → Providers: activar GitHub y Google con su Client ID y Secret.
   - Supabase → Authentication → URL Configuration: Site URL `http://localhost:3000` y Redirect URLs `http://localhost:3000/auth/callback`.
   - Verificación: ambos proveedores aparecen activados en el panel.
2. **Migración del trigger.** Aplicar con `apply_migration` y guardar el mismo SQL en `supabase/migrations/`. Revisar `get_advisors` (seguridad). Verificación: `get_advisors` no reporta `search_path` mutable ni ejecución pública de `handle_new_user`, y un registro con correo y contraseña sigue funcionando igual que antes.
3. **Ruta de callback.** Crear `src/app/auth/callback/route.ts`: leer `code` (y `error` del proveedor), `exchangeCodeForSession` con el cliente de `lib/supabase/server.ts`, redirigir con el origen de la petición. Verificación: `GET /auth/callback` sin `code` redirige a `/auth?error=oauth`; `npx tsc --noEmit` pasa.
4. **Mensaje de error en `/auth`.** Leer `error=oauth` de la URL en `AuthForm` y mostrarlo en `.form-error`; añadir `<Suspense>` en `app/auth/page.tsx` si hace falta. El mensaje se borra al cambiar de pestaña o al enviar. Verificación: `/auth?error=oauth` muestra el mensaje y `/auth` no.
5. **Botones sociales.** Conectar GOOGLE y GITHUB a `signInWithOAuth` con el estado `CONECTANDO…` y el formulario deshabilitado. Verificación: el login de punta a punta funciona con ambos proveedores en `localhost:3000`.
6. **Documentación.** Actualizar la línea **Auth** de `CLAUDE.md`. Ejecutar `npm run lint`, `npx tsc --noEmit` y `npm run build`.

---

## Criterios de aceptación

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] `supabase/migrations/` contiene el SQL aplicado y `get_advisors` no reporta problemas de seguridad sobre `handle_new_user`.
- [ ] Crear una cuenta con correo, contraseña y username `neon_fox` funciona igual que antes; repetir con `NEON_FOX` y otro correo sigue mostrando "Ese usuario ya está en uso. Elige otro."
- [ ] Pulsar GITHUB con una cuenta de GitHub nueva para el vault lleva a GitHub, vuelve a `/games` con sesión iniciada y el Nav muestra el handle de GitHub limpio y en mayúsculas.
- [ ] Pulsar GOOGLE con una cuenta de Google nueva para el vault vuelve a `/games` con sesión iniciada y crea una fila en `profiles` con un username derivado del nombre que cumple `^[A-Za-z0-9_]{3,20}$`.
- [ ] Ningún username autogenerado contiene el correo ni su parte local.
- [ ] Si el username derivado ya existe en `profiles` (sin distinguir mayúsculas), el nuevo perfil recibe `_2` (o el primer sufijo libre) y el total no supera 20 caracteres.
- [ ] Entrar con Google o GitHub usando el correo de una cuenta creada con contraseña inicia sesión en ese mismo usuario: `auth.users` no gana filas, `auth.identities` gana una, y el Nav muestra el username original.
- [ ] Tras pulsar un botón social, todo el formulario está deshabilitado y ese botón muestra `CONECTANDO…`.
- [ ] Cancelar en la pantalla de consentimiento del proveedor vuelve a `/auth` con el mensaje "No se pudo iniciar sesión con Google o GitHub. Inténtalo de nuevo." y el formulario usable.
- [ ] `GET /auth/callback` sin `code` o con un `code` inválido redirige a `/auth?error=oauth`.
- [ ] La sesión iniciada por OAuth persiste al recargar y "Cerrar sesión" la cierra como con correo.
- [ ] Un jugador que entró por OAuth puede guardar una puntuación y aparece con su username en el ranking de `/games/[id]`.
- [ ] Ningún Client ID ni Secret de Google o GitHub aparece en el repositorio, en `.env.example` ni en `.next/static`.
- [ ] Recargar `/auth` y `/auth?error=oauth` no produce advertencias de hidratación en la consola.
- [ ] Ninguna otra pantalla cambia visualmente.

---

## Decisiones tomadas y descartadas

- **Sí:** username autogenerado en el trigger. Decisión del usuario; sin pantallas nuevas y el perfil se crea atómicamente con el alta. **No:** pantalla de elegir username, que obliga a perfiles sin username y a bloquear las puntuaciones hasta elegirlo. **No:** hacerlo editable en esta spec; cambio de username sigue fuera como en SPEC 04.
- **Sí:** derivar del handle de GitHub (`user_name`) y luego del nombre de Google (`full_name`/`name`), con `player` como último recurso. Decisión del usuario. **No:** la parte local del correo, que expondría datos privados en el Salón de la Fama. **No:** `player_` + aleatorio para todos, que hace irreconocibles los nombres.
- **Sí:** sufijo numérico creciente (`_2`, `_3`…) recortando la base. Decisión del usuario; predecible y legible. **No:** sufijo aleatorio de 4 dígitos.
- **Sí:** reintentar ante `unique_violation` dentro del trigger. Es seguro ante altas simultáneas. **No:** comprobar con `select` antes de insertar, que deja una condición de carrera.
- **Sí:** el alta con correo y contraseña conserva su comportamiento (username ocupado = error). El usuario eligió ese nombre a propósito y merece saber que está ocupado. **No:** aplicarle también el sufijo automático.
- **Sí:** vinculación automática de identidades por correo (por defecto en Supabase). Decisión del usuario; conserva perfil y puntuaciones. **No:** cuentas separadas, que duplicarían jugadores. **No:** UI de vincular/desvincular.
- **Sí:** redirigir siempre a `/games` tras el callback. Decisión del usuario; igual que el login con correo y sin riesgo de open redirect. **No:** parámetro `next`, que hoy no tiene uso porque ningún flujo manda a `/auth` desde otra página.
- **Sí:** solo `localhost:3000` en esta spec. Decisión del usuario. **No:** producción ni la IP LAN; Google no acepta IPs privadas como redirect, y el código usa el origen de la petición, así que añadirlos es solo configuración.
- **Sí:** error del callback como `/auth?error=oauth` con un único mensaje para ambos proveedores. Decisión del usuario; reutiliza `.form-error`. **No:** página `/auth/error` propia.
- **Sí:** mantener `btn ghost` con `◆`/`▣` y estado `CONECTANDO…`. Decisión del usuario; conserva la estética retro. **No:** logos oficiales de marca.
- **Sí:** flujo PKCE con Route Handler `app/auth/callback/route.ts` y el cliente de servidor existente. Es el patrón de `@supabase/ssr` y deja las cookies de sesión listas para el proxy. **No:** flujo implícito (tokens en el fragmento de la URL).
- **Sí:** secretos de los proveedores solo en el panel de Supabase. **No:** guardarlos en `.env`; la app nunca los necesita.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| La vinculación automática solo une correos verificados; si las cuentas con contraseña quedaron sin `email_confirmed_at` (Confirm email desactivado), Supabase crearía un usuario nuevo y el alta dispararía el trigger | Comprobar con `execute_sql` que los usuarios con contraseña tienen `email_confirmed_at`; el criterio de vinculación lo verifica de punta a punta. Si no se vinculan, se documenta y se decide en otra spec. |
| Una cuenta de GitHub sin correo público o verificado | Supabase pide el scope `user:email`; si aun así no hay correo, el alta falla en el callback y el usuario ve el mensaje de error. Se acepta. |
| El trigger lanza una excepción no prevista y bloquea todas las altas (también con correo) | La rama del correo conserva el código actual; probar el registro con contraseña justo después de aplicar la migración (paso 2). |
| Redirect URL no registrada en Supabase: el proveedor vuelve al Site URL sin `code` | Paso manual 1 explícito; el criterio del callback sin `code` cubre el síntoma. |
| Pantalla de consentimiento de Google en modo prueba solo admite testers listados | Añadir el correo del usuario como tester; publicar la app de Google va con producción. |
| Leer `searchParams` con `cacheComponents` fuera de `<Suspense>` rompe el prerender o da advertencias | Leer las guías de Next antes del paso 4 y envolver en `<Suspense>`; criterio de hidratación en `/auth?error=oauth`. |
| Nombres de Google con caracteres no latinos generan muchos `player_N` | Se acepta; cambiar el username va en otra spec. |

---

## Qué **no** entra en esta spec

- Cambiar el username o elegirlo tras el primer login OAuth.
- Vincular o desvincular proveedores desde la UI.
- Parámetro `next` para volver a la página de origen.
- Redirect URLs de producción y de la IP LAN.
- Otros proveedores, magic link, confirmación de correo y recuperación de contraseña.
- Logos oficiales de marca.
- Pruebas automatizadas.

Cada uno de estos puntos, si se aborda, va en su propia spec.
