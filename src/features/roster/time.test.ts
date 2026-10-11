import { describe, expect, it } from 'vitest'
import { formatEventTime } from './time'

describe('formatEventTime', () => {
  it('returns an empty string for blank input', () => {
    expect(formatEventTime('')).toBe('')
    expect(formatEventTime('   ')).toBe('')
  })

  it('formats compact and colon-separated input with a meridiem', () => {
    expect(formatEventTime('7:30pm')).toBe('07:30 pm')
    expect(formatEventTime('7:30 pm')).toBe('07:30 pm')
    expect(formatEventTime('730pm')).toBe('07:30 pm')
    expect(formatEventTime('7 pm')).toBe('07:00 pm')
    expect(formatEventTime('12:30am')).toBe('12:30 am')
  })

  it('infers a meridiem from 24-hour input', () => {
    expect(formatEventTime('19:00')).toBe('07:00 pm')
    expect(formatEventTime('00:30')).toBe('12:30 am')
    expect(formatEventTime('12:00')).toBe('12:00 pm')
  })

  it('leaves ambiguous times untouched', () => {
    expect(formatEventTime('9:05')).toBe('9:05')
  })

  it('leaves out-of-range times untouched', () => {
    expect(formatEventTime('7:75')).toBe('7:75')
    expect(formatEventTime('99:00')).toBe('99:00')
  })
})
