import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { BlockoutSchema, type BlockoutFormValues } from '../schemas'
import { useCreateBlockout, useUpdateBlockout } from '../hooks'
import type { Blockout } from '../api'

interface Props {
  volunteerId: number
  existing?: Blockout
  onClose: () => void
}

export function BlockoutForm({ volunteerId, existing, onClose }: Props) {
  const create = useCreateBlockout()
  const update = useUpdateBlockout()
  const isPending = create.isPending || update.isPending

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BlockoutFormValues>({
    resolver: zodResolver(BlockoutSchema),
    defaultValues: {
      start_date: existing?.start_date ?? '',
      end_date: existing?.end_date ?? '',
      reason: existing?.reason ?? '',
    },
  })

  const onSubmit = (data: BlockoutFormValues) => {
    if (existing) {
      update.mutate({ id: existing.id, patch: data }, { onSuccess: onClose })
    } else {
      create.mutate({ ...data, volunteer_id: volunteerId }, { onSuccess: onClose })
    }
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
        <h2 className="mb-4 text-lg font-semibold text-warm-green-950">
          {existing ? 'Edit Blockout' : 'Add Blockout'}
        </h2>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-warm-green-800">Start Date</label>
            <input
              type="date"
              {...register('start_date')}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
            />
            {errors.start_date && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.start_date.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-warm-green-800">End Date</label>
            <input
              type="date"
              {...register('end_date')}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
            />
            {errors.end_date && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.end_date.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-warm-green-800">Reason</label>
            <textarea
              {...register('reason')}
              rows={3}
              className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-sm"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-burgundy-900">{errors.reason.message}</p>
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
