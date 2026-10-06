import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { INSTRUMENTS, VOCAL_PARTS } from '@/constants'
import type { Updates } from '@/lib/supabase'
import { MemberUpdateSchema, type MemberUpdateValues } from '../schemas'
import { useUpdateVolunteer } from '../hooks'
import type { Volunteer } from '../api'

interface Props {
  volunteer: Volunteer
  onClose: () => void
}

export function MemberEditDialog({ volunteer, onClose }: Props) {
  const { mutate, isPending } = useUpdateVolunteer()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(MemberUpdateSchema),
    defaultValues: {
      vocal_part: volunteer.vocal_part ?? undefined,
      instruments: (volunteer.instruments as MemberUpdateValues['instruments']) ?? [],
      contact: volunteer.contact ?? '',
    },
  })

  const onSubmit = (data: MemberUpdateValues) => {
    // exactOptionalPropertyTypes: only send fields the form actually set.
    const patch: Omit<Updates<'volunteers'>, 'id'> = {}
    if (data.vocal_part !== undefined) patch.vocal_part = data.vocal_part
    if (data.instruments !== undefined) patch.instruments = data.instruments
    if (data.contact !== undefined) patch.contact = data.contact
    mutate({ id: volunteer.id, patch }, { onSuccess: onClose })
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 className="mb-4 text-lg font-semibold text-warm-green-950">Edit {volunteer.name}</h2>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-warm-green-800">Vocal Part</label>
            <select
              {...register('vocal_part', {
                setValueAs: (value: string) => (value === '' ? null : value),
              })}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
            >
              <option value="">None</option>
              {VOCAL_PARTS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {errors.vocal_part && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.vocal_part.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-warm-green-800">
              Instruments
            </label>
            <div className="grid grid-cols-2 gap-2">
              {INSTRUMENTS.map((inst) => (
                <label key={inst} className="flex items-center gap-2 text-sm text-warm-green-800">
                  <input type="checkbox" value={inst} {...register('instruments')} />
                  {inst}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-warm-green-800">Contact</label>
            <input
              type="text"
              {...register('contact')}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
            />
            {errors.contact && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.contact.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm text-warm-green-800 hover:bg-warm-green-cream"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
