import { z } from 'zod'

const EnvSchema = z.object({
  VITE_PUBLIC_SUPABASE_URL: z.url(),
  VITE_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  VITE_PUBLIC_VAPID_KEY: z.string().min(1),
})

export const env = EnvSchema.parse(import.meta.env)
