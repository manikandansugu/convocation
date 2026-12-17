import { API_BASE_URL } from './api'

export interface StaffSeatingAllocation {
  emp_id: number
  staff_name?: string | null
  seat_id: number | null
  row_name: string | null
  seat_no: string | null
  is_staff: boolean
}

export interface StudentSeatingAllocation {
  seat_id: number | null
  seat_no: string | null
  row_name: string | null
  student_id: number
  is_staff?: boolean
  staff_seat?: StaffSeatingAllocation | null
}

export async function getStudentSeatingAllocation(
  token: string,
  studentId: string | number,
  signal?: AbortSignal,
): Promise<StudentSeatingAllocation | null> {
  const url = new URL(`${API_BASE_URL}/api/convocationstudentseatingallocation`)
  url.searchParams.set('studentID', String(studentId))
  const response = await fetch(url.toString(), {
    headers: { accept: '*/*', Authorization: `Bearer ${token}` }, signal,
  })
  if (!response.ok) throw new Error('Unable to load your seating allocation. Please try again.')
  if (response.status === 204) return null
  let body: unknown = await response.json()
  if (typeof body === 'string') body = JSON.parse(body)
  if (Array.isArray(body)) body = body[0] ?? null
  if (body == null) return null
  if (typeof body !== 'object') throw new Error('Unable to read your seating allocation.')
  const record = body as StudentSeatingAllocation
  if (String(record.student_id) !== String(studentId)) throw new Error('The seating allocation does not match the signed-in student.')
  if (!record.seat_no) return null
  if (typeof record.seat_no !== 'string') throw new Error('Unable to read your seating allocation.')
  return record
}
