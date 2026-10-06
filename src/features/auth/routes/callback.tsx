import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { ensureVolunteer } from '../api'

export default function CallbackPage() {
  const navigate = useNavigate()

  useEffect(() => {
    let cancelled = false

    const handle = async () => {
      try {
        const code = new URLSearchParams(window.location.search).get('code')

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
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

        const volunteer = await ensureVolunteer(authUser)

        if (!cancelled) {
          void navigate(volunteer.role === 'admin' ? '/admin/roster' : '/member/schedule', {
            replace: true,
          })
        }
      } catch {
        if (!cancelled) {
          void navigate('/login', { replace: true })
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
