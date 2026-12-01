import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useSession } from '../hooks'
import { membershipDestination } from '../api'
import upNextLogo from '@/assets/up_next.webp'

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [params] = useSearchParams()
  const session = useSession()
  const next = params.get('next')

  const signIn = async (provider: 'google' | 'apple') => {
    setLoading(true)
    setError(null)
    if (next) sessionStorage.setItem('bw-auth-destination', next)
    else sessionStorage.removeItem('bw-auth-destination')
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/callback` },
    })
    if (authError) {
      setError(authError.message)
      setLoading(false)
    }
  }

  if (session.status !== 'loading' && session.status !== 'guest') {
    return <Navigate to={membershipDestination(session, next)} replace />
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050703]">
      <div className="glide-bg" aria-hidden="true">
        <div className="glide-bg-base" />
        <div className="glide-glow glide-glow-gold" />
        <div className="glide-glow glide-glow-teal" />
        <div className="glide-glow glide-glow-lime" />
        <div className="glide-vignette" />
      </div>

      <div className="relative z-10 w-full max-w-sm space-y-6 rounded-xl border border-white/10 bg-black/40 p-8 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col items-center gap-3">
          <img src={upNextLogo} alt="BW Next Up logo" className="h-16 w-auto" />
          <h1 className="text-center text-2xl font-bold text-white">BW Next Up</h1>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md bg-red-500/20 p-3 text-sm text-red-200 backdrop-blur-sm"
          >
            {error}
          </p>
        )}

        <div className="space-y-3">
          <button
            onClick={() => void signIn('google')}
            disabled={loading}
            className="w-full rounded-md bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
          >
            Continue with Google
          </button>
          <button
            onClick={() => void signIn('apple')}
            disabled={loading}
            className="w-full rounded-md border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-sm hover:bg-white/20 disabled:opacity-50"
          >
            Continue with Apple
          </button>
        </div>

        <div className="text-center">
          <Link
            to="/songs"
            className="text-sm text-white/70 underline-offset-4 hover:text-white hover:underline"
          >
            Continue as Guest
          </Link>
        </div>
      </div>
    </div>
  )
}
