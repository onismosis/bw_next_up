import { Modal } from '@/shared/ui/Modal'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { BlockoutSchema, type BlockoutFormValues } from '../schemas'
import { useCreateBlockout, useUpdateBlockout } from '../hooks'
import type { Blockout } from '../api'

interface Props {
  volunteerId: number
  existing?: Blockout
  onClose: () => void
  onSaved: (blockout: Blockout) => void
}

export function BlockoutForm({ volunteerId, existing, onClose, onSaved }: Props) {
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
      update.mutate({ id: existing.id, patch: data }, { onSuccess: onSaved })
    } else {
      create.mutate({ ...data, volunteer_id: volunteerId }, { onSuccess: onSaved })
    }
  }

  return (
    <Modal title={existing ? 'Edit Blockout' : 'Add Blockout'} onClose={onClose}>
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4"
      >
        {(create.isError || update.isError) && (
          <p role="alert" className="text-sm text-burgundy-900">
            Could not save the blockout. Try again.
          </p>
        )}
        <div>
          <label
            htmlFor="blockout-start_date"
            className="mb-1 block text-sm font-medium text-warm-green-800"
          >
            Start Date
          </label>
          <input
            type="date"
            id="blockout-start_date"
            {...register('start_date')}
            className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base"
          />
          {errors.start_date && (
            <p className="mt-1 text-xs text-burgundy-900">{errors.start_date.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="blockout-end_date"
            className="mb-1 block text-sm font-medium text-warm-green-800"
          >
            End Date
          </label>
          <input
            type="date"
            id="blockout-end_date"
            {...register('end_date')}
            className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base"
          />
          {errors.end_date && (
            <p className="mt-1 text-xs text-burgundy-900">{errors.end_date.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="blockout-reason"
            className="mb-1 block text-sm font-medium text-warm-green-800"
          >
            Reason
          </label>
          <textarea
            id="blockout-reason"
            {...register('reason')}
            rows={3}
            className="w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base"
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
    </Modal>
  )
}
