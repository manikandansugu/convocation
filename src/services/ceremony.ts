import type { ConvocationLoginResponse } from './auth'

export function getCeremonyDetails(login: ConvocationLoginResponse | null) {
  const raw = login?.studentInfo.LocationDetails
  const details = Array.isArray(raw) ? raw[0] : raw
  // This is a calendar date from the API, not a timestamp. Display it directly
  // so browser date parsing, locale and timezone cannot change its value.
  const dateValue = details?.convocation_date?.trim().slice(0, 10)
  const ceremonyDate = dateValue && /^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? dateValue : '-'
  const formatTime = (value?: string | null) => {
    const match = value?.match(/^(\d{2}):(\d{2})(?::\d{2})?$/)
    if (!match) return ''
    const hour = Number(match[1])
    if (hour > 23 || Number(match[2]) > 59) return ''
    return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`
  }
  const startTime = formatTime(details?.convocation_start_at)
  const endTime = formatTime(details?.convocation_end_at)
  return {
    name: details?.convocation_name || '-',
    date: ceremonyDate,
    headerDate: [ceremonyDate, startTime].filter(Boolean).join(' · '),
    time: [startTime, endTime].filter(Boolean).join(' – ') || '-',
    venue: details?.venue_name || '-',
    venueAddress: details?.venue_address || '',
  }
}
