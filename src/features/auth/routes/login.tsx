import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import upNextLogo from '@/assets/up_next.webp'

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const signIn = async (provider: 'google' | 'apple') => {
    setLoading(true)
    setError(null)
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/callback` },
    })
    if (authError) {
      setError(authError.message)
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="w-full max-w-sm space-y-6 rounded-xl bg-white p-8 shadow-md">
        <div className="flex flex-col items-center gap-3">
          <img src={upNextLogo} alt="BW Next Up logo" className="h-16 w-auto" />
          <h1 className="text-center text-2xl font-bold text-slate-900">BW Next Up</h1>
        </div>

        {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div className="space-y-3">
          <button
            onClick={() => void signIn('google')}
            disabled={loading}
            className="w-full rounded-md border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Continue with Google
          </button>
          <button
            onClick={() => void signIn('apple')}
            disabled={loading}
            className="w-full rounded-md bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Continue with Apple
          </button>
        </div>

        <div className="text-center">
          <Link to="/songs" className="text-sm text-slate-500 hover:text-slate-700">
            Continue as Guest
          </Link>
        </div>
      </div>
    </div>
  )
}
