import { useState } from 'react'
import type { SongWithLinks } from '../api'
import { getYouTubeVideoId } from '../youtube'
import { isSpotifyUrl } from '../spotify'
import { YouTubeThumbnail } from './YouTubeThumbnail'
import { SpotifyThumbnail } from './SpotifyThumbnail'

interface Props {
  song: SongWithLinks
  canEdit?: boolean
  onEdit?: () => void
  onDelete?: () => void
  onRemove?: () => void
  removeLabel?: string
}

const LINK_COLORS: Record<string, string> = {
  Spotify: 'bg-cool-teal/20 text-cool-pine-800',
  YouTube: 'bg-burgundy-900/15 text-burgundy-900',
  'Apple Music': 'bg-burgundy-900/15 text-burgundy-900',
  Other: 'bg-warm-green-600/10 text-warm-green-800',
}

export function SongCard({
  song,
  canEdit = false,
  onEdit,
  onDelete,
  onRemove,
  removeLabel,
}: Props) {
  const [showLyrics, setShowLyrics] = useState(false)
  const youTubeLink = song.song_links.find((link) => getYouTubeVideoId(link.url) !== null)
  const spotifyLink = song.song_links.find((link) => isSpotifyUrl(link.url))
  const primaryLink = song.song_links[0]
  const hasEditActions = canEdit && (onEdit !== undefined || onDelete !== undefined)
  const hasActions = hasEditActions || onRemove !== undefined

  return (
    <article className="space-y-2 rounded-lg border border-warm-green-950/15 bg-white p-3 sm:p-4">
      <div className="flex min-w-0 items-start gap-3">
        {youTubeLink ? (
          <YouTubeThumbnail url={youTubeLink.url} alt={`${song.title} video thumbnail`} />
        ) : (
          spotifyLink && <SpotifyThumbnail url={spotifyLink.url} alt={`${song.title} album art`} />
        )}
        <div className="min-w-0 wrap-anywhere">
          <h3 className="font-semibold leading-snug text-warm-green-950">
            {primaryLink ? (
              <a
                href={primaryLink.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${song.title}`}
                className="flex min-h-11 items-center hover:underline"
              >
                {song.title}
              </a>
            ) : (
              song.title
            )}
          </h3>
          {song.artist && (
            <p className="min-h-11 px-1 text-sm text-warm-green-800/70">{song.artist}</p>
          )}
        </div>
      </div>
      {hasActions && (
        <div className="flex flex-wrap gap-x-3 border-t border-warm-green-950/10 pt-1">
          {canEdit && onEdit && (
            <button
              onClick={onEdit}
              className="min-h-11 px-1 text-sm text-warm-green-600 hover:text-warm-green-800"
            >
              Edit
            </button>
          )}
          {canEdit && onDelete && (
            <button
              onClick={onDelete}
              className="min-h-11 px-1 text-sm text-burgundy-900 hover:text-burgundy-900"
            >
              Delete
            </button>
          )}
          {onRemove && (
            <button
              onClick={onRemove}
              className="min-h-11 px-1 text-sm text-burgundy-900 hover:text-burgundy-900"
            >
              {removeLabel ?? 'Remove'}
            </button>
          )}
        </div>
      )}

      {song.song_links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {song.song_links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${LINK_COLORS[link.type] ?? LINK_COLORS.Other ?? ''}`}
            >
              {link.type}
            </a>
          ))}
        </div>
      )}

      {song.lyrics && (
        <div>
          <button
            aria-expanded={showLyrics}
            onClick={() => {
              setShowLyrics(!showLyrics)
            }}
            className="min-h-11 px-1 text-sm text-warm-green-800/70 hover:text-warm-green-800"
          >
            {showLyrics ? 'Hide Lyrics' : 'Show Lyrics'}
          </button>
          {showLyrics && (
            <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-warm-green-800">
              {song.lyrics}
            </p>
          )}
        </div>
      )}
    </article>
  )
}
