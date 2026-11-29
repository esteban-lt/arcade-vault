# CLAUDE.md

Guidance for Claude Code in this repository.

## Project

Arcade Vault: play games online and compete for the highest score (see `README.md`). UI copy is in Spanish; code, comments and commit messages in English.

## Commands

- `npm run dev` (Turbopack), `npm run build`, `npm start`, `npm run lint` (flat config, `eslint.config.mjs`).
- Type check: `npx tsc --noEmit`. No test framework.

## Workflow: Spec Driven Design

- Every feature starts as `specs/NN-slug.md` (`/spec`) and is built with `/spec-impl` on branch `spec-NN-slug`. Header `> **Status:**`: `/spec-impl` only runs on `Aprobado`; set `Implementado` when merged.
- `specs/.spec-config.yml`: branch auto-created, steps never committed (`AutoCommitSteps: false`).
- New games: `/add-game` writes the spec (`.claude/skills/add-game/integration-guide.md`, `skins-guide.md`); `/spec-impl-game` implements it, then runs `skin-designer` and `mobile-porter` on the same branch without committing.
- Subagents in `.claude/agents/` (delegate to them; each keeps its own `.claude/agent-memory/<name>/MEMORY.md`, versioned in git: don't edit or strip it from diffs):
  - `game-planner`: which game to add next / game ideas → hand its pick to `/add-game`. Read-only besides its memory.
  - `game-jam`: a jam theme → 1–3 drafts in `specs/game-jam/<theme-slug>/` (`01` recommended). Promote the chosen one to the next `specs/NN-slug.md` before implementing.
  - `skin-designer`: skins for a game id → `specs/NN-<id>-skins.md`, implemented inside that game's folder.
  - `mobile-porter`: responsive checks (optional route, default all) in Claude in Chrome → `specs/NN-responsive-<slug>.md` + fixes. Never touches engines or registries.
- Skills: edit `.claude/skills/` (what Claude Code uses). `.agents/skills/` is the older `npx skills` copy (`skills-lock.json` tracks only `spec`, `spec-impl`, `supabase*`); it has diverged and lacks `spec-impl-game` and `skins-guide.md`.
- `references/` (gitignored, local only): `started-games/` (sources of specs 05, 07, 08), `snake-assets/`, `templates/` (HTML/CSS mockups).

## Stack

- Next.js 16.4.6 (App Router, `src/app/`), React 19.3, TypeScript strict, Tailwind CSS 4 (`@tailwindcss/turbopack`). Alias `@/*` → `src/`.
- **Breaking changes vs. training data**: read the guide in `node_modules/next/dist/docs/` before writing Next.js code (`AGENTS.md`). `next dev` rewrites `AGENTS.md`: commit it, don't strip it.
- `next.config.ts`: `cacheComponents` + `partialPrefetching` (anything reading cookies/session goes inside `<Suspense>`); `allowedDevOrigins` holds a LAN IP for phone testing; `headers()` sends `nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy` on every route.
- Middleware is `src/proxy.ts`: real 404 for unknown `/games/<id>` (a streamed `notFound()` keeps 200) and Supabase session refresh (keep `getClaims()` right after `createServerClient`).
- Pages/layouts use the global `PageProps<"/route">` / `LayoutProps<"/">` types (no import).

## Architecture

- **Styling**: dark-only retro theme. Tokens in `:root` of `src/app/globals.css`, exposed via `@theme inline` (`bg-cyan`, `font-pixel`, `border-line`…); component classes (`.btn`, `.card`, `.cover-<id>`…) in `@layer components`. Fonts Press Start 2P + JetBrains Mono (`layout.tsx`).
- **Routes**: `/`, `/games`, `/games/[id]` (detail + ranking), `/games/[id]/play`, `/hall-of-fame`, `/about` (contact), `/auth`. Route files are thin; UI lives in `src/components/`.
- **Catalog**: `src/lib/games.ts` (`GAMES`, `findGameById`) feeds the UI, `proxy.ts` and `generateStaticParams`. Real engines: asteroids, block-stack, wall-breaker, fruit-snake, frog-crossing; the rest are placeholders (simulated score).
- **Engines**: TS classes on an 800×600 `<canvas>` in `src/lib/games/<id>/`, contract in `game-engine.ts` (`start`, `setPaused`, `restart`, `endGame`, `destroy`, optional `setSkin`; callbacks `onSnapshotChange({score, lives, level})`, `onGameOver`). Shared helpers in `shared/`.
- **Per-game registries** in `src/lib/games/`: `engine-registry.ts` (factory), `skin-registry.ts` (global skin `<select>`), `touch-controls-registry.ts` (on-screen gamepad mapping to key codes).
- **Skins**: 4 per game (`classic` default, `neon`, `pixel-art`, `experimental` unique per game). Shared ids/labels/`localStorage` key in `shared/skins.ts` + `lib/use-stored-skin.ts`; drawing per game (`<id>/skins.ts`, `skin-draw.ts`).
- **Player**: `components/game-player.tsx` (HUD, pause `P`/`Esc`, game over, save score, `touch-gamepad.tsx` on touch devices); `game-canvas.tsx` creates/destroys the engine.
- **Adding a game** touches: engine folder, the 3 registries, a `GAMES` entry, `.cover-<id>` in `globals.css`, and a migration with `public.games.accepts_scores = true`.
- **Supabase** (`@supabase/ssr`, publishable key, RLS): clients in `lib/supabase/` (`client.ts`, `server.ts`, `proxy.ts`). Schema in `supabase/migrations/`: `profiles` (trigger on sign-up; username rule mirrored in `lib/profile.ts`), `games`, `scores` (insert checks owner + `accepts_scores`), views `game_leaderboard`, `game_stats`. Apply via the Supabase MCP (`.mcp.json`), loading the `supabase` and `supabase-postgres-best-practices` skills first.
- **Auth**: `components/auth-provider.tsx` (`useAuth()`, username uppercased; starts as guest for stable hydration). Email + password (sign-up checks `isStrongPassword` in `lib/password.ts`, mirroring the Supabase dashboard: 8+ chars with lower, upper, digit and symbol; sign-in doesn't), or Google/GitHub OAuth (PKCE) via `app/auth/callback/route.ts` → `/games` or `/auth?error=oauth`; same-email identities auto-link. OAuth sign-ups get a username derived in `handle_new_user` (GitHub handle or Google name, never the email; `_2`, `_3`… on collision).
- **Leaderboard**: server reads in `lib/leaderboard.ts` (React `cache`); client-safe rules in `lib/leaderboard-format.ts`; saved by `saveScoreAction` (`app/games/[id]/play/actions.ts`).
- **Contact**: `app/about/actions.ts` via Resend (honeypot + validation in `lib/contact.ts`). Env vars in `.env.example`.
