# GitHub Copilot Instructions

Trust these instructions. Only search the codebase if the information here is incomplete or incorrect.

## What This Repo Is

**BW Next Up** is a volunteer scheduling and roster management PWA for a worship team. Members log blockout dates, view their upcoming assignments, and browse songs. Admins manage the roster, assign volunteers to events, and view a scheduling tally. Authentication is via Supabase Auth (Google/Apple OAuth). The app is deployed as a Vite SPA to Vercel with Supabase as the backend.

## Tech Stack

| Concern            | Technology                                                           |
| ------------------ | -------------------------------------------------------------------- |
| Package manager    | **pnpm 10** (use `pnpm` everywhere — never `npm` or `yarn`)          |
| Runtime            | **Node.js ≥22** (`.nvmrc` pins 24)                                   |
| Frontend           | **Vite 8 + React 19 + TypeScript 5.9 (strict)**                      |
| Routing            | **React Router 7** — data router, loader-based auth guards           |
| Server state       | **TanStack Query v5** + IndexedDB persisted cache                    |
| Client state       | **Zustand** — session and ephemeral UI only                          |
| Forms              | **React Hook Form + Zod + @hookform/resolvers**                      |
| Styling            | **Tailwind CSS 4** via `@tailwindcss/vite`                           |
| Backend            | **Supabase** (Auth, Postgres, Realtime, Edge Functions)              |
| Push notifications | Web Push API + VAPID via Supabase Edge Functions                     |
| Offline            | `vite-plugin-pwa` + Workbox                                          |
| Testing            | **Vitest + React Testing Library + MSW 2 + Playwright**              |
| Linting            | **ESLint 9 flat config** + `typescript-eslint` (`strictTypeChecked`) |
| Formatting         | **Prettier 3**                                                       |
| Git hooks          | **Husky + lint-staged**                                              |

## Environment Variables

Three `VITE_*` vars are required at both build time and runtime:

```
VITE_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
VITE_PUBLIC_SUPABASE_ANON_KEY=<anon key>
VITE_PUBLIC_VAPID_KEY=<base64 VAPID public key>
```

They are Zod-validated at startup in `src/lib/env.ts`. Copy `.env.example` to `.env` locally. The build will succeed without them (Vite replaces missing vars with `undefined` at build time), but the app will throw at runtime.

## Build & Validation Commands

Always run `pnpm install --frozen-lockfile` first when dependencies may have changed.

```bash
# Install
pnpm install --frozen-lockfile

# Lint (ESLint 9 flat config — fast, no env vars needed)
pnpm lint

# Type check (tsc --noEmit, no env vars needed)
pnpm typecheck

# Unit/integration tests — NOTE: fails with exit code 1 if no test files exist
pnpm test:ci        # vitest run --coverage (CI mode, exits)
pnpm test           # vitest (watch mode, interactive)

# Production build (requires VITE_* env vars; tsc then vite build)
pnpm build

# Local dev server
pnpm dev

# Format
pnpm format

# E2E tests (requires running dev server)
pnpm e2e
```

**Known behavior:** `pnpm test:ci` exits with code 1 when no test files match `**/*.{test,spec}.?(c|m)[jt]s?(x)`. This is normal if no tests have been written yet. When writing tests, place them as `*.test.ts` or `*.test.tsx` co-located with source files.

**Build note:** `pnpm build` runs `tsc --noEmit && vite build`. TypeScript errors block the build. The env var Zod parse runs at runtime only.

## CI Pipeline (`.github/workflows/ci.yml`)

Runs on push/PR to `main` or `develop`. Steps in order:

1. `pnpm install --frozen-lockfile`
2. `pnpm lint`
3. `pnpm typecheck`
4. `pnpm test:ci` (with coverage)
5. `pnpm build` (with `VITE_*` secrets injected)

**All five steps must pass.** A PR that fails lint, typecheck, test, or build will be rejected.

## Git Hooks

- **pre-commit**: runs `lint-staged` → ESLint + Prettier on staged `.ts`/`.tsx` files; Prettier on `.json`/`.md`/`.css`.
- **pre-push**: runs `pnpm typecheck` + `pnpm test:ci`.

## TypeScript Rules (tsconfig.app.json)

Strict mode is fully enabled including `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, and `verbatimModuleSyntax`. Key conventions:

- Use `import type` for type-only imports (enforced by `@typescript-eslint/consistent-type-imports`).
- Prefer `satisfies` over `as` for shape checking.
- Never use `any` — use `unknown` and validate with Zod (`@typescript-eslint/no-explicit-any` is `error`).
- `@typescript-eslint/no-floating-promises` is `error` — always `void` or `await` async calls.
- `@typescript-eslint/switch-exhaustiveness-check` is `error` — switch on discriminated unions must be exhaustive.
- Path alias `@/*` maps to `src/*`.

## Project Layout

```
src/
├── app/
│   ├── router.tsx          # React Router 7 route tree (lazy-loaded routes)
│   ├── providers.tsx       # AppProviders wrapper (AuthInit, RouterProvider)
│   └── layouts/            # AdminLayout, MemberLayout, PublicLayout
├── lib/
│   ├── env.ts              # Zod-parsed import.meta.env
│   ├── supabase.ts         # typed Supabase client + Tables/Inserts/Updates helpers
│   ├── queryClient.ts      # TanStack Query client + IndexedDB persister
│   └── queryKeys.ts        # centralised typed query key factory
├── types/
│   ├── database.types.ts   # generated by Supabase CLI — never hand-edit
│   └── app.types.ts        # App-level types: Session, AppNotification, etc.
├── constants/index.ts      # VOCAL_PARTS, INSTRUMENTS, ASSIGNMENT_ROLES, LINK_TYPES, USER_ROLES
├── features/
│   ├── auth/               # hooks, loaders, store (Zustand), routes/login + callback
│   ├── members/            # admin member management
│   ├── blockouts/          # member blockout dates
│   ├── roster/             # event assignments (admin assign + member schedule)
│   ├── tally/              # scheduling tally (admin)
│   ├── songs/              # song library
│   └── notifications/      # push notification settings + bell
└── shared/
    ├── ui/                 # OfflineBanner, UpdateToast (shared components)
    └── hooks/              # useOnlineStatus, useInstallPrompt
supabase/
├── migrations/             # numbered SQL migrations (001–012)
└── functions/send-push/    # Deno Edge Function for Web Push
.github/workflows/ci.yml
eslint.config.js            # ESLint 9 flat config
vite.config.ts              # Vite + React + Tailwind + PWA
tsconfig.app.json           # strict TypeScript config for src/
```

## Feature Slice Convention

Each feature follows this structure:

```
features/<name>/
├── api.ts        # Supabase queries; exports typed DB row helpers
├── hooks.ts      # useQuery / useMutation wrappers
├── schemas.ts    # Zod schemas for forms
├── components/   # React components
└── routes/       # Route components (lazy-imported from router.tsx)
```

## Database & Types

Core tables: `volunteers`, `events`, `assignments`, `blockouts`, `songs`, `notifications`.

Database types are generated and committed to `src/types/database.types.ts`. To regenerate:

```bash
pnpm exec supabase gen types typescript --linked --schema public > src/types/database.types.ts
```

Use the type helpers from `src/lib/supabase.ts`:

```ts
import type { Tables, Inserts, Updates } from '@/lib/supabase'
type Volunteer = Tables<'volunteers'>
```

**RLS is the authoritative security boundary.** Client-side role checks are UX helpers only.

## Auth & Session

- `src/features/auth/store.ts` — Zustand `useAuthStore` with `Session` discriminated union: `loading | guest | authenticated`.
- `src/features/auth/loaders.ts` — `requireAdminLoader` / `requireMemberLoader` for React Router data loaders.
- Routes under `/admin/*` require `role === 'admin'`; routes under `/member/*` require any authenticated volunteer.

## Supabase API Pattern

```ts
// Always throw the error — TanStack Query catches it
const { data, error } = await supabase.from('table').select('*')
if (error) throw error
return data
```

## Prettier Config

No semicolons, single quotes, trailing commas, 100-char print width (`.prettierrc`).
