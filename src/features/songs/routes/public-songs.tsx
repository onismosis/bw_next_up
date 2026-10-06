import { Link } from 'react-router-dom'
import MemberSongsPage from './member-songs'

export default function PublicSongsPage() {
  return (
    <div className="min-h-screen bg-warm-green-cream">
      <nav className="border-b border-warm-green-950 bg-warm-green-950">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="font-spartan text-lg font-bold uppercase tracking-tight text-white">
            BW Next Up
          </span>
          <Link to="/login" className="text-sm text-warm-green-cream/80 hover:text-white">
            Sign in
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <MemberSongsPage />
      </main>
    </div>
  )
}
