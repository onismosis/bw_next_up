import DOMPurify from 'dompurify'
import { useState } from 'react'
import type { SongWithLinks } from '../api'

interface Props {
  song: SongWithLinks
  canEdit: boolean
  onEdit: () => void
  onDelete: () => void
}

const LINK_COLORS: Record<string, string> = {
  Spotify: 'bg-green-100 text-green-700',
  YouTube: 'bg-red-100 text-red-700',
  'Apple Music': 'bg-pink-100 text-pink-700',
  Other: 'bg-slate-100 text-slate-700',
}

export function SongCard({ song, canEdit, onEdit, onDelete }: Props) {
  const [showLyrics, setShowLyrics] = useState(false)

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{song.title}</p>
          {song.artist && <p className="text-sm text-slate-500">{song.artist}</p>}
        </div>
        {canEdit && (
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={onEdit} className="text-sm text-blue-600 hover:text-blue-700">
              Edit
            </button>
            <button onClick={onDelete} className="text-sm text-red-500 hover:text-red-700">
              Delete
            </button>
          </div>
        )}
      </div>

      {song.song_links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {song.song_links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${LINK_COLORS[link.type] ?? LINK_COLORS.Other ?? ''}`}
            >
              {link.type}
            </a>
          ))}
        </div>
      )}

      {song.lyrics && (
        <div>
          <button
            onClick={() => {
              setShowLyrics(!showLyrics)
            }}
            className="text-sm text-slate-500 hover:text-slate-700"
          >
            {showLyrics ? '▼ Hide Lyrics' : '▶ Show Lyrics'}
          </button>
          {showLyrics && (
            <div
              className="mt-2 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(song.lyrics) }}
            />
          )}
        </div>
      )}
    </div>
  )
}
