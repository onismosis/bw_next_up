import { create } from 'zustand'
import type { Session } from '@/types/app.types'

interface AuthStore {
  session: Session
  setSession: (session: Session) => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  session: { status: 'loading' },
  setSession: (session) => {
    set({ session })
  },
}))
