import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { DEFAULT_STAFF, type StaffMember } from '../config/staff'
import { DEFAULT_FACULTY } from '../config/faculty'
import { STUDENT } from '../config/student'
import type { FacultyMember } from '../types/faculty'
import { LOGIN_RESPONSE_KEY, mapLoginStudent, type ConvocationLoginResponse } from '../services/auth'
import { exchangeCallback, initialVerification, type VerificationState } from './verification'

interface AuthState {
  role: 'student' | 'staff' | null
  loginResponse: ConvocationLoginResponse | null
  staff: StaffMember
  faculty: FacultyMember
  capturedPhotoUrl: string
  verification: VerificationState
}

const emptyState: AuthState = {
  role: null, loginResponse: null, staff: DEFAULT_STAFF,
  faculty: DEFAULT_FACULTY, capturedPhotoUrl: '',
  verification: initialVerification,
}

// Migrate a login made before Redux Persist was introduced, without changing its response.
function initialState(): AuthState {
  try {
    const response = JSON.parse(sessionStorage.getItem(LOGIN_RESPONSE_KEY) || 'null') as ConvocationLoginResponse | null
    if (response?.token && response.studentInfo?.success && response.studentInfo.profileDetails) {
      return { ...emptyState, role: 'student', loginResponse: response }
    }
  } catch { /* Invalid legacy sessions require a fresh login. */ }
  return emptyState
}

const authSlice = createSlice({
  name: 'auth', initialState,
  reducers: {
    studentLoggedIn: (_state, action: PayloadAction<ConvocationLoginResponse>) => ({
      ...emptyState, role: 'student' as const, loginResponse: action.payload,
    }),
    staffLoggedIn: (_state, action: PayloadAction<{ staff?: StaffMember; faculty?: FacultyMember }>) => ({
      ...emptyState, role: 'staff' as const,
      staff: action.payload.staff || DEFAULT_STAFF,
      faculty: action.payload.faculty || DEFAULT_FACULTY,
    }),
    photoCaptured: (state, action: PayloadAction<string>) => { state.capturedPhotoUrl = action.payload },
    verificationReset: (state) => { state.verification = initialVerification },
    loggedOut: () => emptyState,
  },
  extraReducers: (builder) => {
    builder.addCase(exchangeCallback.pending, (state, action) => {
      state.verification = {
        ...initialVerification, status: 'pending', params: action.meta.arg,
        studentId: state.loginResponse?.studentInfo.profileDetails.studentId || null,
      }
    }).addCase(exchangeCallback.fulfilled, (state, action) => {
      // Ignore responses for a previous account or verification attempt.
      if (state.verification.status !== 'pending' || state.verification.params.code !== action.meta.arg.code) return
      Object.assign(state.verification, action.payload)
    }).addCase(exchangeCallback.rejected, (state, action) => {
      if (state.verification.status !== 'pending' || state.verification.params.code !== action.meta.arg.code) return
      state.verification.status = 'failed'
      state.verification.message = action.payload || 'Verification could not be completed. Please start again.'
    })
  },
})

export const { studentLoggedIn, staffLoggedIn, photoCaptured, loggedOut, verificationReset } = authSlice.actions
export const authReducer = authSlice.reducer
export const selectStudent = createSelector(
  [(state: { auth: AuthState }) => state.auth.loginResponse],
  (response) => response ? mapLoginStudent(response) : STUDENT,
)
