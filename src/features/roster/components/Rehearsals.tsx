import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

const zone = 'America/Toronto'
const clock = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: zone,
  hourCycle: 'h23',
})

export function Rehearsals({ eventId }: { eventId: number }) {
  const cache = useQueryClient()
  const key = ['rehearsals', eventId]
  const rows = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rehearsals')
        .select('id, starts_at')
        .eq('event_id', eventId)
        .order('starts_at')
      if (error) throw error
      return data
    },
  })
  const [editing, setEditing] = useState<number>()
  const [value, setValue] = useState('')
  const save = useMutation({
    mutationFn: async (remove?: number) => {
      if (remove !== undefined) {
        const { error } = await supabase
          .from('rehearsals')
          .delete()
          .eq('id', remove)
          .select('id')
          .single()
        if (error) throw error
      } else {
        const [day, time] = value.split('T')
        if (!day || !time) throw new Error('Enter a rehearsal date and time.')
        const { data: instant, error } = await supabase.rpc('church_instant', { day, clock: time })
        if (error) throw error
        if (!instant)
          throw new Error(
            'Choose an unambiguous Toronto time outside the daylight-saving transition.',
          )
        const table = supabase.from('rehearsals')
        const update =
          editing === undefined
            ? table.insert({ event_id: eventId, starts_at: instant })
            : table.update({ starts_at: instant }).eq('id', editing)
        const result = await update.select('id').single()
        if (result.error) throw result.error
      }
    },
    onSuccess: async () => {
      setEditing(undefined)
      setValue('')
      await cache.invalidateQueries({ queryKey: key })
    },
  })
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">Rehearsals · Toronto time</h3>
      {rows.isError && (
        <button onClick={() => void rows.refetch()}>Retry loading rehearsals</button>
      )}
      {rows.data?.map((r) => (
        <div key={r.id} className="flex gap-3">
          {clock.format(new Date(r.starts_at))}
          <button
            disabled={save.isPending}
            onClick={() => {
              setEditing(r.id)
              setValue(clock.format(new Date(r.starts_at)).replace(' ', 'T'))
            }}
          >
            Edit
          </button>
          <button
            disabled={save.isPending}
            onClick={() => {
              if (window.confirm('Cancel this rehearsal?')) save.mutate(r.id)
            }}
          >
            Cancel rehearsal
          </button>
        </div>
      ))}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(undefined)
        }}
      >
        <input
          aria-label="Rehearsal start in Toronto"
          type="datetime-local"
          required
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
          }}
        />
        <button disabled={save.isPending}>
          {editing === undefined ? 'Add rehearsal' : 'Save rehearsal'}
        </button>
        {editing !== undefined && (
          <button
            type="button"
            onClick={() => {
              setEditing(undefined)
              setValue('')
            }}
          >
            Discard edit
          </button>
        )}
      </form>
      {save.isError && <p role="alert">{save.error.message}</p>}
    </section>
  )
}
