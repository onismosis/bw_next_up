import { useSession } from '@/features/auth/hooks'
import { useSongs } from '../hooks'
import { SongList } from '../components/SongList'
import { EditorGrantBanner } from '../components/EditorGrantBanner'

export default function MemberSongsPage() {
  const session = useSession()
  const { data: songs = [], isLoading } = useSongs()

  const isGrantedEditor =
    session.status === 'authenticated' &&
    session.grantedUntil != null &&
    new Date(session.grantedUntil) > new Date()

  const grantedUntil = session.status === 'authenticated' ? session.grantedUntil : null

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-warm-green-950">Songs</h1>

      {isGrantedEditor && grantedUntil && <EditorGrantBanner grantedUntil={grantedUntil} />}

      {isLoading && <p className="text-warm-green-800/70">Loading…</p>}
      <SongList
        songs={songs}
        canEdit={isGrantedEditor}
        canEditPlaylists={session.status === 'authenticated'}
        grantedUntil={grantedUntil}
      />
    </div>
  )
}
