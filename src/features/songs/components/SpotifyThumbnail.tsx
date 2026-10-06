import { useEffect, useState } from 'react'
import { getSpotifyThumbnail, isSpotifyUrl } from '../spotify'

export function SpotifyThumbnail({ url, alt }: { url: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!isSpotifyUrl(url)) return

    const controller = new AbortController()
    let active = true

    getSpotifyThumbnail(url, controller.signal)
      .then((thumbnail) => {
        if (active && thumbnail) setSrc(thumbnail)
      })
      .catch(() => {
        if (active) setFailed(true)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [url])

  if (failed || src === null) return null

  return (
    <img
      src={src}
      alt={alt}
      data-testid="spotify-thumbnail"
      loading="lazy"
      onError={() => {
        setFailed(true)
      }}
      className="h-28 w-48 rounded-lg border border-warm-green-950/15 object-cover"
    />
  )
}
