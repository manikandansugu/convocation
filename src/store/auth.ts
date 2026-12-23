import { createAsyncThunk, createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { DEFAULT_STAFF, type StaffMember } from '../config/staff'
import { DEFAULT_FACULTY } from '../config/faculty'
import { STUDENT } from '../config/student'
import type { FacultyMember } from '../types/faculty'
import type { PaymentReceipt } from '../types/registration'
import { getStudentStatus, LOGIN_RESPONSE_KEY, mapLoginStudent, withStudentStatus, type ConvocationLoginResponse } from '../services/auth'
import { getConvocationGuests, type SavedGuest } from '../services/guests'
import { loadConvocationStudentPass, type ConvocationGuestDetail, type ConvocationStudentPassRecord } from '../services/student'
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
  guestAddedThisSession?: boolean
  passIssuedThisSession: boolean
  pass?: { requestId: string; record?: ConvocationStudentPassRecord; error?: string }
}

const emptyState: AuthState = {
  role: null, loginResponse: null, staff: DEFAULT_STAFF,
  faculty: DEFAULT_FACULTY, capturedPhotoUrl: '',
  verification: initialVerification,
  passIssuedThisSession: false,
}

// Migrate a login made before Redux Persist was introduced.
function initialState(): AuthState {
  try {
    const response = JSON.parse(sessionStorage.getItem(LOGIN_RESPONSE_KEY) || 'null') as ConvocationLoginResponse | null
    if (response?.token && response.studentInfo?.success && response.studentInfo.profileDetails) {
      return { ...emptyState, role: 'student', loginResponse: withStudentStatus(response) }
    }
  } catch { /* Invalid legacy sessions require a fresh login. */ }
  return emptyState
}

export const selectRegistrationStatus = createSelector(
  [(state: { auth: AuthState }) => state.auth.loginResponse],
  getStudentStatus,
)

export const selectPassRequest = createSelector(
  [(state: { auth: AuthState }) => state.auth.pass],
  (pass) => ({
    pending: Boolean(pass && !pass.record && !pass.error),
    error: pass?.error,
  }),
)

function markGuestAdded(state: AuthState) {
  if (!state.loginResponse) return
  state.guestAddedThisSession = true
  state.loginResponse = withStudentStatus(state.loginResponse, { guestStatus: 'Added' })
}

function hasGuestPass(guest: ConvocationGuestDetail) {
  return Boolean(guest.guest_convoc_reg_no?.trim() || guest.qr_link?.trim())
}

export const loadStudentGuests = createAsyncThunk<SavedGuest[], 'initial' | 'refresh' | 'beforeSave' | 'afterSave', { state: { auth: AuthState } }>(
  'auth/loadStudentGuests',
  async (_, { getState, signal, requestId }) => {
    const login = getState().auth.loginResponse
    if (!login?.token) throw new Error('Please sign in to view guest details.')
    const guests = await getConvocationGuests(login.token, login.studentInfo.profileDetails.studentId, signal)
    if (getState().auth.guestLookup?.requestId !== requestId) throw new Error('Guest lookup was superseded.')
    if (!guests.length && selectRegistrationStatus(getState()).guestAdded) {
      throw new Error('The saved guest is not available yet.')
    }
    return guests
  },
  {
    condition: (reason, { getState }) => {
      const { role, guestLookup } = getState().auth
      const { faceVerified, paid, guestAdded } = selectRegistrationStatus(getState())
      if (role !== 'student' || !faceVerified || !paid || (reason === 'initial' && guestLookup)) return false
      if (reason === 'beforeSave' && guestAdded) return false
      if ((reason === 'initial' || reason === 'refresh') && !guestAdded) return false
      return !guestLookup || Boolean(guestLookup.guests || guestLookup.failed)
    },
  },
)

export const loadStudentPass = createAsyncThunk<ConvocationStudentPassRecord, 'guestAdded' | void, { state: { auth: AuthState } }>(
  'auth/loadStudentPass',
  async (reason, { dispatch, getState, requestId, signal }) => {
    // Refresh once after saving so the guest page and the pass use the same records.
    if (reason === 'guestAdded') await dispatch(loadStudentGuests('afterSave'))
    const { loginResponse: login, guestLookup, guestAddedThisSession, passIssuedThisSession, pass } = getState().auth
    if (pass?.requestId !== requestId) throw new Error('Pass request was superseded.')
    if (!login?.token) throw new Error('Please sign in to view your pass.')
    const { studentPassGenerated, guestAdded, guestPassGenerated } = selectRegistrationStatus(getState())
    const record = await loadConvocationStudentPass(login.token, login.studentInfo.profileDetails.studentId, studentPassGenerated, signal, guestLookup?.guests)
    if (!guestAdded) return { ...record, guest_count: 0, student_guest_details: [] }
    if (guestPassGenerated) return record
    // After a new save or generation, only show guest passes with actual issuance data.
    const newIssuance = !studentPassGenerated || passIssuedThisSession || guestAddedThisSession
    return {
      ...record,
      student_guest_details: newIssuance ? record.student_guest_details?.filter(hasGuestPass) : [],
    }
  },
  {
    // Share a pending request and reuse the issued pass on repeat visits.
    condition: (reason, { getState }) => {
      const { pass, role } = getState().auth
      const { faceVerified, paid } = selectRegistrationStatus(getState())
      return role === 'student' && faceVerified && paid &&
        (!pass || Boolean(pass.error) || (reason === 'guestAdded' && Boolean(pass.record)))
    },
  },
)

const authSlice = createSlice({
  name: 'auth', initialState,
  reducers: {
    studentLoggedIn: (_state, action: PayloadAction<ConvocationLoginResponse>) => ({
      ...emptyState, role: 'student' as const, loginResponse: withStudentStatus(action.payload),
    }),
    staffLoggedIn: (_state, action: PayloadAction<{ staff?: StaffMember; faculty?: FacultyMember }>) => ({
      ...emptyState, role: 'staff' as const,
      staff: action.payload.staff || DEFAULT_STAFF,
      faculty: action.payload.faculty || DEFAULT_FACULTY,
    }),
    photoCaptured: (state, action: PayloadAction<string>) => { state.capturedPhotoUrl = action.payload },
    paymentRecorded: (state, action: PayloadAction<{ studentId: number; receipt: Required<PaymentReceipt> }>) => {
      if (state.loginResponse?.studentInfo.profileDetails.studentId === action.payload.studentId && action.payload.receipt.paymentId.trim()) {
        state.sessionPayment = action.payload.receipt
        state.loginResponse = withStudentStatus(state.loginResponse, { paymentStatus: 'Paid' })
      }
    },
    guestRegistered: (state, action: PayloadAction<number>) => {
      if (state.loginResponse?.studentInfo.profileDetails.studentId === action.payload) markGuestAdded(state)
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
      // A concurrent registration discovered at submission also prevents another save.
      if (action.meta.arg === 'beforeSave' && action.payload.length) markGuestAdded(state)
      // A retry can recover guest details after a student-only pass was cached.
      if (action.payload.length && state.pass?.record && !state.pass.record.student_guest_details?.length &&
        (getStudentStatus(state.loginResponse).guestPassGenerated || state.guestAddedThisSession)) {
        state.pass = undefined
      }
    }).addCase(loadStudentGuests.rejected, (state, action) => {
      if (state.guestLookup?.requestId !== action.meta.requestId) return
      state.guestLookup.failed = true
    })
    builder.addCase(loadStudentPass.pending, (state, action) => {
      state.pass = { requestId: action.meta.requestId }
    }).addCase(loadStudentPass.fulfilled, (state, action) => {
      if (state.pass?.requestId !== action.meta.requestId || !state.loginResponse) return
      state.pass.record = action.payload
      const { studentPassGenerated, guestAdded, guestPassGenerated } = getStudentStatus(state.loginResponse)
      // Generation covers the registered guest even if QR details arrive later.
      // Viewing an existing student pass still requires evidence of guest issuance.
      const issuedGuestPass = guestAdded && !guestPassGenerated &&
        (!studentPassGenerated || action.payload.student_guest_details?.some(hasGuestPass))
      if (!studentPassGenerated) state.passIssuedThisSession = true
      if (!studentPassGenerated || issuedGuestPass) {
        state.loginResponse = withStudentStatus(state.loginResponse, {
          ...(!studentPassGenerated && { studentPassStatus: 'Generated' }),
          ...(issuedGuestPass && { guestPassStatus: 'Generated' }),
        })
      }
    }).addCase(loadStudentPass.rejected, (state, action) => {
      if (state.pass?.requestId !== action.meta.requestId) return
      state.pass.error = getStudentStatus(state.loginResponse).studentPassGenerated
        ? 'Unable to load your passes. Please try again.'
        : 'Unable to generate your passes. Please try again.'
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
      if (action.payload.status === 'success' && state.loginResponse &&
        state.verification.studentId === state.loginResponse.studentInfo.profileDetails.studentId) {
        state.loginResponse = withStudentStatus(state.loginResponse, { faceVerificationStatus: 'Verified' })
      }
    }).addCase(exchangeCallback.rejected, (state, action) => {
      if (state.verification.status !== 'pending' || state.verification.params.code !== action.meta.arg.code) return
      state.verification.status = 'failed'
      state.verification.message = action.payload || 'Verification could not be completed. Please start again.'
    })
  },
})

export const { studentLoggedIn, staffLoggedIn, photoCaptured, paymentRecorded, guestRegistered, loggedOut, verificationReset } = authSlice.actions
export const authReducer = authSlice.reducer
export const selectStudent = createSelector(
  [(state: { auth: AuthState }) => state.auth.loginResponse],
  (response) => response ? mapLoginStudent(response) : STUDENT,
)
