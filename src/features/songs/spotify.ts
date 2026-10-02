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

interface SpotifyOEmbed {
  title: string | null
  thumbnail_url: string | null
}

async function fetchSpotifyOEmbed(url: string, signal?: AbortSignal): Promise<SpotifyOEmbed> {
  const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
    signal,
  })
  if (!res.ok) throw new Error('Spotify oEmbed request failed')

  const data = (await res.json()) as { title?: unknown; thumbnail_url?: unknown }
  return {
    title: typeof data.title === 'string' ? data.title : null,
    thumbnail_url: typeof data.thumbnail_url === 'string' ? data.thumbnail_url : null,
  }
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
  const data = await fetchSpotifyOEmbed(url, signal)
  return data.thumbnail_url
}

export interface SpotifyInfo {
  title: string | null
  /** Spotify's oEmbed response does not expose the artist. */
  author: null
}

/**
 * Looks up a Spotify resource's title. Spotify's public oEmbed response omits
 * the artist, so `author` is always null; resolving artists would require the
 * authenticated Web API.
 */
export async function getSpotifyInfo(
  url: string,
  signal?: AbortSignal,
): Promise<SpotifyInfo | null> {
  if (!isSpotifyUrl(url)) return null
  const data = await fetchSpotifyOEmbed(url, signal)
  return { title: data.title, author: null }
}
