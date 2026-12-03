import { useState } from 'react'
import { Icon } from '../components/ui/Icon'

interface FaceVerificationConsentPageProps {
  onAgree: () => void
  onBack: () => void
}

export function FaceVerificationConsentPage({ onAgree, onBack }: FaceVerificationConsentPageProps) {
  const [consented, setConsented] = useState(false)
  const [redirecting, setRedirecting] = useState(false)

  return (
    <div className="page prototype-page face-consent-page">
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
        <form onSubmit={(event) => {
          event.preventDefault()
          if (!consented || redirecting) return
          setRedirecting(true)
          onAgree()
        }}>
          <label className="face-consent-checkbox">
            <input type="checkbox" checked={consented} required disabled={redirecting} onChange={(event) => setConsented(event.target.checked)} />
            <span>I have read the above and I consent to the capture and verification of my face for convocation registration.</span>
          </label>
          <div className="face-consent-actions">
            <button type="button" className="secondary-button" onClick={onBack} disabled={redirecting}>Back</button>
            <button type="submit" className="flow-primary" disabled={!consented || redirecting}>
              {redirecting ? 'Opening Camera…' : 'Agree & Continue Camera'} <Icon name="arrow" size={18} />
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
