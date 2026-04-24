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
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void resolveSession(session?.user ?? null)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [setSession])
}
