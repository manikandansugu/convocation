import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Icon, type IconName } from '../components/ui/Icon'
import { REGISTRATION_ID, STUDENT } from '../config/student'
import studentPhoto from '../assets/aadhithya-raj.jpg'
import { getConvocationKitStatus, type ConvocationKitStatusRecord } from '../services/student'
import type { RootState } from '../store'
import type { Student } from '../types/registration'
import type { CertificateStatus } from '../types/certificate'

interface KitDetailsPageProps {
  student?: Student
  photoUrl?: string
  guestEnabled?: boolean
  certificateStatus?: CertificateStatus
  onConfirmCertificateReceipt?: (status: CertificateStatus) => void
}

interface IssuedKitItem {
  title: string
  status: string
  description: string
  icon: IconName
  completed: boolean
}

function KitItem({ item }: { item: IssuedKitItem }) {
  return (
    <article className={`student-kit-item ${item.completed ? 'completed' : 'pending'}`}>
      <span className="student-kit-item-icon"><Icon name={item.completed ? 'check' : 'clock'} size={18} /></span>
      <div>
        <div className="student-kit-item-title">
          <h4>{item.title}</h4>
          <span><Icon name={item.icon} size={13} /> {item.status}</span>
        </div>
        <p>{item.description}</p>
      </div>
    </article>
  )
}

const parseSeatParts = (seatCode: string): [string, string] => {
  const match = seatCode.trim().match(/^([A-Za-z]+)-?(\d+)$/)
  if (match) return [match[1], match[2]]
  const parts = seatCode.split('-')
  return [parts[0] || 'A', parts[1] || '1']
}

export function KitDetailsPage({
  student = STUDENT,
  photoUrl,
  guestEnabled = true,
  certificateStatus = { issued: false, received: false },
  onConfirmCertificateReceipt,
}: KitDetailsPageProps) {
  const [kitData, setKitData] = useState<ConvocationKitStatusRecord | null>(null)
  const token = useSelector((state: RootState) => state.auth.loginResponse?.token)
  const studentId = useSelector((state: RootState) => state.auth.loginResponse?.studentInfo.profileDetails.studentId)

  useEffect(() => {
    if (!token || !studentId) return
    let cancelled = false
    getConvocationKitStatus(token, studentId)
      .then((record) => {
        if (!cancelled && record) setKitData(record)
      })
      .catch(() => {
        // Keep fallback kit status details if the API fails.
      })
    return () => { cancelled = true }
  }, [token, studentId])

  const displayName = kitData?.student_name || student.name
  const displayRegNo = kitData?.stud_convoc_reg_no || student.registrationId || REGISTRATION_ID
  const rawSeat = kitData?.stud_seat_no || (kitData?.seat_id != null ? String(kitData.seat_id) : '') || student.seatNumber || 'A-1'
  const [parsedRow, parsedSeat] = parseSeatParts(rawSeat)
  const row = kitData?.row || parsedRow
  const seat = kitData?.seat != null ? String(kitData.seat) : parsedSeat
  const block = kitData?.block || 'Front'
  const gate = kitData?.gate || 'Gate 01'

  const faceOk = Boolean(
    kitData
      ? (kitData.attendance_recorded ?? kitData.attendanceRecorded ?? kitData.is_face_verified ?? kitData.face_verified ?? kitData.faceVerifiedAtCheckin ?? true)
      : true,
  )
  const gownOk = Boolean(kitData ? (kitData.is_gown_issued ?? kitData.gown_issued ?? kitData.gownIssued ?? true) : true)
  const breakfastOk = Boolean(kitData ? (kitData.is_breakfast_token_issued ?? kitData.breakfast_token_issued ?? kitData.breakfastTokenIssued ?? true) : true)
  const entryTime = (kitData?.auditorium_entry_time ?? kitData?.auditoriumEntryTime)?.trim()
  const admitted = kitData?.is_auditorium_entry ?? kitData?.admitted_at_gate ?? kitData?.admittedAtGate ?? Boolean(entryTime)
  const lunchOk = Boolean(kitData ? (kitData.is_lunch_token_issued ?? kitData.lunch_token_issued ?? kitData.lunchTokenIssued ?? true) : true)

  const beforeCertificate: IssuedKitItem[] = [
    {
      title: 'In-Person Face ID & Attendance',
      status: faceOk ? `Recorded ${kitData?.checkin_time || kitData?.checkinTime || '08:15 AM'}` : 'Pending',
      description: 'Campus entrance facial recognition check · No paper registration needed',
      icon: 'shield',
      completed: faceOk,
    },
    {
      title: 'Academic Gown',
      status: gownOk ? 'Gown Issued' : 'Pending',
      description: 'Academic regalia gown (Size 40 / L) for ceremony procession',
      icon: 'cap',
      completed: gownOk,
    },
    {
      title: 'Breakfast Token',
      status: breakfastOk ? 'Token Issued' : 'Pending',
      description: `Token #BF-12001 · Valid for student${guestEnabled ? ' and registered guest' : ''} at Food Court 02`,
      icon: 'ticket',
      completed: breakfastOk,
    },
    {
      title: 'Auditorium Entry',
      status: admitted ? (entryTime ? `Admitted at ${entryTime}` : 'Admitted') : 'Pending',
      description: 'Face verification at the auditorium entrance',
      icon: 'shield',
      completed: admitted,
    },
  ]

  const apiDegreeIssued = Boolean(kitData?.is_certificate_issued ?? kitData?.is_degree_distributed ?? kitData?.degree_distributed ?? kitData?.degreeDistributed)
  const apiStudentReceived = kitData?.is_stud_recieved === true
  const effectiveCertificateStatus: CertificateStatus = {
    ...certificateStatus,
    issued: apiDegreeIssued || apiStudentReceived || certificateStatus.issued,
    received: apiStudentReceived || certificateStatus.received,
    issuedAt: kitData?.degree_distributed_at || kitData?.degreeDistributedAt || certificateStatus.issuedAt,
  }
  const certificateCompleted = apiStudentReceived || effectiveCertificateStatus.staffAcknowledged

  const lunchToken: IssuedKitItem = {
    title: 'Lunch Token',
    status: lunchOk ? 'Token Issued' : 'Pending',
    description: 'Token #LN-12001 · Valid after the ceremony and photo session at Food Court 02',
    icon: 'ticket',
    completed: lunchOk,
  }
  const steps = [...beforeCertificate, { completed: certificateCompleted }, lunchToken]
  const completedCount = steps.filter((step) => step.completed).length

  return (
    <div className="page prototype-page kit-details-page">
      <section className="panel student-kit-panel">
        <div className="student-kit-profile">
          <div className="student-kit-photo">
            <img src={photoUrl || student.photoUrl || studentPhoto} alt={displayName} />
            <span><Icon name="check" size={13} /> Verified</span>
          </div>

          <div className="student-kit-identity">
            <div className="student-kit-title-row">
              <h2>{displayName}</h2>
              <span>{displayRegNo}</span>
            </div>
            <p>{student.degree} · {student.program || student.department}</p>
            <div className="student-kit-seat-details">
              <span><strong>BLOCK</strong> {block}</span>
              <span><strong>ROW</strong> {row}</span>
              <span><strong>SEAT</strong> {seat}</span>
              <span><strong>GATE</strong> {gate}</span>
            </div>
          </div>
        </div>

        <div className="student-kit-status-heading">
          <h3>Attendance & Graduation Kit Status ({completedCount}/{steps.length} Completed)</h3>
        </div>

        <div className="student-kit-items">
          {beforeCertificate.map((item) => <KitItem key={item.title} item={item} />)}

          <section className={`student-certificate-status ${certificateCompleted ? 'completed' : effectiveCertificateStatus.received ? 'received' : effectiveCertificateStatus.issued ? 'issued' : 'pending'}`}>
            <div className="student-certificate-status-icon">
              <Icon name={certificateCompleted ? 'check' : effectiveCertificateStatus.received ? 'clock' : effectiveCertificateStatus.issued ? 'award' : 'clock'} size={20} />
            </div>
            <div className="student-certificate-status-copy">
              <div>
                <h3>Degree Certificate Status</h3>
                <span>{certificateCompleted ? 'Handover Completed' : effectiveCertificateStatus.received ? 'Awaiting Staff Acknowledgement' : effectiveCertificateStatus.issued ? 'Certificate Issued' : 'Pending Staff Issuance'}</span>
              </div>
              <p>
                {effectiveCertificateStatus.staffAcknowledged
                  ? `Receipt confirmation acknowledged by ${effectiveCertificateStatus.staffAcknowledgedBy || 'assigned staff'}${effectiveCertificateStatus.staffAcknowledgedAt ? ` on ${effectiveCertificateStatus.staffAcknowledgedAt}` : ''}.`
                  : apiStudentReceived
                    ? 'You have successfully confirmed receipt of your degree certificate.'
                  : effectiveCertificateStatus.received
                    ? `You confirmed receipt${effectiveCertificateStatus.receivedAt ? ` on ${effectiveCertificateStatus.receivedAt}` : ''}. Your assigned staff member must now acknowledge your confirmation.`
                  : effectiveCertificateStatus.issued
                    ? `Issued by ${effectiveCertificateStatus.issuedBy || 'assigned staff'}${effectiveCertificateStatus.issuedAt ? ` on ${effectiveCertificateStatus.issuedAt}` : ''}. Please confirm that you received it.`
                    : 'Your assigned staff member must mark the certificate as issued before you can confirm receipt.'}
              </p>
            </div>
            <div className="student-certificate-confirmation">
              <button
                type="button"
                onClick={() => onConfirmCertificateReceipt?.(effectiveCertificateStatus)}
                disabled={!effectiveCertificateStatus.issued || effectiveCertificateStatus.received}
              >
                <Icon name={effectiveCertificateStatus.received ? 'check' : 'award'} size={15} />
                {effectiveCertificateStatus.received ? 'Student Confirmation Submitted' : 'I have received the certificate successfully'}
              </button>
            </div>
          </section>

          <KitItem item={lunchToken} />
        </div>
      </section>
    </div>
  )
}
