import { Link } from 'react-router-dom'
import MemberSongsPage from './member-songs'

export default function PublicSongsPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="font-bold text-slate-900">BW Next Up</span>
          <Link to="/login" className="text-sm text-slate-500 hover:text-slate-700">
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
