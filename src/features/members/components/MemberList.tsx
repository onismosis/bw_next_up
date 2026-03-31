import { useState } from 'react'
import type { Volunteer } from '../api'
import { MemberCard } from './MemberCard'

type GroupView = 'all' | 'part' | 'instrument'

interface Props {
  volunteers: Volunteer[]
}

export function MemberList({ volunteers }: Props) {
  const [view, setView] = useState<GroupView>('all')

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['all', 'part', 'instrument'] as GroupView[]).map((v) => (
          <button
            key={v}
            onClick={() => {
              setView(v)
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              view === v
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {v === 'all' ? 'All' : v === 'part' ? 'By Part' : 'By Instrument'}
          </button>
        ))}
      </div>

      {view === 'all' && (
        <div className="space-y-2">
          {volunteers.map((v) => (
            <MemberCard key={v.id} volunteer={v} />
          ))}
        </div>
      )}

      {view === 'part' && <ByPartView volunteers={volunteers} />}
      {view === 'instrument' && <ByInstrumentView volunteers={volunteers} />}
    </div>
  )
}

function ByPartView({ volunteers }: Props) {
  const groups: Record<string, Volunteer[]> = {
    Soprano: [],
    Alto: [],
    Tenor: [],
    Unassigned: [],
  }

  for (const v of volunteers) {
    const key = v.vocal_part ?? 'Unassigned'
    ;(groups[key] ??= []).push(v)
  }

  return (
    <div className="space-y-6">
      {Object.entries(groups).map(([part, members]) =>
        members.length > 0 ? (
          <div key={part}>
            <h3 className="mb-2 text-sm font-semibold text-slate-500">
              {part} ({members.length})
            </h3>
            <div className="space-y-2">
              {members.map((v) => (
                <MemberCard key={v.id} volunteer={v} />
              ))}
            </div>
          </div>
        ) : null,
      )}
    </div>
  )
}

function ByInstrumentView({ volunteers }: Props) {
  const instruments = [
    'Keyboard',
    'Alt Keyboard',
    'Bass',
    'Drums',
    'Electric',
    'Saxophone',
    'Violin',
    'Unassigned',
  ]

  const groups: Record<string, Volunteer[]> = {}
  for (const inst of instruments) groups[inst] = []

  for (const v of volunteers) {
    if (v.instruments.length === 0) {
      groups.Unassigned?.push(v)
    } else {
      for (const inst of v.instruments) {
        ;(groups[inst] ??= []).push(v)
      }
    }
  }

  return (
    <div className="space-y-6">
      {Object.entries(groups).map(([inst, members]) =>
        members.length > 0 ? (
          <div key={inst}>
            <h3 className="mb-2 text-sm font-semibold text-slate-500">
              {inst} ({members.length})
            </h3>
            <div className="space-y-2">
              {members.map((v) => (
                <MemberCard key={v.id} volunteer={v} />
              ))}
            </div>
          </div>
        ) : null,
      )}
    </div>
  )
}
