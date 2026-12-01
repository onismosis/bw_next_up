import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { membershipDestination, resolveMembership } from '../api'
import { useAuthStore } from '../store'

export default function CallbackPage() {
  const navigate = useNavigate()
  const exchange = useRef<ReturnType<typeof supabase.auth.exchangeCodeForSession> | null>(null)

  useEffect(() => {
    let cancelled = false

    const handle = async () => {
      try {
        const code = new URLSearchParams(window.location.search).get('code')

        if (code) {
          exchange.current ??= supabase.auth.exchangeCodeForSession(code)
          const { error } = await exchange.current
          if (error) throw error
        }

        const {
          data: { session },
        } = await supabase.auth.getSession()

        const authUser = session?.user
        if (!authUser) {
          if (!cancelled) {
            void navigate('/login', { replace: true })
          }
          return
        }

        const membership = await resolveMembership(authUser.id)

        if (!cancelled) {
          useAuthStore.getState().setSession(membership)
          const next = sessionStorage.getItem('bw-auth-destination')
          sessionStorage.removeItem('bw-auth-destination')
          void navigate(membershipDestination(membership, next), { replace: true })
        }
      } catch {
        if (!cancelled) {
          void navigate('/membership', { replace: true })
        }
      }
    }

    void handle()

    return () => {
      cancelled = true
    }
  }, [navigate])

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-warm-green-800/70">Signing you in…</p>
    </div>
  )
}
