import { supabase } from '@/lib/supabase'
import type { Tables, Inserts, Updates } from '@/lib/supabase'
import { z } from 'zod'

export type Song = Tables<'songs'>
export type SongLink = Tables<'song_links'>
export type SongEditorGrant = Tables<'song_editor_grants'>
export type Playlist = Tables<'playlists'>
export type PlaylistSong = Tables<'playlist_songs'>

export type SongWithLinks = Song & { song_links: SongLink[] }
export type PlaylistWithSongs = Playlist & {
  playlist_songs: (PlaylistSong & {
    songs: { id: number; title: string; artist: string | null } | null
  })[]
}
type SongLinkInput = Omit<Inserts<'song_links'>, 'id' | 'song_id'>
const SongIdSchema = z.object({ id: z.number() })
const SongEditorExpirySchema = z.object({ expires_at: z.string() }).nullable()

async function getSongById(id: number): Promise<SongWithLinks> {
  const { data, error } = await supabase
    .from('songs')
    .select('*, song_links(*)')
    .eq('id', id)
    .single()

  if (error) throw error
  return data as SongWithLinks
}

export async function getSongs(): Promise<SongWithLinks[]> {
  const { data, error } = await supabase.from('songs').select('*, song_links(*)').order('title')
  if (error) throw error
  return data as SongWithLinks[]
}

export async function createSong(
  payload: Omit<Inserts<'songs'>, 'id' | 'created_at'>,
  links: SongLinkInput[],
): Promise<SongWithLinks> {
  const { data, error } = await supabase.from('songs').insert(payload).select().single()
  if (error) throw error

  const { id: songId } = SongIdSchema.parse(data)

  if (links.length > 0) {
    const { error: linksError } = await supabase
      .from('song_links')
      .insert(links.map((link) => ({ ...link, song_id: songId })))
    if (linksError) throw linksError
  }

  return getSongById(songId)
}

export async function updateSong(
  id: number,
  patch: Omit<Updates<'songs'>, 'id'>,
  links: SongLinkInput[],
): Promise<SongWithLinks> {
  const { data, error } = await supabase.from('songs').update(patch).eq('id', id).select().single()
  if (error) throw error

  const { id: songId } = SongIdSchema.parse(data)

  const { error: deleteLinksError } = await supabase.from('song_links').delete().eq('song_id', id)
  if (deleteLinksError) throw deleteLinksError

  if (links.length > 0) {
    const { error: insertLinksError } = await supabase
      .from('song_links')
      .insert(links.map((link) => ({ ...link, song_id: id })))
    if (insertLinksError) throw insertLinksError
  }

  return getSongById(songId)
}

export async function deleteSong(id: number): Promise<void> {
  const { error } = await supabase.from('songs').delete().eq('id', id)
  if (error) throw error
}

export async function createSongLink(
  payload: Omit<Inserts<'song_links'>, 'id'>,
): Promise<SongLink> {
  const { data, error } = await supabase.from('song_links').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function deleteSongLink(id: number): Promise<void> {
  const { error } = await supabase.from('song_links').delete().eq('id', id)
  if (error) throw error
}

export async function getPlaylists(): Promise<PlaylistWithSongs[]> {
  const { data, error } = await supabase
    .from('playlists')
    .select('*, playlist_songs(*, songs(id, title, artist))')
    .order('created_at')
  if (error) throw error
  return data as PlaylistWithSongs[]
}

export async function createPlaylist(name: string): Promise<Playlist> {
  const { data, error } = await supabase.from('playlists').insert({ name }).select().single()
  if (error) throw error
  return data
}

export async function deletePlaylist(id: number): Promise<void> {
  const { error } = await supabase.from('playlists').delete().eq('id', id)
  if (error) throw error
}

export async function addSongToPlaylist(playlistId: number, songId: number): Promise<void> {
  const { error } = await supabase
    .from('playlist_songs')
    .upsert({ playlist_id: playlistId, song_id: songId }, { onConflict: 'playlist_id,song_id' })
  if (error) throw error
}

export async function removeSongFromPlaylist(playlistId: number, songId: number): Promise<void> {
  const { error } = await supabase
    .from('playlist_songs')
    .delete()
    .eq('playlist_id', playlistId)
    .eq('song_id', songId)
  if (error) throw error
}

export async function getActiveGrants(): Promise<SongEditorGrant[]> {
  const { data, error } = await supabase
    .from('song_editor_grants')
    .select('*')
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
  if (error) throw error
  return data
}

async function syncSongEditorExpiry(volunteerId: number): Promise<void> {
  // RLS reads one expiry, so it must cover every unrevoked, unexpired grant.
  const { data: grant, error } = await supabase
    .from('song_editor_grants')
    .select('expires_at')
    .eq('volunteer_id', volunteerId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error

  const activeGrant = SongEditorExpirySchema.parse(grant)
  const { error: updateError } = await supabase
    .from('volunteers')
    .update({ song_editor_granted_until: activeGrant?.expires_at ?? null })
    .eq('id', volunteerId)
  if (updateError) throw updateError
}

export async function grantSongEditor(
  volunteerId: number,
  expiresAt: string,
  grantedBy: number,
): Promise<void> {
  const { error: grantError } = await supabase.from('song_editor_grants').insert({
    volunteer_id: volunteerId,
    granted_by: grantedBy,
    expires_at: expiresAt,
  })
  if (grantError) throw grantError

  await syncSongEditorExpiry(volunteerId)
}

export async function revokeSongEditor(grantId: number, volunteerId: number): Promise<void> {
  const { error: revokeError } = await supabase
    .from('song_editor_grants')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', grantId)
  if (revokeError) throw revokeError

  await syncSongEditorExpiry(volunteerId)
}
