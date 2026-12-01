import type { User } from '@supabase/supabase-js'
import { useEffect } from 'react'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'
import { resolveMembership } from './api'
import { useAuthStore } from './store'

export function useSession() {
  return useAuthStore((state) => state.session)
}

export function useInitAuth() {
  const setSession = useAuthStore((state) => state.setSession)

  useEffect(() => {
    let sessionTimer: ReturnType<typeof setTimeout> | undefined
    let revision = 0
    let account: string | undefined
    let authUser: User | null = null

    const resolveSession = async (user: User | null, ticket: number) => {
      if (ticket !== revision) return
      authUser = user
      if (account && account !== user?.id) {
        queryClient.clear()
        setSession({ status: 'loading' })
      }
      account = user?.id

      if (!user) {
        setSession({ status: 'guest' })
        return
      }

      try {
        const membership = await resolveMembership(user.id)
        if (ticket !== revision) return
        const previous = useAuthStore.getState().session
        if (
          previous.status === 'authenticated' &&
          (membership.status !== 'authenticated' || membership.role !== previous.role)
        )
          queryClient.clear()
        setSession(membership)
      } catch (error) {
        if (ticket !== revision) return
        if (useAuthStore.getState().session.status !== 'authenticated') {
          setSession({
            status: 'error',
            message:
              error instanceof Error ? error.message : 'Could not check membership. Try again.',
          })
        }
      }
    }

    const initialTicket = revision
    void supabase.auth.getSession().then(({ data: { session } }) => {
      void resolveSession(session?.user ?? null, initialTicket)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      clearTimeout(sessionTimer)
      sessionTimer = undefined
      const ticket = ++revision
      const user = session?.user ?? null
      if (user) {
        // Leave the SDK auth lock before calling PostgREST.
        sessionTimer = setTimeout(() => {
          sessionTimer = undefined
          void resolveSession(user, ticket)
        }, 0)
      } else {
        void resolveSession(null, ticket)
      }
      if (event === 'SIGNED_OUT') {
        queryClient.clear()
        window.location.replace('/login')
      }
    })

    const onFocus = () => {
      if (authUser && document.visibilityState === 'visible') {
        if (sessionTimer) return
        void resolveSession(authUser, ++revision)
      }
    }
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', onFocus)
    document.addEventListener('visibilitychange', onFocus)

    return () => {
      ++revision
      clearTimeout(sessionTimer)
      subscription.unsubscribe()
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [setSession])
}
