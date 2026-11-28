import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AdminLayout } from '@/app/layouts/AdminLayout'
import { MemberLayout } from '@/app/layouts/MemberLayout'
import { PublicLayout } from '@/app/layouts/PublicLayout'
import { requireAdminLoader, requireMemberLoader } from '@/features/auth/loaders'
import { NotFoundPage } from '@/app/routes/NotFoundPage'
import { RouteErrorPage } from '@/app/routes/RouteErrorPage'

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    errorElement: <RouteErrorPage />,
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
        path: '/membership',
        lazy: () =>
          import('@/features/auth/routes/membership').then((m) => ({ Component: m.default })),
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
    errorElement: <RouteErrorPage />,
    loader: requireAdminLoader,
    children: [
      {
        index: true,
        element: <Navigate to="roster" replace />,
      },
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
      {
        path: 'blockouts',
        lazy: () =>
          import('@/features/blockouts/routes/admin-blockouts').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'settings',
        lazy: () =>
          import('@/features/notifications/routes/notification-settings').then((m) => ({
            Component: m.default,
          })),
      },
    ],
  },
  {
    path: '/member',
    element: <MemberLayout />,
    errorElement: <RouteErrorPage />,
    loader: requireMemberLoader,
    children: [
      {
        index: true,
        element: <Navigate to="schedule" replace />,
      },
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
          import('@/features/blockouts/routes/blockouts-page').then((m) => ({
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
      {
        path: 'settings',
        lazy: () =>
          import('@/features/notifications/routes/notification-settings').then((m) => ({
            Component: m.default,
          })),
      },
    ],
  },
  {
    path: '/',
    errorElement: <RouteErrorPage />,
    lazy: () => import('@/features/auth/routes/login').then((m) => ({ Component: m.default })),
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
