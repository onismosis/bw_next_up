import { getSpotifyInfo, isSpotifyUrl } from './spotify'
import { getYouTubeInfo } from './youtube'

export interface LinkInfo {
  title: string | null
  author: string | null
}

/**
 * Resolves song metadata from a supported streaming URL using public oEmbed
 * endpoints. Spotify yields a title only; YouTube yields a title and channel.
 * Returns null for unsupported hosts.
 */
export async function getLinkInfo(url: string, signal?: AbortSignal): Promise<LinkInfo | null> {
  if (isSpotifyUrl(url)) return getSpotifyInfo(url, signal)
  return getYouTubeInfo(url, signal)
}
