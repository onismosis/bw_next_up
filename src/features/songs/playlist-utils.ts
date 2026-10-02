import type { Playlist } from './api'

const DEFAULT_NAME_PATTERN = /^playlist-(\d+)$/i

/**
 * The create-playlist input defaults to `playlist-n` (greyed out) where n
 * continues the highest existing playlist-n sequence; if none exist yet the
 * increment starts at the playlist count plus one.
 */
export function defaultPlaylistName(existing: Playlist[]): string {
  let highest = 0
  for (const playlist of existing) {
    const match = DEFAULT_NAME_PATTERN.exec(playlist.name.trim())
    if (match) {
      highest = Math.max(highest, Number(match[1]))
    }
  }
  if (highest > 0) return `playlist-${String(highest + 1)}`
  return `playlist-${String(existing.length + 1)}`
}
