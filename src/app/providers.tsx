import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { useInitAuth } from '@/features/auth/hooks'
import { queryClient } from '@/lib/queryClient'
import { OfflineBanner } from '@/shared/ui/OfflineBanner'
import { ErrorToast } from '@/shared/ui/ErrorToast'
import { SuccessToast } from '@/shared/ui/SuccessToast'
import { UpdateToast } from '@/shared/ui/UpdateToast'
import { router } from './router'

function AuthInit() {
  useInitAuth()
  return null
}

function OnlineRefresh() {
  useEffect(() => {
    const handleOnline = () => {
      void queryClient.invalidateQueries()
    }
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('online', handleOnline)
    }
  }, [])
  return null
}

export function AppProviders() {
  return (
    <>
      <AuthInit />
      <OnlineRefresh />
      <OfflineBanner />
      <ErrorToast />
      <SuccessToast />
      <UpdateToast />
      <RouterProvider router={router} />
      <Analytics />
      <SpeedInsights />
    </>
  )
}
