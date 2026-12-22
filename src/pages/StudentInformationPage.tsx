import { Icon } from '../components/ui/Icon'
import { STUDENT } from '../config/student'
import type { Student } from '../types/registration'

interface StudentInformationPageProps {
  student?: Student
  faceVerified: boolean
  paymentCompleted: boolean
  onViewPayment: () => void
  onContinue: () => void
}

export function StudentInformationPage({
  student = STUDENT, faceVerified, paymentCompleted, onViewPayment, onContinue,
}: StudentInformationPageProps) {
  return (
    <div className="page prototype-page student-info-page">
      <div className="five-step-progress" aria-label="Registration progress">
        <span className="active">1</span><i/><span>2</span><i/><span>3</span><i/><span>4</span><i/><span>5</span>
      </div>
      <section className="panel student-information-card">
        <header>
          <div>
            <p className="eyebrow">GRADUATE RECORD</p>
            <h2>Review & Confirm Student Details</h2>
          </div>
        </header>

        <div className="student-record-banner">
          <div className="large-avatar">
            {student.photoUrl
              ? <img src={student.photoUrl} alt={student.name} />
              : student.name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h3>{student.name}</h3>
            <span>{student.registrationId || '-'}</span>
          </div>
        </div>

        <div className="student-information-overview">
          <div className="student-information-column academic-column">
            <div className="student-information-field">
              <span className="student-information-icon"><Icon name="cap" size={18}/></span>
              <div><span>Degree</span><strong>{student.degree || '-'}</strong></div>
            </div>
            <div className="student-information-field">
              <span className="student-information-icon"><Icon name="calendar" size={18}/></span>
              <div><span>Program</span><strong>{student.program || '-'}</strong></div>
            </div>
            <div className="student-information-field">
              <span className="student-information-icon"><Icon name="calendar" size={18}/></span>
              <div><span>{student.graduationYear ? 'Graduation Year' : 'Academic Year'}</span><strong>{student.graduationYear || student.academicYear || '-'}</strong></div>
            </div>
          </div>

          <div className="student-information-column contact-column">
            <div className="student-information-field">
              <span className="student-information-icon"><Icon name="mail" size={18}/></span>
              <div>
                <span>Email Address</span>
                <div className="student-information-email-list">
                  <span>
                    <small>Institutional email</small>
                    <strong className="student-information-link">{student.email || '-'}</strong>
                  </span>
                  <span>
                    <small>Personal email</small>
                    <strong className="student-information-link">{student.personalEmail || '-'}</strong>
                  </span>
                </div>
              </div>
            </div>
            <div className="student-information-field student-phone-field">
              <span className="student-information-icon"><Icon name="phone" size={18}/></span>
              <div>
                <span>Phone Number</span>
                <strong>{student.mobile || '-'}</strong>
              </div>
            </div>
          </div>

          <div className="student-information-column address-column">
            <div className="student-information-field">
              <span className="student-information-icon"><Icon name="location" size={18}/></span>
              <div><span>Postal Address</span><strong>{student.postalAddress || '-'}</strong></div>
            </div>
            <div className="student-information-field">
              <span className="student-information-icon"><Icon name="location" size={18}/></span>
              <div><span>Communication Address</span><strong>{student.communicationAddress || '-'}</strong></div>
            </div>
          </div>
        </div>

        <div className="screen-actions student-verification-actions">
          <button type="button" className="flow-primary" disabled={faceVerified} onClick={onContinue}>
            {faceVerified
              ? <><Icon name="check" size={18}/> Face already verified</>
              : <>Continue to Live Photo Capture <Icon name="arrow" size={18}/></>}
          </button>
          {faceVerified && (
            <button type="button" className="flow-primary" onClick={onViewPayment}>
              {paymentCompleted ? 'View Payment Receipt' : 'Continue to Payment'} <Icon name="arrow" size={18}/>
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
