import { API_BASE_URL } from './api'
import type { Guest } from '../types/registration'

export async function saveConvocationGuest(
  token: string,
  studentId: string | number,
  userId: number,
  guest: Guest,
): Promise<number> {
  const id = Number(studentId)
  const aadhaar = guest.aadhaarNumber.replace(/\s/g, '')
  if (!token || !Number.isSafeInteger(id) || id <= 0) throw new Error('Please sign in again to save guest details.')
  if (!guest.name.trim() || !guest.relationship || !/^\d{10}$/.test(guest.mobile?.trim() || '') || !/^\d{12}$/.test(aadhaar)) {
    throw new Error('Enter the guest name, relationship, 10-digit mobile number and 12-digit Aadhaar number.')
  }
  const response = await fetch(`${API_BASE_URL}/api/saveconvocationguest`, {
    method: 'POST',
    headers: { accept: 'text/plain', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      convoc_guest_id: 0,
      student_id: id,
      guest_name: guest.name.trim(),
      // The supplied API example currently defines only relationship ID 1.
      relationship_id: 1,
      mobile_no: guest.mobile!.trim(),
      aadhaar_no: aadhaar,
      is_aadhaar_verified: false,
      aadhaar_verified_at: null,
      seat_id: null,
      qr_link: null,
      is_qr_generated: false,
      created_by: userId,
      updated_by: 0,
      documents: [],
    }),
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error('Unable to save guest details. Please try again.')
  const result = Number(await response.text())
  if (!Number.isSafeInteger(result) || result <= 0) throw new Error('Guest details were not saved. Please try again.')
  return result
}
