import { useState, type KeyboardEvent } from 'react'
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

  const openPrimaryLink = () => {
    if (primaryLink) {
      window.open(primaryLink.url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div
      className={`rounded-lg border border-warm-green-950/15 bg-white p-4 space-y-2 ${
        primaryLink
          ? 'cursor-pointer transition hover:border-warm-green-950/25 hover:shadow-sm'
          : ''
      }`}
      role={primaryLink ? 'link' : undefined}
      tabIndex={primaryLink ? 0 : undefined}
      aria-label={primaryLink ? `Open ${song.title}` : undefined}
      onClick={primaryLink ? openPrimaryLink : undefined}
      onKeyDown={
        primaryLink
          ? (event: KeyboardEvent<HTMLDivElement>) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                openPrimaryLink()
              }
            }
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          {youTubeLink ? (
            <YouTubeThumbnail url={youTubeLink.url} alt={`${song.title} video thumbnail`} />
          ) : (
            spotifyLink && (
              <SpotifyThumbnail url={spotifyLink.url} alt={`${song.title} album art`} />
            )
          )}
          <div>
            <p className="font-semibold text-warm-green-950">{song.title}</p>
            {song.artist && <p className="text-sm text-warm-green-800/70">{song.artist}</p>}
          </div>
        </div>
        {hasActions && (
          <div className="flex gap-2 flex-shrink-0">
            {canEdit && onEdit && (
              <button
                onClick={(event) => {
                  event.stopPropagation()
                  onEdit()
                }}
                className="text-sm text-warm-green-600 hover:text-warm-green-800"
              >
                Edit
              </button>
            )}
            {canEdit && onDelete && (
              <button
                onClick={(event) => {
                  event.stopPropagation()
                  onDelete()
                }}
                className="text-sm text-burgundy-900 hover:text-burgundy-900"
              >
                Delete
              </button>
            )}
            {onRemove && (
              <button
                onClick={(event) => {
                  event.stopPropagation()
                  onRemove()
                }}
                className="text-sm text-burgundy-900 hover:text-burgundy-900"
              >
                {removeLabel ?? 'Remove'}
              </button>
            )}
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
              onClick={(event) => {
                event.stopPropagation()
              }}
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
            onClick={(event) => {
              event.stopPropagation()
              setShowLyrics(!showLyrics)
            }}
            className="text-sm text-warm-green-800/70 hover:text-warm-green-800"
          >
            {showLyrics ? '▼ Hide Lyrics' : '▶ Show Lyrics'}
          </button>
          {showLyrics && (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-warm-green-800">
              {song.lyrics}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
