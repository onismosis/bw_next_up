const YT_HOST_PATTERN = /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/

/**
 * Extracts the video id from common YouTube URL shapes:
 * youtube.com/watch?v=ID, youtu.be/ID, youtube.com/embed/ID,
 * youtube.com/shorts/ID and youtube.com/live/ID.
 */
export function getYouTubeVideoId(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
  if (!YT_HOST_PATTERN.test(parsed.hostname)) return null

  if (parsed.hostname === 'youtu.be') {
    const id = parsed.pathname.split('/')[1]
    return id ?? null
  }

  const vParam = parsed.searchParams.get('v')
  if (vParam) return vParam

  const segments = parsed.pathname.split('/').filter(Boolean)
  const markers = ['embed', 'shorts', 'live', 'v']
  const markerIndex = segments.findIndex((segment) => markers.includes(segment))
  if (markerIndex !== -1) {
    const id = segments[markerIndex + 1]
    if (id) return id
  }

  return null
}

/**
 * Thumbnail candidates in preference order: max resolution first, then
 * high quality as the fallback.
 */
export function getYouTubeThumbnailCandidates(videoId: string): string[] {
  return [
    `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
    `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  ]
}
