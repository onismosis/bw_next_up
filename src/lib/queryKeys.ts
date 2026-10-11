export const queryKeys = {
  volunteers: {
    all: () => ['volunteers'] as const,
    byId: (id: number) => ['volunteers', id] as const,
  },
  assignments: {
    byEvent: (eventId: number) => ['assignments', 'event', eventId] as const,
    byVolunteer: (volunteerId: number) => ['assignments', 'volunteer', volunteerId] as const,
    byVolunteerSchedule: (volunteerId: number) =>
      ['assignments', 'volunteer', volunteerId, 'schedule'] as const,
    byDate: (date: string) => ['assignments', 'date', date] as const,
    byId: (assignmentId: number) => ['assignments', 'id', assignmentId] as const,
    byIdPrefix: () => ['assignments', 'id'] as const,
  },
  tally: (startDate: string, endDate: string) => ['tally', startDate, endDate] as const,
  blockouts: {
    all: () => ['blockouts'] as const,
    byVolunteer: (volunteerId: number) => ['blockouts', volunteerId] as const,
  },
  events: {
    all: () => ['events'] as const,
    songs: (eventId: number) => ['events', eventId, 'songs'] as const,
    playlists: (eventId: number) => ['events', eventId, 'playlists'] as const,
  },
  songs: {
    all: () => ['songs'] as const,
    grants: () => ['song-grants'] as const,
  },
  playlists: {
    all: () => ['playlists'] as const,
  },
  notifications: {
    log: (volunteerId: number) => ['notifications', volunteerId] as const,
    settings: (volunteerId: number) => ['notification-settings', volunteerId] as const,
  },
} as const
