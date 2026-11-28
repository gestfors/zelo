import { format, isValid, parseISO } from 'date-fns'

const timeZone = 'America/Sao_Paulo'
const dateTimeInputPattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
const dateInputPattern = /^\d{4}-\d{2}-\d{2}$/
const monthInputPattern = /^(\d{4})-(0[1-9]|1[0-2])$/

const dateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function getZonedParts(date: Date) {
  const parts = dateTimeFormatter.formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value)

  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  }
}

function parseLocalMonth(month: string) {
  const match = monthInputPattern.exec(month)
  if (!match) throw new Error('Informe um mês válido.')

  const year = Number(match[1])
  const monthNumber = Number(match[2])
  if (year < 1000) throw new Error('Informe um mês válido.')

  return { year, month: monthNumber }
}

function offsetAt(date: Date) {
  const parts = getZonedParts(date)
  const zonedAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  )
  const wholeSecond = Math.floor(date.getTime() / 1000) * 1000

  return zonedAsUtc - wholeSecond
}

export function getLocalDate(date = new Date()) {
  const parts = getZonedParts(date)
  const pad = (part: number) => String(part).padStart(2, '0')

  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`
}

export function getLocalMonth(date = new Date()) {
  return getLocalDate(date).slice(0, 7)
}

export function shiftLocalMonth(month: string, amount: number) {
  const { year, month: monthNumber } = parseLocalMonth(month)
  const totalMonths = year * 12 + monthNumber - 1 + amount
  const nextYear = Math.floor(totalMonths / 12)
  if (nextYear < 1000 || nextYear > 9999) {
    throw new Error('O mês está fora do intervalo permitido.')
  }

  const nextMonth = (((totalMonths % 12) + 12) % 12) + 1
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`
}

export function getLocalMonthRange(month: string) {
  parseLocalMonth(month)
  const endExclusiveDate = `${shiftLocalMonth(month, 1)}-01`
  const startDate = `${month}-01`

  return {
    startDate,
    endDate: addLocalDays(endExclusiveDate, -1),
    endExclusiveDate,
    start: startOfLocalDate(startDate),
    endExclusive: startOfLocalDate(endExclusiveDate),
  }
}

export function getMonthGridDates(month: string) {
  const { year, month: monthNumber } = parseLocalMonth(month)
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay()
  const leadingDays = (firstWeekday + 6) % 7
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const gridLength = Math.ceil((leadingDays + daysInMonth) / 7) * 7
  const gridStart = Date.UTC(year, monthNumber - 1, 1 - leadingDays)

  return Array.from({ length: gridLength }, (_, index) =>
    new Date(gridStart + index * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
  )
}

export function formatLocalMonth(month: string) {
  const { year, month: monthNumber } = parseLocalMonth(month)
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1, 12)))
}

export function isValidDateOnly(value: string) {
  if (!dateInputPattern.test(value)) return false

  const parsed = parseISO(value)
  return isValid(parsed) && format(parsed, 'yyyy-MM-dd') === value
}

export function isValidLocalDateTime(value: string) {
  try {
    localDateTimeToIso(value)
    return true
  } catch {
    return false
  }
}

export function localDateTimeToIso(value: string) {
  const match = dateTimeInputPattern.exec(value)
  if (!match) throw new Error('Informe uma data e hora válidas.')

  const [, yearText, monthText, dayText, hourText, minuteText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const hour = Number(hourText)
  const minute = Number(minuteText)
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute)
  const calendarCheck = new Date(localAsUtc)

  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  ) {
    throw new Error('Informe uma data e hora válidas.')
  }

  let timestamp = localAsUtc - offsetAt(new Date(localAsUtc))
  const adjustedOffset = offsetAt(new Date(timestamp))
  if (adjustedOffset !== offsetAt(new Date(localAsUtc))) {
    timestamp = localAsUtc - adjustedOffset
  }

  const result = new Date(timestamp)
  if (toDateTimeLocal(result.toISOString()) !== value) {
    throw new Error('Esse horário local não existe em São Paulo.')
  }

  return result.toISOString()
}

export function toDateTimeLocal(value: string) {
  const parsed = parseISO(value)
  if (!isValid(parsed)) return ''

  const parts = getZonedParts(parsed)
  const pad = (part: number) => String(part).padStart(2, '0')

  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`
}

export function formatDateTime(value: string) {
  const parsed = parseISO(value)
  if (!isValid(parsed)) return ''

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

export function formatDateOnly(value: string | null) {
  if (!value || !isValidDateOnly(value)) return 'Não informado'

  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    dateStyle: 'long',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function formatDateWithWeekday(value: string) {
  if (!isValidDateOnly(value)) return ''

  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function formatDateWithWeekdayShort(value: string) {
  if (!isValidDateOnly(value)) return ''

  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function formatLocalTime(value: string) {
  const parsed = parseISO(value)
  if (!isValid(parsed)) return ''

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    timeStyle: 'short',
  }).format(parsed)
}

export function startOfLocalDate(date: string) {
  return localDateTimeToIso(`${date}T00:00`)
}

export function nextLocalDate(date: string) {
  return addLocalDays(date, 1)
}

export function addLocalDays(date: string, amount: number) {
  if (!isValidDateOnly(date)) throw new Error('Informe um período válido.')

  const [year, month, day] = date.split('-').map(Number)
  const next = new Date(Date.UTC(year, month - 1, day + amount))

  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`
}
