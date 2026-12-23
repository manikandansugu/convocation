import { configureStore } from '@reduxjs/toolkit'
import { FLUSH, PAUSE, PERSIST, PURGE, REGISTER, REHYDRATE, createMigrate, createTransform, persistReducer, persistStore } from 'redux-persist'
import { withStudentStatus } from '../services/auth'
import { sessionStorageAdapter } from './sessionStorage'
import { authReducer } from './auth'
import type { VerificationState } from './verification'

const recoverInterruptedVerification = createTransform<VerificationState, VerificationState>(
  (state) => state,
  (state) => state.status === 'pending' ? {
    ...state, status: 'failed', message: 'Verification was interrupted. Please start a new camera verification.',
  } : state,
  { whitelist: ['verification'] },
)
// Older sessions stored successful steps separately from the login response.
const migrate = createMigrate({
  2: (state) => {
    const auth = state as typeof state & ReturnType<typeof authReducer>
    if (!auth?.loginResponse) return state
    const { loginResponse, verification, sessionPayment, guestAddedThisSession, passIssuedThisSession } = auth
    const verified = verification?.status === 'success' && verification.studentId === loginResponse.studentInfo.profileDetails.studentId
    return {
      ...auth,
      loginResponse: withStudentStatus(loginResponse, {
        ...(verified && { faceVerificationStatus: 'Verified' }),
        ...(sessionPayment?.paymentId?.trim() && { paymentStatus: 'Paid' }),
        ...(guestAddedThisSession && { guestStatus: 'Added' }),
        ...(passIssuedThisSession && { studentPassStatus: 'Generated' }),
      }),
    }
  },
})

// Persist the completed status, but keep pass photos and guest details in memory only.
const persistedAuth = persistReducer({
  key: 'auth', version: 2, storage: sessionStorageAdapter, migrate,
  blacklist: ['pass', 'guestLookup'], transforms: [recoverInterruptedVerification],
}, authReducer)

export const store = configureStore({
  reducer: { auth: persistedAuth },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({
    serializableCheck: { ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER] },
  }),
})
export const persistor = persistStore(store)
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
