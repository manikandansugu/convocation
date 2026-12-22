import { createAsyncThunk, createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { DEFAULT_STAFF, type StaffMember } from '../config/staff'
import { DEFAULT_FACULTY } from '../config/faculty'
import { STUDENT } from '../config/student'
import type { FacultyMember } from '../types/faculty'
import type { PaymentReceipt } from '../types/registration'
import { LOGIN_RESPONSE_KEY, mapLoginStudent, type ConvocationLoginResponse } from '../services/auth'
import { getConvocationGuests, type SavedGuest } from '../services/guests'
import { loadConvocationStudentPass, type ConvocationStudentPassRecord } from '../services/student'
import { exchangeCallback, initialVerification, type VerificationState } from './verification'

interface AuthState {
  role: 'student' | 'staff' | null
  loginResponse: ConvocationLoginResponse | null
  staff: StaffMember
  faculty: FacultyMember
  capturedPhotoUrl: string
  verification: VerificationState
  sessionPayment?: Required<PaymentReceipt>
  guestLookup?: { requestId: string; guests?: SavedGuest[]; failed?: boolean }
  passIssuedThisSession: boolean
  pass?: { requestId: string; record?: ConvocationStudentPassRecord; failed?: boolean }
}

const emptyState: AuthState = {
  role: null, loginResponse: null, staff: DEFAULT_STAFF,
  faculty: DEFAULT_FACULTY, capturedPhotoUrl: '',
  verification: initialVerification,
  passIssuedThisSession: false,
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

export const loadStudentGuests = createAsyncThunk<SavedGuest[], 'initial' | 'refresh' | 'beforeSave' | 'afterSave', { state: { auth: AuthState } }>(
  'auth/loadStudentGuests',
  async (reason, { getState, signal, requestId }) => {
    const login = getState().auth.loginResponse
    if (!login?.token) throw new Error('Please sign in to view guest details.')
    const guests = await getConvocationGuests(login.token, login.studentInfo.profileDetails.studentId, signal)
    if (getState().auth.guestLookup?.requestId !== requestId) throw new Error('Guest lookup was superseded.')
    if (reason === 'afterSave' && !guests.length) throw new Error('The saved guest is not available yet.')
    return guests
  },
  {
    condition: (reason, { getState }) => {
      const { role, guestLookup } = getState().auth
      if (role !== 'student' || (reason === 'initial' && guestLookup)) return false
      return !guestLookup || Boolean(guestLookup.guests || guestLookup.failed)
    },
  },
)

export const loadStudentPass = createAsyncThunk<ConvocationStudentPassRecord, 'guestAdded' | void, { state: { auth: AuthState } }>(
  'auth/loadStudentPass',
  async (reason, { getState, signal }) => {
    const { loginResponse: login, guestLookup, passIssuedThisSession } = getState().auth
    if (!login?.token) throw new Error('Please sign in to view your pass.')
    const guests = reason === 'guestAdded' ? undefined : guestLookup?.guests
    const viewExisting = passIssuedThisSession || Boolean(guests?.length)
    return loadConvocationStudentPass(login.token, login.studentInfo.profileDetails.studentId, viewExisting, signal, guests)
  },
  {
    // Share a pending request and reuse the issued pass on repeat visits.
    condition: (reason, { getState }) => {
      const { pass, role } = getState().auth
      return role === 'student' && (!pass || pass.failed === true || (reason === 'guestAdded' && Boolean(pass.record)))
    },
  },
)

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
    paymentRecorded: (state, action: PayloadAction<{ studentId: number; receipt: Required<PaymentReceipt> }>) => {
      if (state.loginResponse?.studentInfo.profileDetails.studentId === action.payload.studentId) {
        state.sessionPayment = action.payload.receipt
      }
    },
    verificationReset: (state) => { state.verification = initialVerification },
    loggedOut: () => emptyState,
  },
  extraReducers: (builder) => {
    builder.addCase(loadStudentGuests.pending, (state, action) => {
      // Keep the form mounted while its submit handler checks for a concurrent registration.
      state.guestLookup = {
        requestId: action.meta.requestId,
        guests: action.meta.arg === 'beforeSave' ? state.guestLookup?.guests : undefined,
      }
    }).addCase(loadStudentGuests.fulfilled, (state, action) => {
      if (state.guestLookup?.requestId !== action.meta.requestId) return
      state.guestLookup.guests = action.payload
    }).addCase(loadStudentGuests.rejected, (state, action) => {
      if (state.guestLookup?.requestId !== action.meta.requestId) return
      state.guestLookup.failed = true
    })
    builder.addCase(loadStudentPass.pending, (state, action) => {
      state.pass = { requestId: action.meta.requestId }
    }).addCase(loadStudentPass.fulfilled, (state, action) => {
      if (state.pass?.requestId !== action.meta.requestId || !state.loginResponse) return
      state.pass.record = action.payload
      state.passIssuedThisSession = true
    }).addCase(loadStudentPass.rejected, (state, action) => {
      if (state.pass?.requestId === action.meta.requestId) state.pass.failed = true
    })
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

export const { studentLoggedIn, staffLoggedIn, photoCaptured, paymentRecorded, loggedOut, verificationReset } = authSlice.actions
export const authReducer = authSlice.reducer
export const selectStudent = createSelector(
  [(state: { auth: AuthState }) => state.auth.loginResponse],
  (response) => response ? mapLoginStudent(response) : STUDENT,
)
