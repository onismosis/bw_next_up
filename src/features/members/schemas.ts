import { z } from 'zod'
import { INSTRUMENTS, VOCAL_PARTS } from '@/constants'

export const MemberUpdateSchema = z.object({
  vocal_parts: z.array(z.enum(VOCAL_PARTS)).optional(),
  instruments: z.array(z.enum(INSTRUMENTS)).optional(),
  contact: z.string().trim().max(200).nullable().optional(),
})

export type MemberUpdateValues = z.infer<typeof MemberUpdateSchema>
