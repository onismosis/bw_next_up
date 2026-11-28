import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { membershipHome, resolveMembership } from '../api'
import { useSession } from '../hooks'
import { useAuthStore } from '../store'

export default function MembershipPage() {
  const session = useSession()
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const setSession = useAuthStore((state) => state.setSession)

  async function checkStatus() {
    setChecking(true)
    setError('')
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()
      if (authError) throw authError
      setSession(user ? await resolveMembership(user.id) : { status: 'guest' })
    } catch {
      setError('Could not check your request. Try again.')
    } finally {
      setChecking(false)
    }
  }

  if (session.status === 'guest' || session.status === 'authenticated') {
    return <Navigate to={membershipHome(session)} replace />
  }

  return (
    <main className="min-h-screen bg-warm-green-cream px-6 py-16 text-warm-green-950">
      <section className="mx-auto max-w-md space-y-5">
        <h1 className="font-spartan text-2xl font-bold">
          {session.status === 'declined'
            ? 'Request declined'
            : session.status === 'pending'
              ? 'Request received'
              : 'Membership status'}
        </h1>
        <p role="status">
          {session.status === 'declined'
            ? 'An admin declined your membership request.'
            : session.status === 'pending'
              ? 'A Builders Worship admin will review your request.'
              : session.status === 'error'
                ? session.message
                : 'Checking your membership…'}
        </p>
        {error && (
          <p role="alert" className="text-burgundy-900">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <button
            type="button"
            disabled={checking}
            onClick={() => void checkStatus()}
            className="min-h-11 rounded-lg bg-warm-green-800 px-4 text-white disabled:opacity-50"
          >
            {checking ? 'Checking…' : 'Check status'}
          </button>
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => void supabase.auth.signOut()}
          >
            Sign out
          </button>
          <Link className="underline" to="/songs">
            Browse songs
          </Link>
        </div>
      </section>
    </main>
  )
}
