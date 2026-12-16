export function saveGuestConsent(token: string, studentId: string): void {
  console.log('Saving guest consent for studentId:', studentId)
  void fetch('https://campustrustapi.srmnec.com/api/saveconvocationstudent', {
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
  guest_name?: string
  name?: string
  relationship?: string
  relation?: string
  aadhar_no?: string
  aadhaar_no?: string
  aadhaarNumber?: string
}

export interface ConvocationStudentPassRecord {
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

export async function generateConvocationStudentPass(
  token: string,
  studentId: string | number,
): Promise<ConvocationStudentPassRecord | null> {
  const url = new URL('https://campustrustapi.srmnec.com/api/generateconvocationstudentpass')
  url.searchParams.set('studentId', String(studentId))
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      accept: '*/*',
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) {
    throw new Error('Unable to load convocation pass details.')
  }
  const body: unknown = await response.json().catch(() => null)
  if (Array.isArray(body)) {
    return (body[0] as ConvocationStudentPassRecord | undefined) ?? null
  }
  if (body && typeof body === 'object') {
    return body as ConvocationStudentPassRecord
  }
  return null
}
