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
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      ✏️ Song editing enabled — expires {formatted}
    </div>
  )
}
