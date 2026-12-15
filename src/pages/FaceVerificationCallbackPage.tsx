import { useEffect, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router-dom'
import { FaceVerificationResultPage, type FaceVerificationResult } from './FaceVerificationResultPage'
import { selectStudent } from '../store/auth'
import { exchangeCallback } from '../store/verification'
import { verificationPhotoUrl } from '../services/verification'
import type { RootState, AppDispatch } from '../store'

interface Props {
  onContinue: () => void
  onRetry: () => void
  onRaiseQuery: () => void
}

export function FaceVerificationCallbackPage(props: Props) {
  const { search, pathname } = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const auth = useSelector((state: RootState) => state.auth)
  const student = useSelector(selectStudent)
  const params = useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search])
  const token = auth.loginResponse?.token

  useEffect(() => {
    if (token) void dispatch(exchangeCallback(params))
  }, [dispatch, params, token])

  if (!token) {
    return <div className="page prototype-page face-result-page"><section className="panel face-result-card">
      <h2>Sign in to complete verification</h2>
      <p className="face-result-message">Your login session is required to process the verification response.</p>
      <button className="flow-primary" onClick={() => navigate('/login', { state: { from: pathname + search } })}>Sign in</button>
    </section></div>
  }

  const verification = auth.verification
  const current = verification.params.code === params.code
    && verification.studentId === auth.loginResponse?.studentInfo.profileDetails.studentId
  const status = current && verification.status !== 'idle' ? verification.status : 'pending'
  const result: FaceVerificationResult = {
    status, referenceId: student.registerNumber, processedAt: verification.processedAt,
    message: status === 'pending' ? 'Please wait while we confirm your verification result.' : verification.message,
  }
  const responsePhotoUrl = current ? verificationPhotoUrl(verification.response) : undefined
  return <FaceVerificationResultPage {...props} student={student} result={result} photoUrl={responsePhotoUrl || auth.capturedPhotoUrl} />
}
