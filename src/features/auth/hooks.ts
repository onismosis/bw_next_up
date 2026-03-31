import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { getCurrentVolunteer, upsertVolunteer } from './api'
import { useAuthStore } from './store'

export function useSession() {
  return useAuthStore((state) => state.session)
}

export function useInitAuth() {
  const setSession = useAuthStore((state) => state.setSession)

  useEffect(() => {
    const resolveSession = async (authUser: { id: string } | null) => {
      if (!authUser) {
        setSession({ status: 'guest' })
        return
      }

      try {
        let volunteer = await getCurrentVolunteer(authUser.id)

        if (!volunteer) {
          const userMeta = (await supabase.auth.getUser()).data.user?.user_metadata as
            | { full_name?: string; email?: string; avatar_url?: string }
            | undefined
          volunteer = await upsertVolunteer(
            authUser.id,
            userMeta?.full_name ?? userMeta?.email ?? 'Unknown',
            userMeta?.email ?? '',
            userMeta?.avatar_url ?? null,
          )
        }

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
