import { API_BASE_URL } from './api'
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
const aadhaarDocumentIds = { front: 7, back: 8 } as const
const photoTypeIds: Record<string, number> = {
  'image/jpeg': 57,
  'application/pdf': 58,
  'image/png': 59,
}
export const guestPhotoTypes = Object.keys(photoTypeIds)
export const aadhaarTypes = [...guestPhotoTypes, 'image/webp', 'image/avif']
const bytesPerMb = 1024 * 1024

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

function appendGuestFields(form: FormData, fields: Record<string, string | number | boolean | File | null>, prefix = '') {
  for (const [key, value] of Object.entries(fields)) {
    form.append(prefix + key, value instanceof File ? value : String(value ?? ''))
  }
}

export async function saveConvocationGuest(
  token: string,
  studentId: string | number,
  userId: number,
  guest: Guest,
  files: GuestFiles = {},
): Promise<number> {
  const id = Number(studentId)
  const aadhaar = guest.aadhaarNumber.replace(/\s/g, '')
  const relationship = guestRelationships.find(({ label }) => label === guest.relationship)
  const mobile = guest.mobile?.trim() || ''
  if (!token || !Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error('Please sign in again to save guest details.')
  }
  if (!guest.name.trim() || !relationship || !/^\d{10}$/.test(mobile) || !/^\d{12}$/.test(aadhaar)) {
    throw new Error('Enter the guest name, relationship, 10-digit mobile number and 12-digit Aadhaar number.')
  }

  const fileError = validateGuestFiles(files)
  if (fileError) throw new Error(fileError)

  const documents = []
  for (const side of ['front', 'back'] as const) {
    const file = files[side]
    if (!file) continue
    documents.push({
      document_type_id: aadhaarDocumentIds[side],
      original_document_name: file.name,
      document_file_type: file.type,
      document_size: file.size,
      document_name_guid: null,
      document_path: null,
      file,
      created_by: userId,
      updated_by: 0,
    })
  }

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
    created_by: userId,
    updated_by: 0,
    guest_photo_path: null,
    photo_file_name: files.photo?.name ?? null,
    photo_file_name_gui: null,
    photo_file_type: files.photo ? photoTypeIds[files.photo.type] : 0,
    photo_file_size_mb: files.photo ? Number((files.photo.size / bytesPerMb).toFixed(6)) : 0,
  }
  const headers: Record<string, string> = { accept: 'text/plain', Authorization: `Bearer ${token}` }
  let body: FormData | string
  if (files.photo || documents.length) {
    // Keep each file with its own metadata, even when both Aadhaar files have the same name.
    const form = new FormData()
    appendGuestFields(form, guestFields)
    if (files.photo) form.append('guest_photo', files.photo)
    documents.forEach((document, index) => appendGuestFields(form, document, `documents[${index}].`))
    body = form
  } else {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify({ ...guestFields, documents })
  }

  if (import.meta.env.DEV) {
    console.log('Generate Passes payload', {
      ...guestFields,
      mobile_no: `******${mobile.slice(-4)}`,
      aadhaar_no: `********${aadhaar.slice(-4)}`,
      ...(files.photo && { guest_photo: files.photo.name }),
      documents: documents.map(({ file, ...metadata }) => ({ ...metadata, file: file.name })),
    })
  }

  const response = await fetch(`${API_BASE_URL}/api/saveconvocationguest`, {
    method: 'POST',
    headers,
    body,
    signal: AbortSignal.timeout(30000),
  })
  if (response.status === 415 && body instanceof FormData) {
    throw new Error('The guest pass service rejected the file upload format. Guest details were not saved.')
  }
  if (!response.ok) throw new Error('Unable to save guest details. Please try again.')
  const result = await readResult(response)
  if (isRecord(result) && String(result.status).trim().toUpperCase() !== 'SUCCESS') {
    throw new Error(typeof result.message === 'string' && result.message ? result.message : 'Guest details were not saved. Please try again.')
  }
  const value = isRecord(result) ? result.convoc_guest_id : result
  const guestId = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN
  if (!Number.isSafeInteger(guestId) || guestId <= 0) throw new Error('The server did not confirm the guest ID.')
  return guestId
}
