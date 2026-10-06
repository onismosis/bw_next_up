import { useState } from 'react'
import type { TallyRow } from '../api'
import type { AssignmentRole } from '@/constants'

type SortKey = 'name' | 'lead_count' | 'bgv_count' | 'instrumentalist_count' | 'total'
type RoleFilter = AssignmentRole | 'all'

const ROLE_COUNT_KEYS = {
  Lead: 'lead_count',
  BGV: 'bgv_count',
  Instrumentalist: 'instrumentalist_count',
} as const

interface Props {
  rows: TallyRow[]
}

export function TallyTable({ rows }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('total')
  const [sortAsc, setSortAsc] = useState(false)
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc)
    else {
      setSortKey(key)
      setSortAsc(false)
    }
  }

  const filteredRows = rows.map((row) =>
    roleFilter === 'all' ? row : { ...row, total: row[ROLE_COUNT_KEYS[roleFilter]] },
  )
  const sorted = filteredRows.sort((a, b) => {
    const av = a[sortKey]
    const bv = b[sortKey]
    if (typeof av === 'string' && typeof bv === 'string') {
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av)
    }
    return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number)
  })

  const roleFilters: { label: string; value: RoleFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Lead', value: 'Lead' },
    { label: 'BGV', value: 'BGV' },
    { label: 'Instrumentalist', value: 'Instrumentalist' },
  ]

  const col = (key: SortKey, label: string) => (
    <th
      className="cursor-pointer px-4 py-2 text-left text-xs font-semibold text-warm-green-800/70 hover:text-warm-green-800"
      onClick={() => {
        handleSort(key)
      }}
    >
      {label} {sortKey === key ? (sortAsc ? '▲' : '▼') : ''}
    </th>
  )

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {roleFilters.map((f) => (
          <button
            key={f.value}
            onClick={() => {
              setRoleFilter(f.value)
              if (
                f.value !== 'all' &&
                sortKey !== 'name' &&
                sortKey !== 'total' &&
                sortKey !== ROLE_COUNT_KEYS[f.value]
              ) {
                setSortKey('total')
              }
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              roleFilter === f.value
                ? 'bg-warm-green-600 text-white'
                : 'bg-warm-green-600/10 text-warm-green-800 hover:bg-warm-green-600/20'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-warm-green-950/15">
        <table className="w-full text-sm">
          <thead className="bg-warm-green-cream">
            <tr>
              {col('name', 'Name')}
              {(roleFilter === 'all' || roleFilter === 'Lead') && col('lead_count', 'Lead')}
              {(roleFilter === 'all' || roleFilter === 'BGV') && col('bgv_count', 'BGV')}
              {(roleFilter === 'all' || roleFilter === 'Instrumentalist') &&
                col('instrumentalist_count', 'Instr.')}
              {col('total', 'Total')}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr
                key={row.id}
                className="border-t border-warm-green-950/10 hover:bg-warm-green-cream"
              >
                <td className="px-4 py-2 font-medium text-warm-green-950">{row.name}</td>
                {(roleFilter === 'all' || roleFilter === 'Lead') && (
                  <td className="px-4 py-2 text-warm-green-800">{row.lead_count}</td>
                )}
                {(roleFilter === 'all' || roleFilter === 'BGV') && (
                  <td className="px-4 py-2 text-warm-green-800">{row.bgv_count}</td>
                )}
                {(roleFilter === 'all' || roleFilter === 'Instrumentalist') && (
                  <td className="px-4 py-2 text-warm-green-800">{row.instrumentalist_count}</td>
                )}
                <td className="px-4 py-2 font-semibold text-warm-green-950">{row.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
