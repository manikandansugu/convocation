import { Icon } from '../components/ui/Icon'
import type { Student } from '../types/registration'

export type FaceVerificationStatus = 'pending' | 'success' | 'failed'

export interface FaceVerificationResult {
  status: FaceVerificationStatus
  referenceId: string
  processedAt: string
  message?: string
  matchScore?: number
}

interface FaceVerificationResultPageProps {
  student: Student
  result: FaceVerificationResult
  photoUrl?: string
  onContinue: () => void
  onRetry: () => void
  onRaiseQuery: () => void
}

export function FaceVerificationResultPage({
  student,
  result,
  photoUrl,
  onContinue,
  onRetry,
  onRaiseQuery,
}: FaceVerificationResultPageProps) {
  const verified = result.status === 'success'
  const pending = result.status === 'pending'

  return (
    <div className="page prototype-page face-result-page">
      <div className="five-step-progress" aria-label="Registration progress">
        <span className="done"><Icon name="check" size={16} /></span>
        <i className="done" />
        <span className={verified ? 'done' : 'active'}>{verified ? <Icon name="check" size={16} /> : 2}</span>
        <i className={verified ? 'done' : ''} />
        <span>3</span><i /><span>4</span><i /><span>5</span>
      </div>
      <section className={`panel face-result-card ${result.status}`} aria-busy={pending}>
        <div className="face-result-status-icon">
          <Icon name={pending ? 'clock' : verified ? 'check' : 'x'} size={34} />
        </div>

        <h2>{pending ? 'Confirming face verification' : verified ? 'Face verification successful' : 'Face verification unsuccessful'}</h2>
        <p className="face-result-message" role="status" aria-live="polite">
          {result.message || (verified
            ? 'Your live photo and student identity were matched successfully.'
            : 'We could not confidently match your live photo with the registered student photograph.')}
        </p>

        <div className="face-result-student">
          <div className="face-result-photo">
            {photoUrl || student.photoUrl
              ? <img src={photoUrl || student.photoUrl} alt={student.name} />
              : <span>{student.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>}
          </div>
          <div>
            <strong>{student.name}</strong>
            <span>{student.registerNumber}</span>
            <small>{student.degree} · {student.program || student.department}</small>
          </div>
          <span className={`face-result-badge ${result.status}`}>
            <Icon name={pending ? 'clock' : verified ? 'shield' : 'x'} size={14} /> {pending ? 'Processing' : verified ? 'Identity Verified' : 'Verification Failed'}
          </span>
        </div>

        {/* <dl className="face-result-details">
          <div><dt>Verification status</dt><dd>{verified ? 'Success' : 'Failed'}</dd></div>
          <div><dt>Reference ID</dt><dd>{result.referenceId}</dd></div>
          <div><dt>Processed at</dt><dd>{result.processedAt}</dd></div>
          {result.matchScore !== undefined && <div><dt>Face match score</dt><dd>{result.matchScore}%</dd></div>}
        </dl> */}

        {/* {verified ? (
          <div className="face-result-notice success">
            <Icon name="check" size={18} />
            <span>Your verified photograph is saved for campus check-in, auditorium entry, and your Graduation Day Pass.</span>
          </div>
        ) : (
          <div className="face-result-help">
            <strong>Before retrying</strong>
            <ul>
              <li>Use a well-lit area and a plain background.</li>
              <li>Remove sunglasses, masks, or anything covering your face.</li>
              <li>Keep your full face centered and look directly at the camera.</li>
            </ul>
          </div>
        )} */}

        {!pending && <div className="face-result-actions">
          {verified ? (
            <button type="button" className="flow-primary" onClick={onContinue}>
              Continue to Payment <Icon name="arrow" size={18} />
            </button>
          ) : (
            <>
              <button type="button" className="secondary-button" onClick={onRaiseQuery}>
                <Icon name="help" size={16} /> Raise Query
              </button>
              <button type="button" className="flow-primary" onClick={onRetry}>
                <Icon name="camera" size={17} /> Retry Verification
              </button>
            </>
          )}
        </div>}
      </section>
    </div>
  )
}
