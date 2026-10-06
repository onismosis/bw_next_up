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
      className="h-28 w-48 rounded-lg border border-warm-green-950/15 object-cover"
    />
  )
}
