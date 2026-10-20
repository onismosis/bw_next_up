const MERIDIEM = /(am|pm)\b/

/** Local date-time with seconds, e.g. "Oct 4, 2026, 11:30:05 PM". */
export function formatRespondedAt(iso: string): string {
  return new Date(iso).toLocaleString('default', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  })
}

export function formatEventTime(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  const lower = trimmed.toLowerCase()
  const meridiem = MERIDIEM.exec(lower)?.[1] ?? ''
  const digits = lower.replace(/\D/g, '')
  if (!digits) return ''

  let hours: number
  let minutes = 0

  if (digits.length <= 2) {
    hours = Number(digits)
  } else if (digits.length === 3) {
    hours = Number(digits.slice(0, 1))
    minutes = Number(digits.slice(1, 3))
  } else {
    hours = Number(digits.slice(0, 2))
    minutes = Number(digits.slice(2, 4))
  }

  if (hours > 23 || minutes > 59) return trimmed

  let resolvedMeridiem = meridiem
  if (!resolvedMeridiem) {
    if (hours === 0) {
      resolvedMeridiem = 'am'
      hours = 12
    } else if (hours >= 13) {
      resolvedMeridiem = 'pm'
      hours -= 12
    } else if (hours === 12) {
      resolvedMeridiem = 'pm'
    } else {
      // 1-11 without am/pm is ambiguous; leave the admin's text unchanged.
      return trimmed
    }
  } else {
    if (hours > 12) hours = ((hours - 1) % 12) + 1
    if (hours === 0) hours = 12
  }

  const hh = String(hours).padStart(2, '0')
  const mm = String(minutes).padStart(2, '0')
  return `${hh}:${mm} ${resolvedMeridiem}`
}
