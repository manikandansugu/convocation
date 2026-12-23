import { API_BASE_URL } from './api'

export function saveGuestConsent(token: string, studentId: string): void {
  console.log('Saving guest consent for studentId:', studentId)
  void fetch(`${API_BASE_URL}/api/saveconvocationstudent`, {
    method: 'POST',
    headers: {
      accept: 'text/plain',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ is_guest_consent: true, student_id: studentId }),
  }).catch(() => {
    // Acknowledgement does not wait for or display the API response.
  })
}

export interface ConvocationGuestDetail {
  photo_file_name_gui?: string | null
  guest_photo_path?: string | null
  photo_base64?: string | null
  convoc_guest_id?: number
  guest_convoc_reg_no?: string | null
  guest_seat_no?: string | null
  mobile_no?: string | null
  qr_link?: string | null
  guest_name?: string
  name?: string
  relationship?: string
  relation?: string
  aadhar_no?: string
  aadhaar_no?: string
  aadhaarNumber?: string
}

export interface ConvocationStudentPassRecord {
  photo_base64?: string | null
  student_id: number
  student_name: string
  stud_convoc_reg_no: string
  academic_year?: string | null
  aadhar_no?: string | null
  mobile_no?: string | null
  officialmail_id?: string | null
  personal_email?: string | null
  stud_degree?: string | null
  stud_program?: string | null
  grad_type?: string | null
  guest_count?: number | null
  seat_id?: string | number | null
  stud_seat_no?: string | null
  kit_counter?: string | null
  parking_venue?: string | null
  lunch_venue?: string | null
  student_guest_details?: ConvocationGuestDetail[] | null
}

export function passPhotoUrl(photo: string | null | undefined): string | undefined {
  const value = photo?.trim()
  if (!value) return undefined
  if (value.startsWith('data:image/')) return value
  const base64 = value.replace(/\s/g, '')
  const type = base64.startsWith('iVBORw0KGgo') ? 'image/png' : 'image/jpeg'
  return `data:${type};base64,${base64}`
}

export async function getGuestPhotoPreview(token: string, fileName: string, signal: AbortSignal): Promise<string | undefined> {
  const url = new URL('/api/photopreview', API_BASE_URL)
  url.searchParams.set('fileName', fileName)
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (!response.ok) return undefined
  const blob = await response.blob()
  if (!blob.size || (blob.type && !blob.type.startsWith('image/') && blob.type !== 'application/octet-stream')) return undefined

  // Embed the authenticated image so PNG and ZIP exports need no second request.
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export function guestPassPhotoUrl(photoPath?: string | null): string | undefined {
  const path = photoPath?.trim().replace(/\\/g, '/').replace(/^~\//, '/')
  if (!path) return undefined
  try {
    const url = new URL(path, API_BASE_URL)
    if (['https:', 'http:'].includes(url.protocol) && !/\.pdf$/i.test(url.pathname)) return url.href
  } catch {
    // Ignore malformed paths so the guest's other photo can still be used.
  }
  return undefined
}

export function guestPassPhotoFallback(
  guestPhoto: string | null | undefined,
  studentPhotos: (string | null | undefined)[],
): string | undefined {
  const photo = passPhotoUrl(guestPhoto)
  if (!photo) return undefined
  const imageContent = (value: string) => value.slice(value.indexOf(',') + 1).replace(/\s/g, '')
  // Some API responses copy the graduate photo into every guest record.
  // A guest pass must never display that copied student photograph.
  if (studentPhotos.some((value) => {
    const studentPhoto = passPhotoUrl(value)
    return studentPhoto && imageContent(studentPhoto) === imageContent(photo)
  })) return undefined
  return photo
}

interface StudentPassRow extends ConvocationStudentPassRecord {
  convoc_reg_no?: string | null
  success?: boolean
  status?: string
}

export async function loadConvocationStudentPass(
  token: string, studentId: number, alreadyGenerated: boolean, signal: AbortSignal,
  savedGuests: ConvocationGuestDetail[] = [],
): Promise<ConvocationStudentPassRecord> {
  // Viewing a saved pass must never call the generation endpoint.
  const url = new URL(alreadyGenerated ? '/api/convocationstudent' : '/api/generateconvocationstudentpass', API_BASE_URL)
  if (alreadyGenerated) {
    url.search = new URLSearchParams({ pageNo: '0', recordCount: '0', studentID: String(studentId) }).toString()
  } else {
    url.searchParams.set('studentId', String(studentId))
  }
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      accept: '*/*',
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  if (!response.ok) {
    throw new Error('Unable to load convocation pass details.')
  }
  let body = await response.json()
  if (typeof body === 'string') body = JSON.parse(body)
  const rows: StudentPassRow[] = Array.isArray(body) ? body : [body]
  const record = rows.find((row) => Number(row?.student_id) === Number(studentId))
  if (record?.success === false || /^(fail|failed|failure|error)$/i.test(String(record?.status ?? '').trim())) {
    throw new Error('The server could not prepare the pass.')
  }
  const registration = record?.stud_convoc_reg_no?.trim() || record?.convoc_reg_no?.trim()
  if (!record || !registration) throw new Error('The server did not return a valid student pass.')
  const details = Array.isArray(record.student_guest_details) ? record.student_guest_details : []
  // Newly issued pass numbers take precedence over the earlier guest lookup.
  const studentGuests = savedGuests.length && (alreadyGenerated || !details.length) ? savedGuests.map((guest) => {
    const issued = details.find((item) => item.convoc_guest_id === guest.convoc_guest_id)
    return {
      ...issued,
      ...guest,
      guest_convoc_reg_no: issued?.guest_convoc_reg_no || guest.guest_convoc_reg_no,
      qr_link: issued?.qr_link || guest.qr_link,
    }
  }) : details
  return {
    ...record,
    stud_convoc_reg_no: registration,
    guest_count: alreadyGenerated ? studentGuests.length : record.guest_count ?? studentGuests.length,
    student_guest_details: studentGuests,
  }
}

export interface ConvocationKitStatusRecord {
  student_id?: number
  student_name?: string
  stud_convoc_reg_no?: string
  stud_program?: string | null
  stud_seat_no?: string | null
  seat_id?: string | number | null
  block_name?: string | null
  row?: string | null
  stud_row_name?: string | null
  seat?: string | number | null
  seat_no?: string | number | null
  gate_name?: string | null
  is_face_verified?: boolean | null
  face_verified?: boolean | null
  faceVerifiedAtCheckin?: boolean | null
  attendance_recorded?: boolean | null
  attendanceRecorded?: boolean | null
  checkin_time?: string | null
  checkinTime?: string | null
  is_campus_enrollment?: boolean | string | null
  campus_enrollment_at?: string | null
  is_registered?: boolean | string | null
  registered_at?: string | null
  is_gown_issued?: boolean | null
  gown_issued?: boolean | null
  gownIssued?: boolean | null
  is_gown_received?: boolean | string | null
  gown_received_at?: string | null
  is_refreshment_received?: boolean | string | null
  refreshment_received_at?: string | null
  is_breakfast_token_issued?: boolean | null
  breakfast_token_issued?: boolean | null
  breakfastTokenIssued?: boolean | null
  is_auditorium_entry?: boolean | null
  admitted_at_gate?: boolean | null
  admittedAtGate?: boolean | null
  auditorium_entry_time?: string | null
  auditoriumEntryTime?: string | null
  is_lunch_token_issued?: boolean | null
  lunch_token_issued?: boolean | null
  lunchTokenIssued?: boolean | null
  is_degree_distributed?: boolean | null
  is_certificate_issued?: boolean | null
  certificate_issued_at?: string | null
  is_stud_recieved?: boolean | null
  stud_received_at?: string | null
  degree_distributed?: boolean | null
  degreeDistributed?: boolean | null
  degree_distributed_at?: string | null
  degreeDistributedAt?: string | null
  [key: string]: unknown
}

export async function getConvocationKitStatus(
  token: string,
  studentId: string | number,
): Promise<ConvocationKitStatusRecord | null> {
  const url = new URL(`${API_BASE_URL}/api/convocationkitstatus`)
  url.searchParams.set('pageNo', '0')
  url.searchParams.set('recordCount', '0')
  url.searchParams.set('studentID', String(studentId))
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      accept: '*/*',
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) {
    throw new Error('Unable to load graduation kit status.')
  }
  const body: unknown = await response.json().catch(() => null)
  if (Array.isArray(body)) {
    return (body[0] as ConvocationKitStatusRecord | undefined) ?? null
  }
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>
    const nested = record.data ?? record.result ?? record.items
    if (Array.isArray(nested)) {
      return (nested[0] as ConvocationKitStatusRecord | undefined) ?? null
    }
    return record as ConvocationKitStatusRecord
  }
  return null
}
