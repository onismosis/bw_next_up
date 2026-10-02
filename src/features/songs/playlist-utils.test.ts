import { describe, expect, it } from 'vitest'
import type { Playlist } from './api'
import { defaultPlaylistName } from './playlist-utils'

function playlist(name: string, id = 1): Playlist {
  return { id, name, created_at: '2026-01-01T00:00:00Z' }
}

describe('defaultPlaylistName', () => {
  it('starts at playlist-1 with no playlists', () => {
    expect(defaultPlaylistName([])).toBe('playlist-1')
  })

  it('continues the sequence after existing playlist-n names', () => {
    expect(defaultPlaylistName([playlist('playlist-1'), playlist('playlist-2')])).toBe('playlist-3')
  })

  it('continues from the highest playlist-n even with gaps', () => {
    expect(defaultPlaylistName([playlist('playlist-1'), playlist('playlist-7')])).toBe('playlist-8')
  })

  it('ignores unrelated names', () => {
    expect(defaultPlaylistName([playlist('Sunday Set'), playlist('playlist-2')])).toBe('playlist-3')
  })

  it('counts non-default names when no playlist-n exists', () => {
    expect(defaultPlaylistName([playlist('Sunday Set'), playlist('Praise')])).toBe('playlist-3')
  })

  it('is case-insensitive for the default prefix', () => {
    expect(defaultPlaylistName([playlist('Playlist-4')])).toBe('playlist-5')
  })
})
