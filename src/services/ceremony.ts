import { CONVOCATION_DATE, CONVOCATION_NAME, CONVOCATION_YEAR } from '../config/ceremony'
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
  const name = details?.convocation_name?.trim()
    .replace(/\b(Convocation|Graduation Day)\s+20\d{2}\b/i, `$1 ${CONVOCATION_YEAR}`)
  const startTime = formatCeremonyTime(details?.convocation_start_at)
  const endTime = formatCeremonyTime(details?.convocation_end_at)
  return {
    name: name || CONVOCATION_NAME,
    date: CONVOCATION_DATE,
    headerDate: [CONVOCATION_DATE, startTime].filter(Boolean).join(' · '),
    time: [startTime, endTime].filter(Boolean).join(' – ') || '-',
    venue: details?.venue_name || '-',
    venueAddress: details?.venue_address || '',
  }
}
