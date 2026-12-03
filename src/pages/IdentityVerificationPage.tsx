import { Icon } from '../components/ui/Icon'
import studentPhoto from '../assets/aadhithya-raj.jpg'

interface IdentityVerificationPageProps {
  onBack: () => void
  onStartVerification: (photoUrl: string) => void
  onPhotoCaptured?: (photoUrl: string) => void
  onNavigateToQueries?: () => void
  photoUrl?: string
}

export function IdentityVerificationPage({ onBack, onStartVerification, onPhotoCaptured, onNavigateToQueries, photoUrl }: IdentityVerificationPageProps) {
  const activePhoto = photoUrl || studentPhoto

  const handleCapture = () => {
    onPhotoCaptured?.(activePhoto)
    onStartVerification(activePhoto)
  }

  return (
    <div className="page prototype-page identity-page">
      <div className="five-step-progress">
        <span className="done">
          <Icon name="check" size={16} />
        </span>
        <i className="done" />
        <span className="active">2</span>
        <i />
        <span>3</span>
        <i />
        <span>4</span>
        <i />
        <span>5</span>
      </div>
      <section className="panel identity-card">
        <div className="camera-preview">
          <div className="face-guide-wrap">
            <div className="face-guide">
              <img
                src={activePhoto}
                alt="Student face captured for identity verification"
              />
            </div>
          </div>
          <div className="camera-status">
            <span /> Position your face inside the guide
          </div>
        </div>
        <div className="capture-instructions">
          <p className="eyebrow">CAPTURE GUIDELINES</p>
          <h2>Capture your live photo</h2>
          <ul>
            <li>
              <Icon name="check" size={15} /> This photo is required for event
              day campus check-in face recognition.
            </li>
            <li>
              <Icon name="check" size={15} /> Also used for auditorium entrance
              gate verification.
            </li>
            <li>
              <Icon name="check" size={15} /> Will be embossed directly on your
              official Graduation Day Pass.
            </li>
            <li>
              <Icon name="check" size={15} /> Ensure a well-lit area with a
              plain background.
            </li>
          </ul>
          <button className="capture-button" onClick={handleCapture}>
            <Icon name="camera" size={18} />
            Capture live photo &amp; verify
          </button>
          <div className="privacy-note">
            Secure facial recognition data is retained only for Graduation Day
            verification access.
          </div>
        </div>
      </section>
      <section className="panel identity-support-card">
        <span className="identity-support-icon">
          <Icon name="help" size={22} />
        </span>
        <div className="identity-support-copy">
          <p className="eyebrow">FACE CAPTURE SUPPORT</p>
          <h3>Having trouble capturing your live photo?</h3>
          <p>Raise a support query and our team will assist you with the face-capture and verification process.</p>
        </div>
        <button type="button" className="identity-raise-query-button" onClick={onNavigateToQueries}>
          <Icon name="help" size={16} />
          Raise Query
        </button>
      </section>
      <div className="standalone-actions identity-back-action">
        <button className="secondary-button" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}
