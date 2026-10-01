import type { User } from '@supabase/supabase-js'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { ensureVolunteer } from './api'
import { useAuthStore } from './store'

export function useSession() {
  return useAuthStore((state) => state.session)
}

export function useInitAuth() {
  const setSession = useAuthStore((state) => state.setSession)

  useEffect(() => {
    let sessionTimer: ReturnType<typeof setTimeout> | undefined

    const resolveSession = async (authUser: User | null) => {
      if (!authUser) {
        setSession({ status: 'guest' })
        return
      }

      try {
        const volunteer = await ensureVolunteer(authUser)

        setSession({
          status: 'authenticated',
          volunteerId: volunteer.id,
          role: volunteer.role,
          name: volunteer.name,
          grantedUntil: volunteer.song_editor_granted_until,
        })
      } catch {
        setSession({ status: 'guest' })
      }
    }

    void supabase.auth.getSession().then(({ data: { session } }) => {
      void resolveSession(session?.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      clearTimeout(sessionTimer)
      const authUser = session?.user
      if (authUser) {
        // Profile queries call getSession internally. Start them in a later task,
        // after the SDK finishes dispatching this event under its auth lock.
        sessionTimer = setTimeout(() => {
          void resolveSession(authUser)
        }, 0)
      } else {
        void resolveSession(null)
      }
      if (event === 'SIGNED_OUT') {
        // Auth initializes outside RouterProvider; leave the mounted protected page on logout.
        window.location.replace('/login')
      }
    })

    return () => {
      clearTimeout(sessionTimer)
      subscription.unsubscribe()
    }
  }, [setSession])
}
