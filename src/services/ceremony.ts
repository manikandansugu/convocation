import type { ConvocationLoginResponse } from './auth'

// The kit API sends campus-local DD-MM-YYYY HH:mm:ss values. Read the clock
// directly so the browser's date parser and time zone can't shift it.
export function formatCeremonyTime(value?: string | null) {
  if (typeof value !== 'string') return ''
  const match = value.trim().match(/(?:^|[T\s])(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?\s*(AM|PM)?$/i)
  if (!match) return ''
  const hour = Number(match[1])
  const period = match[3]?.toUpperCase()
  if (period ? hour < 1 || hour > 12 : hour > 23) return ''
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${period || (hour >= 12 ? 'PM' : 'AM')}`
}

export function getCeremonyDetails(login: ConvocationLoginResponse | null) {
  const raw = login?.studentInfo.LocationDetails
  const details = Array.isArray(raw) ? raw[0] : raw
  // This is a calendar date from the API, not a timestamp. Display it directly
  // so browser date parsing, locale and timezone cannot change its value.
  const dateValue = details?.convocation_date?.trim().slice(0, 10)
  const ceremonyDate = dateValue && /^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? dateValue : '-'
  const startTime = formatCeremonyTime(details?.convocation_start_at)
  const endTime = formatCeremonyTime(details?.convocation_end_at)
  return {
    name: details?.convocation_name || '-',
    date: ceremonyDate,
    headerDate: [ceremonyDate, startTime].filter(Boolean).join(' · '),
    time: [startTime, endTime].filter(Boolean).join(' – ') || '-',
    venue: details?.venue_name || '-',
    venueAddress: details?.venue_address || '',
  }
}
