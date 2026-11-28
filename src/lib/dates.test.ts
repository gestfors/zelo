import { describe, expect, it } from 'vitest'
import {
  formatLocalMonth,
  formatDateTime,
  formatDateWithWeekday,
  formatDateWithWeekdayShort,
  formatLocalTime,
  getLocalMonthRange,
  getMonthGridDates,
  localDateTimeToIso,
  nextLocalDate,
  shiftLocalMonth,
  toDateTimeLocal,
} from './dates'

describe('São Paulo date and time helpers', () => {
  it('converts datetime-local values to UTC and back without shifting local time', () => {
    const value = '2026-07-12T10:30'
    const iso = localDateTimeToIso(value)

    expect(iso).toBe('2026-07-12T13:30:00.000Z')
    expect(toDateTimeLocal(iso)).toBe(value)
    expect(formatDateTime(iso)).toContain('10:30')
  })

  it('rejects invalid local dates and finds the next calendar date', () => {
    expect(() => localDateTimeToIso('2026-02-30T10:00')).toThrow()
    expect(nextLocalDate('2026-12-31')).toBe('2027-01-01')
  })

  it('formats São Paulo month boundaries without UTC date shifts', () => {
    const february = getLocalMonthRange('2026-02')

    expect(february.startDate).toBe('2026-02-01')
    expect(february.endDate).toBe('2026-02-28')
    expect(february.endExclusiveDate).toBe('2026-03-01')
    expect(february.start).toBe('2026-02-01T03:00:00.000Z')
    expect(february.endExclusive).toBe('2026-03-01T03:00:00.000Z')
    expect(formatLocalMonth('2026-02')).toBe('fevereiro de 2026')
    expect(shiftLocalMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftLocalMonth('2027-01', -1)).toBe('2026-12')
    expect(getLocalMonthRange('2028-02').endDate).toBe('2028-02-29')
  })

  it('keeps the calendar grid on complete Monday-to-Sunday weeks', () => {
    const dates = getMonthGridDates('2026-08')

    expect(dates[0]).toBe('2026-07-27')
    expect(dates[dates.length - 1]).toBe('2026-09-06')
    expect(dates).toHaveLength(42)
  })

  it('formats events on the correct side of the São Paulo month boundary', () => {
    expect(formatDateTime('2026-03-01T02:59:00.000Z')).toContain('28 de fev.')
    expect(formatDateTime('2026-03-01T03:00:00.000Z')).toContain('1 de mar.')
    expect(formatDateWithWeekday('2026-03-01')).toContain('domingo')
    expect(formatDateWithWeekday('2026-03-01')).toContain('1 de março de 2026')
    expect(formatDateWithWeekdayShort('2026-03-01')).toContain('01/03/2026')
    expect(formatLocalTime('2026-03-01T03:00:00.000Z')).toBe('00:00')
  })
})
