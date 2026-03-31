import { z } from 'zod'

export const BlockoutSchema = z
  .object({
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date'),
    reason: z.string().trim().min(1, 'Reason is required').max(500),
  })
  .refine((value) => value.end_date >= value.start_date, {
    message: 'End date must be on or after start date',
    path: ['end_date'],
  })

export type BlockoutFormValues = z.infer<typeof BlockoutSchema>
