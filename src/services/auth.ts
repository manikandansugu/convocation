import type { Student } from '../types/registration'
import { API_BASE_URL } from './api'

export const LOGIN_RESPONSE_KEY = 'convocation-login-response'
const LOGIN_URL = `${API_BASE_URL}/api/convocationlogin`

interface LoginProfile {
  studentId: number
  studentName: string
  studentRefId: string
  officialMailId: string | null
  academicYear: string | null
  address: string | null
  studentMobileNo: string | null
  personalEmail: string | null
  degree?: string | null
  prog_name?: string | null
  profilePhoto: string | null
  profilePicPath: string | null
  photoBase64: string | null
  [key: string]: unknown
}

export interface ConvocationLocationDetails {
  convocation_name?: string | null
  convocation_date?: string | null
  convocation_start_at?: string | null
  convocation_end_at?: string | null
  venue_address?: string | null
  venue_name?: string | null
}

export interface StudentStatus {
  studentId?: number
  faceVerificationStatus?: string | null
  paymentStatus?: string | null
  guestStatus?: string | null
  studentPassStatus?: string | null
  guestPassStatus?: string | null
  paymentCompletedAt?: string | null
}

// Current login responses use one object. Older responses may contain an array.
type StudentStatusList = StudentStatus | (StudentStatus | null)[] | null

export interface ConvocationLoginResponse {
  token: string
  refreshToken: string
  studentStatusList?: StudentStatusList
  studentInfo: {
    success: boolean
    statusCode: number
    message: string
    userDetails: {
      userId: number
      userName: string
      userRefId?: number | string | null
      email: string | null
      [key: string]: unknown
    }
    profileDetails: LoginProfile
    studentStatusList?: StudentStatusList
    userAccess: LoginUserAccess[]
    LocationDetails: ConvocationLocationDetails | ConvocationLocationDetails[] | null
  }
}

function matchesStatus(value: unknown, expected: string) {
  return typeof value === 'string' && value.trim().toLowerCase() === expected
}

function studentStatusRecord(response: ConvocationLoginResponse | null) {
  const info = response?.studentInfo
  const list = info?.studentStatusList ?? response?.studentStatusList ?? []
  // Use one student's snapshot. Never combine partial or legacy status rows.
  return (Array.isArray(list) ? list : [list]).find((row) =>
    row && typeof row === 'object' &&
    (row.studentId == null || Number(row.studentId) === Number(info?.profileDetails.studentId)) &&
    ('faceVerificationStatus' in row || 'paymentStatus' in row || 'guestStatus' in row ||
      'studentPassStatus' in row || 'guestPassStatus' in row)
  )
}

export function withStudentStatus(response: ConvocationLoginResponse, changes: StudentStatus = {}): ConvocationLoginResponse {
  const current = studentStatusRecord(response)
  const studentStatusList = {
    faceVerificationStatus: '',
    paymentStatus: '',
    guestStatus: '',
    studentPassStatus: '',
    guestPassStatus: '',
    ...current,
    ...changes,
  }
  // A stale pass flag from a login without a guest cannot belong to a newly added guest.
  if (changes.guestStatus === 'Added' && !matchesStatus(current?.guestStatus, 'added')
    && matchesStatus(current?.guestPassStatus, 'generated') && changes.guestPassStatus == null) {
    studentStatusList.guestPassStatus = ''
  }
  // Keep the status in the same location as the API supplied it.
  if (response.studentInfo.studentStatusList == null && 'studentStatusList' in response) {
    return { ...response, studentStatusList }
  }
  return { ...response, studentInfo: { ...response.studentInfo, studentStatusList } }
}

export function getStudentStatus(response: ConvocationLoginResponse | null) {
  const status = studentStatusRecord(response)
  const guestAdded = matchesStatus(status?.guestStatus, 'added')
  return {
    faceVerified: matchesStatus(status?.faceVerificationStatus, 'verified'),
    paid: matchesStatus(status?.paymentStatus, 'paid'),
    guestAdded,
    studentPassGenerated: matchesStatus(status?.studentPassStatus, 'generated'),
    guestPassGenerated: guestAdded && matchesStatus(status?.guestPassStatus, 'generated'),
    paymentCompletedAt: typeof status?.paymentCompletedAt === 'string' ? status.paymentCompletedAt : undefined,
  }
}

export interface LoginScreen {
  screenId: number
  screenCode?: string | null
  screenName: string
  screenPath?: string | null
  screenIcon?: string | null
  displayOrder?: number | null
}

export interface LoginUserAccess {
  roleId: number
  roleName?: string
  screens?: LoginScreen[] | null
}

export function getLoginGuestCount(response: ConvocationLoginResponse | null): number | null {
  if (!response) return null
  const raw =
    response.studentInfo.profileDetails.guest_count ??
    response.studentInfo.userDetails.guest_count ??
    (response.studentInfo as Record<string, unknown>).guest_count ??
    (response as unknown as Record<string, unknown>).guest_count
  if (raw === null || raw === undefined || raw === '') return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null
}

export function mapLoginStudent(response: ConvocationLoginResponse): Student {
  const { profileDetails: profile, userDetails: user } = response.studentInfo
  const field = (key: string) => typeof profile[key] === 'string' ? profile[key] as string : ''
  const photo = profile.profilePicPath || profile.profilePhoto
  const photoUrl = photo ? new URL(photo, LOGIN_URL).href
    : profile.photoBase64 ? profile.photoBase64.startsWith('data:') ? profile.photoBase64 : `data:image/jpeg;base64,${profile.photoBase64}` : ''
  const postalAddress = [profile.address, field('pincode') && !profile.address?.includes(field('pincode')) ? field('pincode') : ''].filter(Boolean).join(' — ')
  return {
    name: profile.studentName,
    userRefId: user.userRefId,
    registerNumber: profile.studentRefId || String(profile.studentId),
    netId: user.userName,
    registrationId: field('registration_no'),
    department: field('departmentName'),
    degree: profile.degree || '',
    program: profile.prog_name || '',
    academicYear: profile.academicYear || '',
    graduationYear: field('graduationYear'),
    email: profile.officialMailId || user.email || '',
    personalEmail: profile.personalEmail || '',
    mobile: profile.studentMobileNo || '',
    postalAddress,
    communicationAddress: postalAddress,
    photoUrl,
  }
}

export async function loginStudent(userName: string, password: string): Promise<ConvocationLoginResponse> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 25000)
  try {
    const response = await fetch(LOGIN_URL, {
      method: 'POST',
      headers: { accept: '*/*', 'Content-Type': 'application/json' },
      body: JSON.stringify({ userName: userName.trim().toLowerCase(), password, isEncrypted: true, loginType: 1, userType: 1 }),
      signal: controller.signal,
    })
    const body = await response.json().catch(() => null)
    if (!response.ok || body?.studentInfo?.success !== true) {
      const message = body?.studentInfo?.message || body?.message
      throw new Error(typeof message === 'string' ? message : 'Login failed. Please check your Student ID and password.')
    }
    if (typeof body.token !== 'string' || !body.token || !body.studentInfo?.userDetails?.userName
      || !body.studentInfo?.profileDetails?.studentName || !body.studentInfo?.profileDetails?.studentId) {
      throw new Error('The login response is incomplete. Please contact support.')
    }
    return body as ConvocationLoginResponse
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Login timed out. Please try again.', { cause: error })
    if (error instanceof TypeError) throw new Error('Unable to connect to the login service. Please try again.', { cause: error })
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
}
