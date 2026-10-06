interface Props {
  grantedUntil: string
}

export function EditorGrantBanner({ grantedUntil }: Props) {
  const formatted = new Date(grantedUntil).toLocaleString('default', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="rounded-lg border border-accent-gold/40 bg-accent-gold/15 px-4 py-3 text-sm text-accent-ochre">
      ✏️ Song editing enabled — expires {formatted}
    </div>
  )
}
