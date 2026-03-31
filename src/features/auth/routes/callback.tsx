import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { getCurrentVolunteer } from '../api'

export default function CallbackPage() {
  const navigate = useNavigate()

  useEffect(() => {
    const handle = async () => {
      const { data, error } = await supabase.auth.exchangeCodeForSession(window.location.search)

      if (error) {
        void navigate('/login')
        return
      }

      const volunteer = await getCurrentVolunteer(data.user.id)
      if (volunteer?.role === 'admin') {
        void navigate('/admin/roster')
      } else {
        void navigate('/member/schedule')
      }
    }

    void handle()
  }, [navigate])

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-slate-500">Signing you in…</p>
    </div>
  )
}
