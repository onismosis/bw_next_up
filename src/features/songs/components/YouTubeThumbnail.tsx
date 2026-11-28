import { useState } from 'react'
import { getYouTubeThumbnailCandidates, getYouTubeVideoId } from '../youtube'

export function YouTubeThumbnail({ url, alt }: { url: string; alt: string }) {
  const videoId = getYouTubeVideoId(url)
  const candidates = videoId ? getYouTubeThumbnailCandidates(videoId) : []
  const [candidateIndex, setCandidateIndex] = useState(0)

  if (candidates.length === 0 || candidateIndex >= candidates.length) return null

  return (
    <img
      src={candidates[candidateIndex]}
      alt={alt}
      data-testid="youtube-thumbnail"
      loading="lazy"
      onError={() => {
        setCandidateIndex((index) => index + 1)
      }}
      className="h-14 w-20 shrink-0 rounded-lg sm:h-20 sm:w-32 border border-warm-green-950/15 object-cover"
    />
  )
}
