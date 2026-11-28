import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

export function AdminView({
  title,
  mine,
  team,
}: {
  title: string
  mine: ReactNode
  team: ReactNode
}) {
  const [params] = useSearchParams()
  const view = params.get('view') === 'mine' ? 'mine' : 'team'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-warm-green-950">{title}</h1>
        <nav
          aria-label={`${title} view`}
          className="flex rounded-lg border border-warm-green-950/15 bg-white p-0.5 text-sm"
        >
          {(['mine', 'team'] as const).map((option) => {
            const search = new URLSearchParams(params)
            search.set('view', option)
            return (
              <Link
                key={option}
                to={{ search: search.toString() }}
                aria-current={view === option ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center rounded-md px-3 font-medium capitalize ${
                  view === option
                    ? 'bg-warm-green-600 text-white'
                    : 'text-warm-green-800 hover:bg-warm-green-cream'
                }`}
              >
                {option}
              </Link>
            )
          })}
        </nav>
      </div>
      {view === 'mine' ? mine : team}
    </div>
  )
}
