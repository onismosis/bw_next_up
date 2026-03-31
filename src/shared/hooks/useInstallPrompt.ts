import { useEffect, useRef, useState } from 'react'

export function useInstallPrompt() {
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null)
  const [isInstallable, setIsInstallable] = useState(false)

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      promptRef.current = e as BeforeInstallPromptEvent
      setIsInstallable(true)
    }

    window.addEventListener('beforeinstallprompt', handler)
    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
    }
  }, [])

  const prompt = async () => {
    if (!promptRef.current) return
    await promptRef.current.prompt()
    promptRef.current = null
    setIsInstallable(false)
  }

  return { isInstallable, prompt }
}

// Extend Window to include BeforeInstallPromptEvent (not in standard TS lib)
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
}
