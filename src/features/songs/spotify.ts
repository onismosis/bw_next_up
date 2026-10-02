const SPOTIFY_HOST = 'open.spotify.com'

/**
 * Returns true when the URL points at an open.spotify.com resource that the
 * public oEmbed endpoint can resolve (track, album, playlist, episode, ...).
 */
export function isSpotifyUrl(url: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
  return parsed.hostname === SPOTIFY_HOST
}

/**
 * Fetches the cover art URL for a Spotify resource using the public oEmbed
 * endpoint. Throws when the request fails so callers can decide on a fallback.
 */
export async function getSpotifyThumbnail(
  url: string,
  signal?: AbortSignal,
): Promise<string | null> {
  if (!isSpotifyUrl(url)) return null

  const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
    signal,
  })
  if (!res.ok) throw new Error('Spotify oEmbed request failed')

  const data = (await res.json()) as { thumbnail_url?: unknown }
  return typeof data.thumbnail_url === 'string' ? data.thumbnail_url : null
}
