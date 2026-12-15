import { createAsyncThunk } from '@reduxjs/toolkit'
import type { ConvocationLoginResponse } from '../services/auth'
import { exchangeVerificationCode, verificationOutcome, type CallbackParams } from '../services/verification'

export interface VerificationState {
  status: 'idle' | 'pending' | 'success' | 'failed'
  studentId: number | null
  params: CallbackParams
  response: unknown
  message: string
  processedAt: string
}

export const initialVerification: VerificationState = {
  status: 'idle', studentId: null, params: {}, response: null, message: '', processedAt: '',
}

export const exchangeCallback = createAsyncThunk<
  { response: unknown; status: 'success' | 'failed'; message: string; processedAt: string },
  CallbackParams,
  { state: { auth: { loginResponse: ConvocationLoginResponse | null; verification: VerificationState } }; rejectValue: string }
>('auth/exchangeCallback', async (params, { getState, rejectWithValue }) => {
  const login = getState().auth.loginResponse
  if (!login?.token) return rejectWithValue('Please sign in before completing verification.')
  if (params.error) return rejectWithValue(params.error_description || 'Verification was cancelled or declined. Please try again.')
  if (!params.code) return rejectWithValue('The verification response did not include an authorization code. Please start verification again.')
  try {
    const response = await exchangeVerificationCode(params, login)
    const outcome = verificationOutcome(response)
    return {
      response, status: outcome || 'failed', processedAt: new Date().toISOString(),
      message: outcome === 'success' ? 'Your face matched the university record successfully.'
        : outcome === 'failed' ? 'Your face did not match the university record. Please start a new verification.'
          : 'The service returned an unrecognized verification result. Please contact support.',
    }
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Unable to complete verification. Please try again.')
  }
}, {
  condition: (params, { getState }) => {
    const { verification, loginResponse } = getState().auth
    if (!loginResponse) return false
    // An authorization code is single-use. Never exchange it again, even after failure.
    return verification.status === 'idle' || verification.params.code !== params.code
      || verification.studentId !== loginResponse.studentInfo.profileDetails.studentId
  },
})
