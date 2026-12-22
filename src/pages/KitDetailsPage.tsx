import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Icon, type IconName } from '../components/ui/Icon'
import { STUDENT } from '../config/student'
import studentPhoto from '../assets/aadhithya-raj.jpg'
import { formatCeremonyTime } from '../services/ceremony'
import { getConvocationKitStatus, type ConvocationKitStatusRecord } from '../services/student'
import type { RootState } from '../store'
import type { Student } from '../types/registration'
import type { CertificateStatus } from '../types/certificate'

interface KitDetailsPageProps {
  student?: Student
  photoUrl?: string
  guestEnabled?: boolean
  certificateStatus?: CertificateStatus
}

interface IssuedKitItem {
  title: string
  status: string | null
  description: string
  icon: IconName
  completed: boolean | null
}

function withTime(label: string, time: string) {
  return `${label} ${time || '-'}`
}

function kitStatus(label: string, flag: boolean | string | null | undefined, time: string) {
  const value = typeof flag === 'string' ? flag.trim().toLowerCase() : flag
  if (value === false || value === 'no' || value === 'false' || value === '0') {
    return { completed: false, status: 'Pending' }
  }
  if (value === true || value === 'yes' || value === 'true' || value === '1' || time) {
    return { completed: true, status: withTime(label, time) }
  }
  return { completed: null, status: null }
}

function KitItem({ item }: { item: IssuedKitItem }) {
  return (
    <article className={`student-kit-item ${item.completed == null ? 'unavailable' : item.completed ? 'completed' : 'pending'}`}>
      <span className="student-kit-item-icon"><Icon name={item.completed ? 'check' : 'clock'} size={18} /></span>
      <div>
        <div className="student-kit-item-title">
          <h4>{item.title}</h4>
          {item.status && <span><Icon name={item.icon} size={13} /> {item.status}</span>}
        </div>
        <p>{item.description}</p>
      </div>
    </article>
  )
}

const parseSeatParts = (seatCode: string): [string, string] => {
  const match = seatCode.trim().match(/^([A-Za-z]+)-?(\d+)$/)
  if (match) return [match[1], match[2]]
  if (/^\d+$/.test(seatCode.trim())) return ['-', seatCode.trim()]
  const parts = seatCode.trim().split('-')
  return [parts[0] || '-', parts[1] || '-']
}

export function KitDetailsPage({
  student = STUDENT,
  photoUrl,
  certificateStatus = { issued: false, received: false },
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

  const displayName = kitData?.student_name?.trim() || student.name || '-'
  const displayRegNo = kitData?.stud_convoc_reg_no?.trim() || student.registrationId || '-'
  const rawSeat = kitData?.stud_seat_no?.trim() || student.seatNumber || String(kitData?.seat_id ?? '')
  const [parsedRow, parsedSeat] = parseSeatParts(rawSeat)
  const row = kitData?.row?.trim() || kitData?.stud_row_name?.trim() || parsedRow
  const seat = String(kitData?.seat ?? kitData?.seat_no ?? '').trim() || parsedSeat

  const faceOk = kitData?.attendance_recorded ?? kitData?.attendanceRecorded ?? kitData?.is_face_verified
    ?? kitData?.face_verified ?? kitData?.faceVerifiedAtCheckin ?? kitData?.is_campus_enrollment
  const checkinTime = formatCeremonyTime(kitData?.checkin_time || kitData?.checkinTime || kitData?.campus_enrollment_at)
  const attendance = faceOk == null && !checkinTime
    ? kitStatus('Registered', kitData?.is_registered, formatCeremonyTime(kitData?.registered_at))
    : kitStatus('Recorded', faceOk, checkinTime)
  const gownOk = kitData?.is_gown_issued ?? kitData?.gown_issued ?? kitData?.gownIssued ?? kitData?.is_gown_received
  const gownTime = formatCeremonyTime(kitData?.gown_received_at)
  // The kit response has one refreshment timestamp for both meal tokens.
  const tokensIssued = kitData?.is_refreshment_received
  const tokenTime = formatCeremonyTime(kitData?.refreshment_received_at)
  const breakfastOk = kitData?.is_breakfast_token_issued ?? kitData?.breakfast_token_issued ?? kitData?.breakfastTokenIssued ?? tokensIssued
  const lunchOk = kitData?.is_lunch_token_issued ?? kitData?.lunch_token_issued ?? kitData?.lunchTokenIssued ?? tokensIssued
  const entryTime = formatCeremonyTime(kitData?.auditorium_entry_time || kitData?.auditoriumEntryTime)
  const admitted = kitData?.is_auditorium_entry ?? kitData?.admitted_at_gate ?? kitData?.admittedAtGate

  const beforeCertificate: IssuedKitItem[] = [
    {
      title: 'In-Person Face ID & Attendance',
      ...attendance,
      description: 'Campus entrance facial recognition check · No paper registration needed',
      icon: 'shield',
    },
    {
      title: 'Academic Gown',
      ...kitStatus('Gown Issued', gownOk, gownTime),
      description: '',
      icon: 'cap',
    },
    {
      title: 'Breakfast Token',
      ...kitStatus('Token Redeemed', breakfastOk, tokenTime),
      description: ``,
      icon: 'ticket',
    },
    {
      title: 'Auditorium Entry',
      ...kitStatus(entryTime ? 'Admitted at' : 'Admitted', admitted, entryTime),
      description: '',
      icon: 'shield',
    },
  ]

  const apiDegreeIssued = kitData?.is_certificate_issued ?? kitData?.is_degree_distributed ?? kitData?.degree_distributed ?? kitData?.degreeDistributed
  const apiStudentReceived = kitData?.is_stud_recieved === true
  const effectiveCertificateStatus: CertificateStatus = {
    ...certificateStatus,
    issued: apiDegreeIssued || apiStudentReceived || certificateStatus.issued,
    received: apiStudentReceived || certificateStatus.received,
    issuedAt: kitData?.certificate_issued_at || kitData?.degree_distributed_at || kitData?.degreeDistributedAt || certificateStatus.issuedAt,
    receivedAt: kitData?.stud_received_at || certificateStatus.receivedAt,
  }
  const certificateCompleted = apiStudentReceived || effectiveCertificateStatus.staffAcknowledged
  const certificateUnavailable = apiDegreeIssued == null && kitData?.is_stud_recieved == null
    && !effectiveCertificateStatus.issued && !effectiveCertificateStatus.received && !certificateCompleted
  const issuedTime = formatCeremonyTime(effectiveCertificateStatus.issuedAt)
  const receivedTime = formatCeremonyTime(effectiveCertificateStatus.receivedAt)
  const certificateLabel = certificateCompleted
    ? withTime('Handover Completed', receivedTime)
    : effectiveCertificateStatus.received
      ? 'Awaiting Staff Acknowledgement'
      : effectiveCertificateStatus.issued
        ? withTime('Certificate Issued', issuedTime)
        : certificateUnavailable ? null : 'Pending Staff Issuance'

  const lunchToken: IssuedKitItem = {
    title: 'Lunch Token',
    ...kitStatus('Token Redeemed', lunchOk, tokenTime),
    description: '',
    icon: 'ticket',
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
            <p>{kitData?.stud_program?.trim() || '-'}</p>
            <div className="student-kit-seat-details">
              <span className="student-kit-venue"><strong>VENUE</strong> Dr. T.P. Ganesan Auditorium</span>
              <span><strong>ROW</strong> {row}</span>
              <span><strong>SEAT</strong> {seat}</span>
            </div>
          </div>
        </div>

        <div className="student-kit-status-heading">
          <h3>Attendance & Graduation Kit Status ({completedCount}/{steps.length} Completed)</h3>
        </div>

        <div className="student-kit-items">
          {beforeCertificate.map((item) => <KitItem key={item.title} item={item} />)}

          <section className={`student-certificate-status ${certificateUnavailable ? 'unavailable' : certificateCompleted ? 'completed' : effectiveCertificateStatus.received ? 'received' : effectiveCertificateStatus.issued ? 'issued' : 'pending'}`}>
            <div className="student-certificate-status-icon">
              <Icon name={certificateCompleted ? 'check' : effectiveCertificateStatus.received ? 'clock' : effectiveCertificateStatus.issued ? 'award' : 'clock'} size={20} />
            </div>
            <div className="student-certificate-status-copy">
              <div>
                <h3>Degree Certificate Status</h3>
                {certificateLabel && <span>{certificateLabel}</span>}
              </div>
              {!certificateUnavailable && <p>
                {effectiveCertificateStatus.staffAcknowledged
                  ? `Receipt confirmation acknowledged by ${effectiveCertificateStatus.staffAcknowledgedBy || 'assigned staff'}${effectiveCertificateStatus.staffAcknowledgedAt ? ` on ${effectiveCertificateStatus.staffAcknowledgedAt}` : ''}.`
                  : apiStudentReceived
                    ? `You have successfully confirmed receipt of your degree certificate.${issuedTime ? ` Issued at ${issuedTime}.` : ''}`
                  : effectiveCertificateStatus.received
                    ? `You confirmed receipt${effectiveCertificateStatus.receivedAt ? ` on ${effectiveCertificateStatus.receivedAt}` : ''}. Your assigned staff member must now acknowledge your confirmation.`
                  : effectiveCertificateStatus.issued
                    ? `Issued by ${effectiveCertificateStatus.issuedBy || 'assigned staff'}.`
                    : 'Your assigned staff member has not yet marked the certificate as issued.'}
              </p>}
            </div>
          </section>

          <KitItem item={lunchToken} />
        </div>
      </section>
    </div>
  )
}
