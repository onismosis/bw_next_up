# Technical Implementation Plan - BW Next Up (February 2026 Baseline)

## 0. Standards Guardrails

- This plan assumes a clean-slate first implementation on Vercel + Supabase; app source under `src/` should be `.ts` and `.tsx` only.
- Use `pnpm` everywhere. Do not document `npm` or `npx`; use `pnpm exec` for pinned CLIs and `pnpm dlx` only for one-off scaffolding.
- Pin Node.js LTS in `.nvmrc`, `package.json#engines`, CI, and Vercel. Pin `pnpm` in `packageManager` and commit `pnpm-lock.yaml`.
- Follow current official docs for React 19, Vite 7, React Router 7, Tailwind CSS 4, Supabase JS 2, TanStack Query 5, Vitest, MSW 2, and Playwright.
- Supabase RLS remains the authoritative security boundary. Client-side role checks improve UX only.

---

## 1. Architecture Overview

| Concern             | Technology                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Package manager     | **pnpm** via **Corepack**                                                                                          |
| Runtime             | **Node.js LTS** pinned across local, CI, and Vercel                                                                |
| Frontend            | **Vite 7 + React 19 + TypeScript (strict) + SWC**                                                                  |
| Hosting             | **Vercel**                                                                                                         |
| Auth                | **Supabase Auth** - Google & Apple OAuth                                                                           |
| Database            | **Supabase Postgres** - RLS is the security boundary                                                               |
| Type-safe DB client | **`@supabase/supabase-js` + generated `Database` types**                                                           |
| Server state        | **TanStack Query v5** + persisted cache                                                                            |
| Client/UI state     | **Zustand** for session and ephemeral UI only                                                                      |
| Routing             | **React Router 7 data routers** with loader-based auth guards                                                      |
| Forms               | **React Hook Form + Zod + `@hookform/resolvers`**                                                                  |
| Realtime            | **Supabase Realtime** typed subscriptions                                                                          |
| Push notifications  | **Web Push API + VAPID** via **Supabase Edge Functions**                                                           |
| Offline             | **vite-plugin-pwa** + Workbox + IndexedDB-backed persisted query cache                                             |
| Styling             | **Tailwind CSS 4** + `@tailwindcss/vite`                                                                           |
| Linting             | **ESLint 9 flat config + typescript-eslint**                                                                       |
| Formatting          | **Prettier 3**                                                                                                     |
| Git hooks           | **Husky + lint-staged** wired through `pnpm`                                                                       |
| Testing             | **Vitest + React Testing Library + MSW + Playwright**                                                              |
| CI/CD               | **GitHub Actions** + **Vercel preview/production deployments** + **Supabase migrations and Edge Function deploys** |

### Baseline Package-Manager Conventions

- Commit `pnpm-lock.yaml`.
- Add `packageManager` to `package.json`.
- Use `pnpm install --frozen-lockfile` in CI.
- Prefer pinned local CLIs run via `pnpm exec <tool>`.

### Deployment Model

- **Frontend:** Deploy the SPA to **Vercel**. Use Vercel production deployments for the live app and Vercel preview deployments for pull requests and stakeholder review.
- **Backend:** Use **Supabase** for Auth, Postgres, Realtime, cron, and Edge Functions.
- **Environment strategy:** Prefer separate Supabase environments for local, staging, and production, or an equivalent branching workflow. Do not point Vercel preview deployments at the production Supabase project while schema work is active.
- **Secrets split:** Keep public client configuration in Vercel `VITE_*` env vars. Keep server-only secrets, such as `VAPID_PRIVATE_KEY` and any service-role credentials, in Supabase secrets or other server-side secret stores only.
- **Auth redirects:** Supabase Auth redirect URLs and allowed origins must include the Vercel production domain plus any approved preview or staging domains.
- **Delivery ownership:** Vercel handles frontend hosting. Supabase CLI-driven migrations and Edge Function deployments handle backend changes. There is no separate custom Node server in the deployment model.

---

## 2. TypeScript Configuration

`tsconfig.json` should use a strict, bundler-friendly baseline:

```jsonc
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "useDefineForClassFields": true,
    "moduleDetection": "force",
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
    },
    "types": ["vite/client"],
  },
}
```

Standards:

- Prefer `satisfies` over `as` for object-shape checking.
- Use `import type` for type-only imports.
- Avoid `any`; model boundary uncertainty with `unknown` and validate with Zod.
- Keep generated DB types checked into source control; never hand-edit them.

---

## 3. Project Structure

Use a feature-based structure with an explicit app shell:

```
src/
├── app/
│   ├── router.tsx          # React Router 7 route tree
│   ├── providers.tsx       # Query, auth, theme, toaster providers
│   └── layouts/            # AdminLayout, MemberLayout, PublicLayout
├── lib/
│   ├── env.ts              # Zod-validated env vars
│   ├── supabase.ts         # typed Supabase client singleton
│   ├── queryClient.ts      # TanStack Query client + IndexedDB persister
│   └── zod/                # shared schemas / refinements
├── types/
│   ├── database.types.ts   # generated by Supabase CLI
│   └── app.types.ts        # derived app-level unions / helpers
├── constants/
│   └── index.ts            # VOCAL_PARTS, INSTRUMENTS, etc.
├── features/
│   ├── auth/
│   ├── members/
│   ├── blockouts/
│   ├── roster/
│   ├── tally/
│   ├── songs/
│   ├── grants/
│   └── notifications/
├── shared/
│   ├── ui/                 # Button, Modal, FormField, etc.
│   ├── hooks/              # useOnlineStatus, useInstallPrompt
│   └── utils/              # dates, URLs, permission helpers
└── main.tsx
```

Each feature folder follows a consistent slice layout:

```
features/roster/
├── api.ts
├── hooks.ts
├── schemas.ts
├── types.ts
├── components/
├── routes/
└── index.ts
```

---

## 4. Type System Design

### 4a. Database Types

Generate types from the linked Supabase project with the pinned CLI:

```bash
pnpm exec supabase gen types typescript --linked --schema public > src/types/database.types.ts
```

Typed client setup:

```ts
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import type { Database } from '@/types/database.types'

export const supabase = createClient<Database>(
  env.VITE_PUBLIC_SUPABASE_URL,
  env.VITE_PUBLIC_SUPABASE_ANON_KEY,
)

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type Inserts<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert']

export type Updates<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update']
```

### 4b. Environment Variables

Validate `import.meta.env` with Zod at startup instead of manually checking strings:

```ts
// src/lib/env.ts
import { z } from 'zod'

const EnvSchema = z.object({
  VITE_PUBLIC_SUPABASE_URL: z.string().url(),
  VITE_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  VITE_PUBLIC_VAPID_KEY: z.string().min(1),
})

export const env = EnvSchema.parse(import.meta.env)
```

```ts
// src/vite-env.d.ts
interface ImportMetaEnv {
  readonly VITE_PUBLIC_SUPABASE_URL: string
  readonly VITE_PUBLIC_SUPABASE_ANON_KEY: string
  readonly VITE_PUBLIC_VAPID_KEY: string
}
```

### 4c. Constants and Literal Types

```ts
// src/constants/index.ts
export const VOCAL_PARTS = ['Soprano', 'Alto', 'Tenor'] as const
export type VocalPart = (typeof VOCAL_PARTS)[number]

export const INSTRUMENTS = [
  'Keyboard',
  'Alt Keyboard',
  'Bass',
  'Drums',
  'Electric',
  'Saxophone',
  'Violin',
] as const
export type Instrument = (typeof INSTRUMENTS)[number]

export const ASSIGNMENT_ROLES = ['Lead', 'BGV', 'Instrumentalist'] as const
export type AssignmentRole = (typeof ASSIGNMENT_ROLES)[number]

export const LINK_TYPES = ['Spotify', 'YouTube', 'Apple Music', 'Other'] as const
export type LinkType = (typeof LINK_TYPES)[number]

export const USER_ROLES = ['admin', 'member'] as const
export type UserRole = (typeof USER_ROLES)[number]
```

### 4d. Discriminated Unions

```ts
export type NotificationType = 'reminder' | 'assignment' | 'blockout_alert'

export type AppNotification =
  | { type: 'reminder'; eventName: string; eventDate: string; role: AssignmentRole }
  | { type: 'assignment'; eventName: string; eventDate: string; role: AssignmentRole }
  | { type: 'blockout_alert'; memberName: string; startDate: string; endDate: string }

export type Session =
  | { status: 'authenticated'; volunteerId: number; role: UserRole; name: string }
  | { status: 'guest' }
  | { status: 'loading' }
```

### 4e. Zod Schemas at Boundaries

All form input and external payloads should be validated with Zod.

```ts
// src/features/blockouts/schemas.ts
import { z } from 'zod'

export const BlockoutSchema = z
  .object({
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    reason: z.string().trim().min(1, 'Reason is required').max(500),
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: 'End date must be on or after start date',
    path: ['endDate'],
  })

export type BlockoutFormValues = z.infer<typeof BlockoutSchema>
```

```ts
// src/features/songs/schemas.ts
import { z } from 'zod'
import { LINK_TYPES } from '@/constants'

const safeUrl = z
  .string()
  .url()
  .refine((value) => {
    const protocol = new URL(value).protocol
    return protocol === 'https:' || protocol === 'http:'
  }, 'URL must use http or https')

export const SongLinkSchema = z.object({
  type: z.enum(LINK_TYPES),
  url: safeUrl,
})

export const SongSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional(),
  lyrics: z.string().max(10_000).optional(),
  links: z.array(SongLinkSchema).max(10),
})

export type SongFormValues = z.infer<typeof SongSchema>
```

---

## 5. Data Fetching and Caching

### 5a. TanStack Query Setup

Use an IndexedDB-backed persister, not `localStorage`, for offline read caching:

```ts
// src/lib/queryClient.ts
import { QueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'

const idbStorage = {
  getItem: (key: string) => get<string>(key),
  setItem: (key: string, value: string) => set(key, value),
  removeItem: (key: string) => del(key),
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 60,
      retry: (failureCount, error) => {
        const status =
          typeof error === 'object' &&
          error !== null &&
          'status' in error &&
          typeof error.status === 'number'
            ? error.status
            : undefined

        if (status === 401 || status === 403) return false
        return failureCount < 2
      },
    },
    mutations: {
      retry: 0,
    },
  },
})

export const queryPersister = createAsyncStoragePersister({
  storage: idbStorage,
  throttleTime: 1000,
})
```

Mount the app with `PersistQueryClientProvider` so hydration is coordinated correctly:

```tsx
// src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { AppProviders } from '@/app/providers'
import { queryClient, queryPersister } from '@/lib/queryClient'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: queryPersister, maxAge: 1000 * 60 * 60 * 24 }}
    >
      <AppProviders />
    </PersistQueryClientProvider>
  </React.StrictMode>,
)
```

Standards:

- Read queries can use cached stale data offline.
- Mutations remain online-only in V1; add a durable offline write queue only if the product explicitly needs it.
- Prefer precise invalidation over broad `invalidateQueries()` sweeps.

### 5b. Typed Query Keys

```ts
// src/lib/queryKeys.ts
export const queryKeys = {
  volunteers: {
    all: () => ['volunteers'] as const,
    byId: (id: number) => ['volunteers', id] as const,
  },
  assignments: {
    byEvent: (eventId: number) => ['assignments', 'event', eventId] as const,
    byVolunteer: (volunteerId: number) => ['assignments', 'volunteer', volunteerId] as const,
  },
  tally: (startDate: string, endDate: string) => ['tally', startDate, endDate] as const,
  blockouts: {
    byVolunteer: (volunteerId: number) => ['blockouts', volunteerId] as const,
  },
  songs: {
    all: () => ['songs'] as const,
  },
  notifications: {
    log: (volunteerId: number) => ['notifications', volunteerId] as const,
  },
} as const
```

### 5c. Typed API Functions

```ts
// src/features/roster/api.ts
import { supabase, type Inserts, type Tables } from '@/lib/supabase'

export type Assignment = Tables<'assignments'>

export async function getAssignmentsByEvent(eventId: number): Promise<Assignment[]> {
  const { data, error } = await supabase.from('assignments').select('*').eq('event_id', eventId)

  if (error) throw error
  return data
}

export async function createAssignment(
  payload: Pick<Inserts<'assignments'>, 'event_id' | 'volunteer_id' | 'role'>,
): Promise<Assignment> {
  const { data, error } = await supabase.from('assignments').insert(payload).select().single()

  if (error) throw error
  return data
}
```

### 5d. Custom Hooks

```ts
// src/features/roster/hooks.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { createAssignment, getAssignmentsByEvent } from './api'

export function useAssignments(eventId: number) {
  return useQuery({
    queryKey: queryKeys.assignments.byEvent(eventId),
    queryFn: () => getAssignmentsByEvent(eventId),
    enabled: eventId > 0,
  })
}

export function useCreateAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createAssignment,
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.assignments.byEvent(variables.event_id),
      })
    },
  })
}
```

---

## 6. Forms

Use React Hook Form + Zod everywhere; do not split compile-time types from runtime validation.

```tsx
// src/features/blockouts/components/BlockoutForm.tsx
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { BlockoutSchema, type BlockoutFormValues } from '../schemas'
import { useCreateBlockout } from '../hooks'

export function BlockoutForm() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BlockoutFormValues>({
    resolver: zodResolver(BlockoutSchema),
  })

  const { mutate, isPending } = useCreateBlockout()

  return (
    <form onSubmit={handleSubmit((data) => mutate(data))}>
      <input type="date" {...register('startDate')} />
      {errors.startDate && <p>{errors.startDate.message}</p>}

      <input type="date" {...register('endDate')} />
      {errors.endDate && <p>{errors.endDate.message}</p>}

      <textarea {...register('reason')} />
      {errors.reason && <p>{errors.reason.message}</p>}

      <button type="submit" disabled={isPending}>
        Save
      </button>
    </form>
  )
}
```

---

## 7. Session and Auth

Use Zustand for derived session state only. Supabase remains the source of truth for auth persistence.

```ts
// src/features/auth/store.ts
import { create } from 'zustand'
import type { Session } from '@/types/app.types'

interface AuthStore {
  session: Session
  setSession: (session: Session) => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  session: { status: 'loading' },
  setSession: (session) => set({ session }),
}))
```

Guidelines:

- Hydrate session from `supabase.auth.getSession()` on startup.
- Subscribe with `supabase.auth.onAuthStateChange()`.
- Resolve app role from `volunteers`, not from OAuth metadata alone.
- Treat Zustand as UI state; do not trust it for authorisation.

---

## 8. Routing and Route Guards

Use React Router 7 data routers and guard sensitive routes in loaders before render.

```tsx
// src/features/auth/loaders.ts
import { redirect } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { getCurrentVolunteer } from './api'

export async function requireAdminLoader() {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) throw redirect('/login')

  const volunteer = await getCurrentVolunteer(user.id)

  if (volunteer.role !== 'admin') throw redirect('/login')

  return null
}
```

```ts
// src/app/router.tsx
import { createBrowserRouter } from 'react-router-dom'
import { requireAdminLoader, requireMemberLoader } from '@/features/auth/loaders'

export const router = createBrowserRouter([
  { path: '/login', lazy: () => import('@/features/auth/routes/login') },
  {
    path: '/admin',
    loader: requireAdminLoader,
    children: [
      { path: 'roster', lazy: () => import('@/features/roster/routes/admin-roster') },
      { path: 'members', lazy: () => import('@/features/members/routes/admin-members') },
      { path: 'tally', lazy: () => import('@/features/tally/routes/admin-tally') },
      { path: 'songs', lazy: () => import('@/features/songs/routes/admin-songs') },
    ],
  },
  {
    path: '/member',
    loader: requireMemberLoader,
    children: [
      { path: 'schedule', lazy: () => import('@/features/roster/routes/member-schedule') },
      { path: 'blockouts', lazy: () => import('@/features/blockouts/routes/member-blockouts') },
      { path: 'songs', lazy: () => import('@/features/songs/routes/member-songs') },
    ],
  },
])
```

This is preferred over render-time guard components because navigation is blocked before the protected route mounts.

---

## 9. Supabase Realtime

```ts
// src/features/roster/hooks.ts
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { RealtimePostgresInsertPayload } from '@supabase/supabase-js'
import { queryKeys } from '@/lib/queryKeys'
import { supabase, type Tables } from '@/lib/supabase'

export function useAssignmentRealtime(eventId: number) {
  const queryClient = useQueryClient()

  useEffect(() => {
    const channel = supabase
      .channel(`assignments:event_id=eq.${eventId}`)
      .on<Tables<'assignments'>>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'assignments',
          filter: `event_id=eq.${eventId}`,
        },
        (_payload: RealtimePostgresInsertPayload<Tables<'assignments'>>) => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.assignments.byEvent(eventId),
          })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [eventId, queryClient])
}
```

Standards:

- Realtime updates should invalidate or patch cached query data, not mutate ad hoc component state.
- Keep channel naming predictable and scoped by table/filter.
- Unsubscribe on unmount.

---

## 10. Database Schema

Store migrations under `supabase/migrations`. Generated types live in `src/types/database.types.ts`.

```sql
volunteers            { id, auth_id, name, email, avatar_url, role, vocal_part,
                        instruments[], contact, song_editor_granted_until, created_at }

events                { id, date, name, created_at }

assignments           { id, event_id, volunteer_id, role, created_at }
                        -- UNIQUE (event_id, volunteer_id, role)
                        -- CHECK role IN ('Lead','BGV','Instrumentalist')

blockouts             { id, volunteer_id, start_date, end_date, reason, created_at }
                        -- CHECK end_date >= start_date

songs                 { id, title, artist, lyrics, created_at }

song_links            { id, song_id, type, url }

song_editor_grants    { id, volunteer_id, granted_by, granted_at, expires_at, revoked_at }

notification_settings { id, volunteer_id, enabled, reminder_time_minutes,
                        notify_on_assignment, notify_on_blockout, push_subscription }

notification_log      { id, volunteer_id, type, title, message, link, read, created_at }
```

Database standards:

- Every enum-like domain uses a DB `CHECK` constraint that mirrors the TypeScript literal union.
- Every table has RLS enabled before app rollout.
- Every admin-only mutation is enforced in RLS, not only in frontend logic.
- Regenerate `database.types.ts` after every migration and commit the diff.

---

## 11. Tooling and Quality

### ESLint 9 Flat Config

```ts
// eslint.config.ts
import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'src/types/database.types.ts'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': 'warn',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },
)
```

### Prettier 3

```json
{
  "semi": false,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100
}
```

### pnpm Scripts

```jsonc
{
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "lint": "eslint .",
    "format": "prettier . --write",
    "typecheck": "tsc --noEmit",
    "test": "vitest",
    "test:ci": "vitest run --coverage",
    "e2e": "playwright test",
  },
}
```

### Git Hooks

```json
{
  "lint-staged": {
    "*.{ts,tsx}": ["pnpm exec eslint --fix", "pnpm exec prettier --write"],
    "*.{json,md,css}": "pnpm exec prettier --write"
  }
}
```

Pre-commit:

- format staged files
- lint staged TypeScript

Pre-push:

- `pnpm typecheck`
- `pnpm test:ci`

### CI

Use GitHub Actions with:

- `actions/setup-node`
- `pnpm/action-setup`
- `pnpm install --frozen-lockfile`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test:ci`
- `pnpm build`
- Supabase migration / function deployment steps for the target environment

---

## 12. Testing Strategy

| Layer           | Tool                              | What is tested                                                                |
| --------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| Unit            | **Vitest**                        | Zod schemas, date helpers, URL validators, permission helpers                 |
| Component       | **React Testing Library**         | Route gating, forms, banners, inline validation, loading states               |
| Network mocking | **MSW 2**                         | Supabase REST and edge-function interactions                                  |
| Integration     | **Vitest + Supabase local stack** | RLS policies, triggers, RPCs, notification side-effects                       |
| Type tests      | **Vitest `expectTypeOf`**         | Derived types and helper signatures                                           |
| E2E             | **Playwright**                    | Login, assignment, blockout, grant, notification flows on preview deployments |

Testing standards:

- Co-locate tests under `features/<name>/__tests__/`.
- Do not unit-test generated types.
- Include at least one integration or E2E path for every privileged workflow.
- Run Playwright against Vercel preview URLs on pull requests.

---

## 13. Phased Implementation Plan

### Phase 0 - Foundation

- Scaffold a new Vite React TypeScript app.
- Initialize the workspace with `pnpm`.
- Add `packageManager` and `engines` to `package.json`.
- Commit `pnpm-lock.yaml`.
- Decide the environment map: local -> local Supabase, preview/staging -> non-production Supabase, production -> production Supabase.
- Configure Tailwind CSS 4 via `@tailwindcss/vite`.
- Configure ESLint 9 flat config, Prettier 3, Husky, and lint-staged.
- Configure `vite-plugin-pwa`.
- Add path aliases (`@/`).
- Add `src/lib/env.ts` with Zod env validation.
- Author app code in `.ts` / `.tsx` only.

Suggested bootstrap command for the initial scaffold:

```bash
pnpm create vite@latest . --template react-swc-ts
```

### Phase 1 - Supabase Schema and Types

- Create all DDL migrations in dependency order.
- Enable RLS on every table before wiring UI mutations.
- Add triggers/functions for notifications and last-admin protection.
- Add deployment automation so schema migrations and Edge Functions are promoted through the chosen Supabase environments intentionally, not by ad hoc manual edits.
- Generate DB types with:

```bash
pnpm exec supabase gen types typescript --linked --schema public > src/types/database.types.ts
```

- Commit generated types after every schema change.

### Phase 2 - Auth and Routing

- Implement Google/Apple login via Supabase Auth.
- Hydrate app session from Supabase on startup.
- Add React Router 7 loaders for admin/member route protection.
- Keep guest mode read-only.
- Store only derived session identity in Zustand.

### Phase 3 - Member Management

- Build typed `volunteers` queries and mutations.
- Implement member grouping by part and instrument.
- Add admin promotion/demotion with DB-enforced last-admin guard.
- Cache member lists with TanStack Query; subscribe to changes if admins collaborate live.

### Phase 4 - Blockouts

- Implement typed CRUD with Zod-validated forms.
- Scope reads/writes by logged-in member via RLS.
- Add assignment-conflict warning.
- Let DB triggers create admin blockout alerts; no client-side orchestration for notifications.

### Phase 5 - Roster and Scheduling

- Build monthly calendar view and event detail drawer.
- Build assignment dialog with filters, role selection, and conflict checks.
- Use typed mutations and Realtime invalidation.
- Keep assignment writes online-only in V1.

### Phase 6 - Scheduling Tally

- Implement `get_tally` RPC and generated types.
- Back the page with TanStack Query.
- Allow date-range filters and role filters.
- Keep member self-tally restricted by SQL/RLS, not UI logic alone.

### Phase 7 - Songs and Song Editor Grants

- Implement `SongSchema` and `SongLinkSchema`.
- Sanitize rendered lyrics with DOMPurify.
- Use DB-backed temporary grants for song editing.
- Re-check grant state on focus/visibility changes and before mutation attempts.

### Phase 8 - Notifications

- Save `push_subscription` in Supabase.
- Implement typed settings queries/mutations.
- Use a Supabase Edge Function for Web Push delivery.
- Use `pg_cron` for reminder generation.
- Implement in-app notification bell via Realtime.

### Phase 9 - PWA and Offline Polish

- Show offline banner when the network is unavailable.
- Persist read cache to IndexedDB via TanStack Query persister.
- Wire install prompt and service worker update toast.
- Verify installability and push behavior on Chrome, Edge, and Safari iOS with supported versions.

---

## 14. Security Summary

| Risk                             | Mitigation                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| Type confusion in role checks    | `UserRole` literal union + exhaustiveness lint rule                                  |
| Bypassing type safety with `any` | `@typescript-eslint/no-explicit-any`                                                 |
| Unhandled promise rejections     | `@typescript-eslint/no-floating-promises`                                            |
| Unsafe URLs in songs             | Zod `safeUrl` validation + DB checks                                                 |
| Script injection in lyrics       | DOMPurify before HTML rendering                                                      |
| DB schema drift                  | Regenerate and commit `database.types.ts` after every migration                      |
| Unauthorized admin actions       | Supabase RLS + DB functions, not client state                                        |
| Supply-chain nondeterminism      | `pnpm-lock.yaml` + `pnpm install --frozen-lockfile` in CI                            |
| Secret leakage to client bundle  | Keep private keys out of `VITE_*`; store only in Supabase/Vercel server-side secrets |

---

## 15. Pre-Implementation Checklist

1. Supabase project created and linked locally.
2. Google and Apple OAuth providers configured in Supabase Auth.
3. Vercel project linked to the repo.
4. `VITE_PUBLIC_SUPABASE_URL`, `VITE_PUBLIC_SUPABASE_ANON_KEY`, and `VITE_PUBLIC_VAPID_KEY` added to Vercel env vars.
5. `VAPID_PRIVATE_KEY` stored as a Supabase secret only.
6. Vercel production, preview, and any staging domains added to Supabase Auth redirect URLs / allowed origins.
7. Supabase environment strategy agreed: local + staging + production, or an approved branching equivalent.
8. Node.js LTS pinned across local dev, CI, and Vercel.
9. `packageManager` set to the team-approved `pnpm` version and `pnpm-lock.yaml` committed.
10. Supabase CLI pinned in `devDependencies`.
11. VAPID keys generated with a pinned tool, e.g.:

```bash
pnpm exec web-push generate-vapid-keys
```

12. Minimum browser support agreed:

- Chrome / Edge current
- Safari iOS with PWA + Web Push support

13. Confirm event creation UX:

- ad hoc from roster calendar
- or separate admin event-management screen

14. Author README and package.json so they reflect the Supabase + React + TypeScript + pnpm stack from day one.
