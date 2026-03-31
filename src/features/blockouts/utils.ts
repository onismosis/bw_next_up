import type { Blockout } from './api'

export function isConflict(blockouts: Blockout[], eventDate: string): boolean {
  return blockouts.some((b) => eventDate >= b.start_date && eventDate <= b.end_date)
}
