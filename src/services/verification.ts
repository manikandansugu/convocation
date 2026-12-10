import type { ConvocationLoginResponse } from './auth'

export const IDVS_CALLBACK_URL = 'https://manikandansugu.github.io/convocation/face-verification-result'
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

export function verificationOutcome(body: unknown): 'success' | 'failed' | null {
  if (!body || typeof body !== 'object') return null
  const record = body as Record<string, unknown>
  const nested = [record.data, record.result, record.studentInfo, record.profileDetails]
    .map(verificationOutcome).filter((value) => value !== null)
  const match = record.is_matched ?? record.isMatched ?? record.matched
  if (match === false || match === 0 || match === 'false' || record.success === false || nested.includes('failed')) return 'failed'
  if (match === true || match === 1 || match === 'true') return 'success'
  const status = typeof record.status === 'string' ? record.status.toLowerCase().replace(/[\s_-]/g, '') : ''
  if (['failed', 'notmatched', 'error', 'failure'].includes(status)) return 'failed'
  if (['success', 'matched', 'verified'].includes(status) || nested.includes('success') || record.success === true) return 'success'
  return null
}

export async function exchangeVerificationCode(params: CallbackParams, login: ConvocationLoginResponse): Promise<unknown> {
  const response = await fetch('https://campustrustapi.srmnec.com/api/convocationexchangecode', {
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
