import type { ConvocationLoginResponse } from './auth'
import { API_BASE_URL } from './api'

// export const IDVS_CALLBACK_URL = 'https://convocation.demosrmt.com/face-verification-result'
// export const IDVS_CALLBACK_URL = 'https://campustrustapi.demosrmt.com/convocation/face-verification-result'
export const IDVS_CALLBACK_URL = "https://manikandansugu.github.io/convocation/face-verification-result"
// export const IDVS_CALLBACK_URL = "https://oeconvocation.srmist.edu.in/convocation/face-verification-result"
// export const IDVS_CALLBACK_URL = "https://convocation.demosrmt.com/convocation/face-verification-result"
export type CallbackParams = Record<string, string>

export function createExchangeRequest(params: CallbackParams, login: ConvocationLoginResponse) {
  const profile = login.studentInfo.profileDetails
  return {
    code: params.code,
    redirectURL: IDVS_CALLBACK_URL,
    studentId: profile.studentId,
    facultyId: 0,
    referenceId: profile.studentRefId,
    firstName: profile.studentName.trim().split(/\s+/)[0],
    gender: typeof profile.gender === 'string' ? profile.gender : '',
    dataset_name: typeof profile.dataset_name === 'string' ? profile.dataset_name : '',
  }
}

export interface ConvocationExchangeResponse {
  responseCode: string
  responseMessage: string
  photoSavedStatus: string
  photoBase64: string
  onetoonematching: boolean
}

export function verificationOutcome(body: unknown): 'success' | 'failed' | null {
  if (!body || typeof body !== 'object') return null

  const record = body as Record<string, unknown>
  // responseCode describes fetching the photo; only the match flag verifies identity.
  if (record.onetoonematching === true) return 'success'
  if (record.onetoonematching === false) return 'failed'

  return null
}

export function verificationPhotoUrl(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined
  const raw = (body as Record<string, unknown>).photoBase64
  if (typeof raw !== 'string' || !raw.trim()) return undefined
  return raw.startsWith('data:') ? raw : `data:image/jpeg;base64,${raw}`
}

export async function exchangeVerificationCode(params: CallbackParams, login: ConvocationLoginResponse): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}/api/convocationexchangecode`, {
    method: 'POST',
    headers: { accept: '*/*', Authorization: `bearer ${login.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(createExchangeRequest(params, login)),
    signal: AbortSignal.timeout(30000),
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(response.status === 401 ? 'Your login session has expired. Please sign in and start verification again.'
      : 'The verification service could not exchange this code. Please start a new verification.')
  }
  return body
}

export async function initiateFaceVerification(token: string, studentId: string | number, netId: string): Promise<unknown> {
  const url = `${API_BASE_URL}/api/initiatefaceverification/${encodeURIComponent(String(studentId))}/${encodeURIComponent(netId)}`
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(30000),
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(response.status === 401
      ? 'Your login session has expired. Please sign in and start verification again.'
      : 'Unable to initiate face verification. Please try again.')
  }
  return body
}
