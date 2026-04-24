import { createBrowserRouter } from 'react-router-dom'
import { AdminLayout } from '@/app/layouts/AdminLayout'
import { MemberLayout } from '@/app/layouts/MemberLayout'
import { PublicLayout } from '@/app/layouts/PublicLayout'
import { requireAdminLoader, requireMemberLoader } from '@/features/auth/loaders'

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      {
        path: '/login',
        lazy: () => import('@/features/auth/routes/login').then((m) => ({ Component: m.default })),
      },
      {
        path: '/callback',
        lazy: () =>
          import('@/features/auth/routes/callback').then((m) => ({ Component: m.default })),
      },
      {
        path: '/songs',
        lazy: () =>
          import('@/features/songs/routes/public-songs').then((m) => ({ Component: m.default })),
      },
    ],
  },
  {
    path: '/admin',
    element: <AdminLayout />,
    loader: requireAdminLoader,
    children: [
      {
        path: 'roster',
        lazy: () =>
          import('@/features/roster/routes/admin-roster').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'members',
        lazy: () =>
          import('@/features/members/routes/admin-members').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'tally',
        lazy: () =>
          import('@/features/tally/routes/admin-tally').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'songs',
        lazy: () =>
          import('@/features/songs/routes/admin-songs').then((m) => ({
            Component: m.default,
          })),
      },
    ],
  },
  {
    path: '/member',
    element: <MemberLayout />,
    loader: requireMemberLoader,
    children: [
      {
        path: 'schedule',
        lazy: () =>
          import('@/features/roster/routes/member-schedule').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'blockouts',
        lazy: () =>
          import('@/features/blockouts/routes/member-blockouts').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'songs',
        lazy: () =>
          import('@/features/songs/routes/member-songs').then((m) => ({
            Component: m.default,
          })),
      },
    ],
  },
  {
    path: '/',
    lazy: () => import('@/features/auth/routes/login').then((m) => ({ Component: m.default })),
  },
])
