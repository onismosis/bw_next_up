export const VOCAL_PARTS = ['Soprano', 'Alto', 'Tenor'] as const
export type VocalPart = (typeof VOCAL_PARTS)[number]

export const INSTRUMENTS = [
  'Keyboard',
  'Alt Keyboard',
  'Bass',
  'Drums',
  'Electric',
  'Saxophone',
  'Violin',
] as const
export type Instrument = (typeof INSTRUMENTS)[number]

export const ASSIGNMENT_ROLES = ['Lead', 'BGV', 'Instrumentalist'] as const
export type AssignmentRole = (typeof ASSIGNMENT_ROLES)[number]

export const LINK_TYPES = ['Spotify', 'YouTube', 'Apple Music', 'Other'] as const
export type LinkType = (typeof LINK_TYPES)[number]

export const USER_ROLES = ['admin', 'member'] as const
export type UserRole = (typeof USER_ROLES)[number]
