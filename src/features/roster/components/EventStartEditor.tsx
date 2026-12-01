import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { queryKeys } from '@/lib/queryKeys'
import type { Event } from '../api'

export function EventStartEditor({ event, onSaved }: { event: Event; onSaved: () => void }) {
  const [day, setDay] = useState(event.date)
  const [time, setTime] = useState('')
  const cache = useQueryClient()
  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('church_instant', { day, clock: time })
      if (error) throw error
      if (!data) throw new Error('Choose a time outside the daylight-saving transition.')
      const result = await supabase
        .from('events')
        .update({ date: day, time })
        .eq('id', event.id)
        .select('id')
        .single()
      if (result.error) throw result.error
    },
    onSuccess: async () => {
      await Promise.all(
        [queryKeys.events.all(), ['assignments'], ['notifications'], ['tally']].map((queryKey) =>
          cache.invalidateQueries({ queryKey }),
        ),
      )
      onSaved()
    },
  })
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <label className="block">
        Event date{' '}
        <input
          required
          type="date"
          value={day}
          onChange={(e) => {
            setDay(e.target.value)
          }}
        />
      </label>
      <label className="block">
        Start time in Toronto{' '}
        <input
          required
          type="time"
          value={time}
          onChange={(e) => {
            setTime(e.target.value)
          }}
        />
      </label>
      <button disabled={save.isPending}>Save event time</button>
      {save.isError && <p role="alert">{save.error.message}</p>}
    </form>
  )
}
