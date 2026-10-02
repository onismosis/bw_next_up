import { z } from 'zod'
import { LINK_TYPES } from '@/constants'

const safeUrl = z.url().refine((value: string) => {
  try {
    const protocol = new URL(value).protocol
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}, 'URL must use http or https')

export const SongLinkSchema = z.object({
  type: z.enum(LINK_TYPES),
  url: z.union([safeUrl, z.literal('')]),
})

export const SongSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  artist: z.string().trim().max(200).optional(),
  lyrics: z.string().max(10_000).optional(),
  links: z.array(SongLinkSchema).max(10),
})

export type SongFormValues = z.infer<typeof SongSchema>
export type SongLinkValues = z.infer<typeof SongLinkSchema>
