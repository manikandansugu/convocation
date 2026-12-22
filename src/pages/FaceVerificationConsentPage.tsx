import { useState } from 'react'
import { useSelector } from 'react-redux'
import { VerificationProgress } from '../components/VerificationProgress'
import { Icon } from '../components/ui/Icon'
import { initiateFaceVerification } from '../services/verification'
import type { RootState } from '../store'

interface FaceVerificationConsentPageProps {
  totalSteps: 4 | 5
  onAgree: (idvsUrl: string | null) => void | Promise<void>
  onBack: () => void
}

export function FaceVerificationConsentPage({ totalSteps, onAgree, onBack }: FaceVerificationConsentPageProps) {
  const [consented, setConsented] = useState(false)
  const [idvsUrl, setIdvsUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const token = useSelector((state: RootState) => state.auth.loginResponse?.token)
  const studentId = useSelector((state: RootState) => state.auth.loginResponse?.studentInfo.profileDetails.studentId)
  const netId = useSelector((state: RootState) => state.auth.loginResponse?.studentInfo.userDetails.userName)

  const handleConsentChange = async (checked: boolean) => {
    setConsented(checked)
    if (checked && token && studentId && netId) {
      setLoading(true)
      try {
        const response = (await initiateFaceVerification(token, studentId, netId)) as { authorizationUrl?: string } | null
        console.log('Face verification initiation response:', response)
        setIdvsUrl(response?.authorizationUrl || null)
        return response
      } catch {
        // Initiation error does not break the consent checkbox UI.
      } finally {
        setLoading(false)
      }
    }
    return null
  }

  console.log('Face verification initiation URL:', idvsUrl)
  return (
    <div className="page prototype-page face-consent-page">
      <VerificationProgress totalSteps={totalSteps} />
      <section className="panel face-consent-card" aria-labelledby="face-consent-title">
        <div className="face-consent-heading">
          <span className="face-consent-icon"><Icon name="shield" size={26} /></span>
          <div><p className="eyebrow">IDENTITY VERIFICATION</p><h2 id="face-consent-title">Consent for Face Verification</h2></div>
        </div>
        <p>To confirm your identity for convocation registration, we need to verify your face against the photo held in the university records.</p>
        <div className="face-consent-section">
          <h3>What we will do</h3>
          <ul>
            <li>Use your device camera to capture a live image of your face.</li>
            <li>Compare it with your photo in the university records (one-to-one match).</li>
            <li>Record the result (Matched / Not Matched) against your registration.</li>
          </ul>
        </div>
        <div className="face-consent-section">
          <h3>Why we are doing it</h3>
          <p>Only to verify your identity for convocation registration and attendance.</p>
        </div>
        <div className="face-consent-section">
          <h3>What data is involved</h3>
          <p>Your live face image, your photo on record, and the verification result.</p>
        </div>
        <div className="face-consent-section">
          <h3>Before you start</h3>
          <p>For a successful match, please:</p>
          <ul>
            <li>Remove your <strong>cap, hat, or any head covering</strong> (except for religious or medical reasons).</li>
            <li>Remove your <strong>glasses and sunglasses</strong>.</li>
            <li>Face the camera directly in a <strong>well-lit place</strong>.</li>
            <li>Keep your face fully visible, with no mask and no hair covering your face.</li>
          </ul>
        </div>
        <div>
          <label className="face-consent-checkbox">
            <input type="checkbox" checked={consented} required onChange={(event) => handleConsentChange(event.target.checked)} />
            <span>I have read and understood the above information, and I hereby consent to the capture and verification of my facial image solely for the purpose of convocation registration.</span>
          </label>
          <div className="face-consent-actions">
            <button type="button" className="secondary-button" onClick={onBack}>Back</button>
            <button type="button" className="flow-primary" disabled={!consented || loading} onClick={() => {
              if (!consented || loading) return
              onAgree(idvsUrl)
            }}>
              Agree &amp; Continue Camera <Icon name="arrow" size={18} />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
