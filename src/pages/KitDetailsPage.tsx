import { Icon, type IconName } from '../components/ui/Icon'
import { REGISTRATION_ID, STUDENT } from '../config/student'
import studentPhoto from '../assets/aadhithya-raj.jpg'
import type { Student } from '../types/registration'
import type { CertificateStatus } from '../types/certificate'

interface KitDetailsPageProps {
  student?: Student
  photoUrl?: string
  guestEnabled?: boolean
  certificateStatus?: CertificateStatus
  onConfirmCertificateReceipt?: () => void
}

interface IssuedKitItem {
  title: string
  status: string
  description: string
  icon: IconName
}

const ISSUED_KIT_ITEMS: IssuedKitItem[] = [
  {
    title: 'In-Person Face ID & Attendance',
    status: 'Recorded 08:15 AM',
    description: 'Campus entrance facial recognition check · No paper registration needed',
    icon: 'shield',
  },
  {
    title: 'Academic Gown',
    status: 'Gown Issued',
    description: 'Academic regalia gown (Size 40 / L) for ceremony procession',
    icon: 'cap',
  },
  {
    title: 'Breakfast Token',
    status: 'Token Issued',
    description: 'Token #BF-12001 · Valid for student and registered guest at Food Court 02',
    icon: 'ticket',
  },
  {
    title: 'Lunch Token',
    status: 'Token Issued',
    description: 'Token #LN-12001 · Valid after the ceremony and photo session at Food Court 02',
    icon: 'ticket',
  },
]

export function KitDetailsPage({
  student = STUDENT,
  photoUrl,
  guestEnabled = true,
  certificateStatus = { issued: false, received: false },
  onConfirmCertificateReceipt,
}: KitDetailsPageProps) {
  const [row = 'A', seat = '1'] = (student.seatNumber || 'A-1').split('-')

  return (
    <div className="page prototype-page kit-details-page">
      <section className="panel student-kit-panel">
        <div className="student-kit-profile">
          <div className="student-kit-photo">
            <img src={photoUrl || student.photoUrl || studentPhoto} alt={student.name} />
            <span><Icon name="check" size={13} /> Verified</span>
          </div>

          <div className="student-kit-identity">
            <div className="student-kit-title-row">
              <h2>{student.name}</h2>
              <span>{REGISTRATION_ID}</span>
            </div>
            <p>{student.degree} · {student.program || student.department}</p>
            <div className="student-kit-seat-details">
              <span><strong>BLOCK</strong> Front</span>
              <span><strong>ROW</strong> {row}</span>
              <span><strong>SEAT</strong> {seat}</span>
              <span><strong>GATE</strong> Gate 01</span>
            </div>
          </div>
        </div>

        <div className="student-kit-status-heading">
          <h3>Attendance & Graduation Kit Status (4/4 Completed)</h3>
          <span><Icon name="check" size={14} /> Clearance Complete</span>
        </div>

        <div className="student-kit-items">
          {ISSUED_KIT_ITEMS.map((item) => (
            <article className="student-kit-item" key={item.title}>
              <span className="student-kit-item-icon"><Icon name="check" size={18} /></span>
              <div>
                <div className="student-kit-item-title">
                  <h4>{item.title}</h4>
                  <span><Icon name={item.icon} size={13} /> {item.status}</span>
                </div>
                <p>{!guestEnabled && item.title === 'Breakfast Token' ? 'Token #BF-12001 · Valid for student at Food Court 02' : item.description}</p>
              </div>
            </article>
          ))}
        </div>

        <section className={`student-certificate-status ${certificateStatus.staffAcknowledged ? 'completed' : certificateStatus.received ? 'received' : certificateStatus.issued ? 'issued' : 'pending'}`}>
          <div className="student-certificate-status-icon">
            <Icon name={certificateStatus.staffAcknowledged ? 'check' : certificateStatus.received ? 'clock' : certificateStatus.issued ? 'award' : 'clock'} size={20} />
          </div>
          <div className="student-certificate-status-copy">
            <div>
              <h3>Degree Certificate Status</h3>
              <span>{certificateStatus.staffAcknowledged ? 'Handover Completed' : certificateStatus.received ? 'Awaiting Staff Acknowledgement' : certificateStatus.issued ? 'Certificate Issued' : 'Pending Staff Issuance'}</span>
            </div>
            <p>
              {certificateStatus.staffAcknowledged
                ? `Receipt confirmation acknowledged by ${certificateStatus.staffAcknowledgedBy || 'assigned staff'}${certificateStatus.staffAcknowledgedAt ? ` on ${certificateStatus.staffAcknowledgedAt}` : ''}.`
                : certificateStatus.received
                  ? `You confirmed receipt${certificateStatus.receivedAt ? ` on ${certificateStatus.receivedAt}` : ''}. Your assigned staff member must now acknowledge your confirmation.`
                : certificateStatus.issued
                  ? `Issued by ${certificateStatus.issuedBy || 'assigned staff'}${certificateStatus.issuedAt ? ` on ${certificateStatus.issuedAt}` : ''}. Please confirm that you received it.`
                  : 'Your assigned staff member must mark the certificate as issued before you can confirm receipt.'}
            </p>
          </div>
          <div className="student-certificate-confirmation">
            <button
              type="button"
              onClick={onConfirmCertificateReceipt}
              disabled={!certificateStatus.issued || certificateStatus.received}
            >
              <Icon name={certificateStatus.received ? 'check' : 'award'} size={15} />
              {certificateStatus.received ? 'Student Confirmation Submitted' : 'I have received the certificate successfully'}
            </button>
          </div>
        </section>
      </section>
    </div>
  )
}
