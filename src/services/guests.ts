import { API_BASE_URL } from './api'
import type { ConvocationGuestDetail } from './student'
import type { Guest, GuestFiles } from '../types/registration'

// CampusTrust convocation lookups 1 (relationship) and 2 (Aadhaar side).
export const guestRelationships = [
  { id: 1, label: 'Father' },
  { id: 2, label: 'Mother' },
  { id: 3, label: 'Spouse' },
  { id: 4, label: 'Sibling' },
  { id: 5, label: 'Guardian' },
  { id: 6, label: 'Other' },
] as const
export const aadhaarDocumentIds = { front: 7, back: 8 } as const
const photoTypeIds: Record<string, number> = {
  'image/jpeg': 53,
  'application/pdf': 58,
  'image/png': 59,
}
export const guestPhotoTypes = Object.keys(photoTypeIds)
export const aadhaarTypes = [...guestPhotoTypes, 'image/webp', 'image/avif']
const bytesPerKb = 1024
const bytesPerMb = 1024 * bytesPerKb

export function guestFileError(field: keyof GuestFiles, file?: File): string {
  if (!file) return ''
  const label = field === 'photo' ? 'Guest photo' : `Aadhaar ${field}`
  if (file.size > 2 * bytesPerMb) return `${label} exceeds 2 MB. Choose a smaller file.`
  if (!file.size) return `${label} is empty. Choose another file.`
  if (field === 'photo' && !guestPhotoTypes.includes(file.type)) return 'Choose a JPEG, PNG or PDF for the guest photo.'
  if (!aadhaarTypes.includes(file.type)) return `Choose a JPEG, PNG, WebP, AVIF or PDF for ${label}.`
  return ''
}

export function validateGuestFiles(files: GuestFiles): string {
  return guestFileError('photo', files.photo) || guestFileError('front', files.front) || guestFileError('back', files.back)
}

async function readResult(response: Response): Promise<unknown> {
  // The API can return JSON as a text/plain body or a serialized JSON string.
  let value: unknown = await response.text()
  for (let i = 0; i < 2 && typeof value === 'string'; i++) {
    try { value = JSON.parse(value) } catch { break }
  }
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

interface GuestDocument {
  convoc_guest_id?: number
  document_type_id: number | string
  original_document_name?: string | null
  document_name_guid?: string | null
  document_path?: string | null
  document_file_type?: string | null
}

export interface SavedGuest extends ConvocationGuestDetail {
  student_id: number
  convoc_guest_id: number
  relationship_id?: number
  photo_file_name?: string | null
  photo_file_type?: number | null
  guest_documents?: GuestDocument[] | null
  seat_no?: string | null
}

export async function getConvocationGuests(token: string, studentId: number | undefined, signal: AbortSignal): Promise<SavedGuest[]> {
  if (!token || !studentId) throw new Error('Please sign in again to view guest details.')
  const url = new URL('/api/convocationguest', API_BASE_URL)
  url.search = new URLSearchParams({ pageNo: '0', recordCount: '0', studentID: String(studentId) }).toString()
  const response = await fetch(url, {
    headers: { accept: 'text/plain', Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  if (!response.ok) throw new Error('Unable to load saved guest details.')
  const rows = await readResult(response)
  // The guest endpoint returns HTTP 200 with an empty text body for no guests.
  if (rows === null || (typeof rows === 'string' && !rows.trim())) return []
  // A malformed response cannot establish that registration is available.
  if (!Array.isArray(rows) || !rows.every((guest): guest is SavedGuest =>
    isRecord(guest) && Number(guest.student_id) > 0 && Number(guest.convoc_guest_id) > 0
  )) throw new Error('Unable to load saved guest details.')
  return rows.filter((guest) => Number(guest.student_id) === Number(studentId)).map((guest) => ({
    ...guest,
    relationship: guest.relationship?.trim() || guestRelationships.find(({ id }) => id === Number(guest.relationship_id))?.label,
    guest_seat_no: guest.guest_seat_no ?? guest.seat_no,
    guest_documents: guest.guest_documents?.filter((doc) =>
      doc && (doc.convoc_guest_id == null || Number(doc.convoc_guest_id) === Number(guest.convoc_guest_id))),
  }))
}

export async function saveConvocationGuest(
  token: string,
  studentId: string | number,
  guest: Guest,
  files: GuestFiles,
  guestNumber: number,
): Promise<number> {
  const id = Number(studentId)
  const aadhaar = guest.aadhaarNumber.replace(/\s/g, '')
  const relationship = guestRelationships.find(({ label }) => label === guest.relationship)
  const mobile = guest.mobile?.trim() || ''
  if (!token || !Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Please sign in again to save guest details.')
  }
  if (!guest.name.trim() || !relationship || !/^\d{10}$/.test(mobile) || !/^\d{12}$/.test(aadhaar)) {
    throw new Error('Enter the guest name, relationship, 10-digit mobile number and 12-digit Aadhaar number.')
  }

  const photo = files.photo
  if (!photo) throw new Error('Please select a guest photo.')
  const fileError = validateGuestFiles(files)
  if (fileError) throw new Error(fileError)

  const guestFields = {
    convoc_guest_id: 0,
    student_id: id,
    guest_name: guest.name.trim(),
    relationship_id: relationship.id,
    mobile_no: mobile,
    aadhaar_no: aadhaar,
    is_aadhaar_verified: false,
    aadhaar_verified_at: null,
    seat_id: null,
    qr_link: null,
    is_qr_generated: false,
    created_by: id,
    updated_by: 0,
    guest_photo_path: null,
    photo_file_name: `stuG${guestNumber}Photo`,
    photo_file_name_gui: null,
    photo_file_type: photoTypeIds[photo.type],
    // The API expects whole KB despite the field's _mb suffix.
    photo_file_size_mb: Math.round(photo.size / bytesPerKb),
  }
  const body = new FormData()
  for (const [key, value] of Object.entries(guestFields)) {
    body.append(key, String(value ?? ''))
  }
  body.append('guest_photo_file', photo, photo.name)

  // The API pairs the two repeated multipart fields by position.
  const documents: File[] = []
  for (const side of ['front', 'back'] as const) {
    const file = files[side]
    if (!file) continue
    body.append('document_type_ids', String(aadhaarDocumentIds[side]))
    documents.push(file)
  }
  for (const file of documents) body.append('documents', file, file.name)

  if (import.meta.env.DEV) {
    console.log('Generate Passes payload', {
      ...guestFields,
      mobile_no: `******${mobile.slice(-4)}`,
      aadhaar_no: `********${aadhaar.slice(-4)}`,
      guest_photo_file: photo.name,
      document_type_ids: body.getAll('document_type_ids'),
      documents: documents.map((file) => file.name),
    })
  }

  const response = await fetch(`${API_BASE_URL}/api/saveconvocationguest`, {
    method: 'POST',
    headers: { accept: '*/*', Authorization: `Bearer ${token}` },
    body,
    signal: AbortSignal.timeout(30000),
  })
  if (response.status === 415) {
    throw new Error('The guest pass service rejected the file upload format. Guest details were not saved.')
  }
  const result = await readResult(response)
  const failed = isRecord(result) && (result.success === false ||
    (result.status != null ? String(result.status).trim().toUpperCase() !== 'SUCCESS' : result.success !== true))
  if (!response.ok || failed) {
    throw new Error(isRecord(result) && typeof result.message === 'string' && result.message ? result.message : 'Guest details were not saved. Please try again.')
  }
  const value = isRecord(result) ? result.convoc_guest_id : result
  const guestId = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN
  if (!Number.isSafeInteger(guestId) || guestId <= 0) throw new Error('The server did not confirm the guest ID.')
  return guestId
}
