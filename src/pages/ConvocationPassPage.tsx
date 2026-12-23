import { Fragment, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { toPng } from 'html-to-image'
import JSZip from 'jszip'
import { QRCodeSVG } from 'qrcode.react'
import { Icon } from '../components/ui/Icon'
import { CONVOCATION_DATE, CONVOCATION_NAME } from '../config/ceremony'
import { REGISTRATION_ID, STUDENT } from '../config/student'
import { getGuestPhotoPreview, guestPassPhotoFallback, guestPassPhotoUrl, passPhotoUrl, type ConvocationGuestDetail, type ConvocationStudentPassRecord } from '../services/student'
import type { AppDispatch, RootState } from '../store'
import { loadStudentPass, selectRegistrationStatus } from '../store/auth'
import type { Guest, Student } from '../types/registration'
import studentPhoto from '../assets/aadhithya-raj.jpg'
import convocationLogo from '../assets/srm-convocation-logo.png'

const PASS_EXPORT_WIDTH = 720
const PASS_EXPORT_HEIGHT = 524

interface ConvocationPassPageProps {
  guests: Guest[]
  photoUrl?: string
  student?: Student
  onNavigateToSeating?: () => void
  onNavigateToMap?: () => void
  guestEnabled?: boolean
}

interface PersonPassProps {
  name: string
  label: string
  relationship?: string
  index: number
  photoUrl?: string
  student: Student
  guests: Guest[]
  guestCount?: number
  registrationNo?: string
  passData?: ConvocationStudentPassRecord | null
  guestData?: ConvocationGuestDetail
  guestPreview?: string
  photoLoading?: boolean
  guestAadhaarNumber?: string
  linkedStudent?: Student
  onDownload: (elementId: string, personName: string) => Promise<void>
  guestEnabled: boolean
}

function PersonPass({ name, label, relationship, index, photoUrl, student, guests, guestCount, registrationNo, passData, guestData, guestPreview, photoLoading, guestAadhaarNumber, linkedStudent, onDownload, guestEnabled }: PersonPassProps) {
  const basePassId = registrationNo || REGISTRATION_ID
  const elementId = 'convocation-pass-' + index
  const isPrimaryStudent = index === 0
  const guestRegistration = guestData?.guest_convoc_reg_no?.trim()
  const passId = isPrimaryStudent ? basePassId : guestRegistration || `${basePassId}-G${index}`
  const guestQr = guestRegistration || guestData?.qr_link?.trim()
  const isDemoQr = !isPrimaryStudent && !guestQr
  const qrValue = isPrimaryStudent
    ? passData?.stud_convoc_reg_no?.trim()
    : guestQr || `DEMO-GUEST-${index}`
  const entryQr = qrValue
    ? <QRCodeSVG value={qrValue} size={150} level="H" includeMargin title={isDemoQr ? 'Demo guest QR' : 'Entry QR for ' + name} />
    : <span>QR not available</span>

  const [failedGuestPhotos, setFailedGuestPhotos] = useState<string[]>([])
  const activePhoto = isPrimaryStudent
    ? passPhotoUrl(passData?.photo_base64) || photoUrl || student.photoUrl || studentPhoto
    : photoLoading ? undefined
      : [guestPreview, guestPassPhotoUrl(guestData?.guest_photo_path), photoUrl].find((src) => src && !failedGuestPhotos.includes(src))
  const guestAadhaar = guestAadhaarNumber?.replace(/\D/g, '').match(/.{1,4}/g)?.join(' ') || '-'
  const apiSeat = passData ? (passData.stud_seat_no || (passData.seat_id != null ? String(passData.seat_id) : '')) : undefined
  const seatValue = !isPrimaryStudent && guestData ? guestData.guest_seat_no : passData ? apiSeat : (student.seatNumber || 'A-25')
  const kitCounterValue = passData ? (passData.kit_counter || '') : (student.kitCounter || 'Counter 04 (Ground Floor)')
  const parkingVenueValue = passData ? (passData.parking_venue || '') : (isPrimaryStudent ? student.parkingVenue || 'Parking Zone P1' : 'Parking Zone P2')
  const lunchVenueValue = passData ? (passData.lunch_venue || '') : (student.lunchVenue || 'Food Court 02')

  const footerItems = [
    ...(seatValue ? [{ label: 'SEAT NUMBER', value: seatValue }]
      : (!isPrimaryStudent && !passData ? [{ label: 'HALL NUMBER', value: 'Hall 01' }] : [])),
    ...(kitCounterValue ? [{ label: 'KIT COUNTER', value: kitCounterValue }] : []),
    ...(parkingVenueValue ? [{ label: 'PARKING VENUE', value: parkingVenueValue }] : []),
    ...(lunchVenueValue ? [{ label: 'LUNCH VENUE', value: lunchVenueValue }] : []),
  ]
  const attendeeRegistration = isPrimaryStudent ? (registrationNo || student.registerNumber) : passId
  const programLabel = student.program && student.degree && student.program.toUpperCase().startsWith(student.degree.toUpperCase())
    ? student.program
    : `${student.degree} — ${student.program || 'Business Administration'}`
  const attendeeProgramOrRelation = isPrimaryStudent
    ? programLabel
    : relationship || 'Registered Guest'

  return (
    <div className="pass-card-wrapper">
      <article className="person-pass ceremonial-pass" id={elementId}>
        <div className="ceremonial-pass-inner">
          <header className="ceremonial-pass-heading">
            <div className="ceremonial-emblem" aria-label={`SRM Institute of Science and Technology ${CONVOCATION_NAME}`}>
              <span><img src={convocationLogo} alt="SRM Institute of Science and Technology" /></span>
              <small>{CONVOCATION_NAME.toUpperCase()}</small>
            </div>
            <h2>Graduation Day Pass</h2>
            <div className="entry-pass-title"><i /><strong>ENTRY PASS</strong><i /></div>
          </header>

          <div className={`ceremonial-pass-content ${isPrimaryStudent ? '' : 'guest-pass-content'}`}>
            {isPrimaryStudent && <div className="ceremonial-photo-frame">
              {activePhoto && <img src={activePhoto} alt={name} />}
            </div>}

            <div className="ceremonial-pass-details">
              <div className="ceremonial-detail ceremonial-detail-wide">
                <span>FULL NAME</span>
                <strong>{name}</strong>
              </div>
              <div className="ceremonial-detail">
                <span>{isPrimaryStudent ? 'REGISTRATION ID' : 'CONVOCATION ID'}</span>
                <strong>{attendeeRegistration}</strong>
              </div>
              <div className="ceremonial-detail">
                <span>{isPrimaryStudent ? 'PROGRAM' : 'RELATION'}</span>
                <strong>{attendeeProgramOrRelation}</strong>
              </div>
              {guestEnabled && isPrimaryStudent && <div className="ceremonial-detail">
                <span>ACCOMPANYING GUEST(S)</span>
                <strong>{isPrimaryStudent ? (guestCount ?? guests.length) : '—'}</strong>
              </div>}
              {!isPrimaryStudent && <>
                <div className="ceremonial-detail"><span>AADHAAR NUMBER</span><strong>{guestAadhaar}</strong></div>
                <div className="ceremonial-detail"><span>STUDENT NAME</span><strong>{linkedStudent?.name || '-'}</strong></div>
                <div className="ceremonial-detail"><span>STUDENT REGISTRATION NUMBER</span><strong>{linkedStudent?.registrationId || '-'}</strong></div>
                <div className="ceremonial-detail"><span>DEGREE</span><strong>{linkedStudent?.degree || '-'}</strong></div>
                <div className="ceremonial-detail"><span>PROGRAM</span><strong>{linkedStudent?.program || '-'}</strong></div>
              </>}
              <div className="ceremonial-detail">
                <span>DATE</span>
                <strong>{student.graduationDate || CONVOCATION_DATE}</strong>
              </div>
              <div className="ceremonial-detail ceremonial-detail-wide">
                <span>VENUE</span>
                <strong>{student.venue || 'Dr. T. P. Ganesan Auditorium'}</strong>
              </div>
            </div>

            <aside className="ceremonial-pass-qr person-pass-qr">
              {!isPrimaryStudent && activePhoto && (
                <div className="ceremonial-photo-frame">
                  <img src={activePhoto} alt={name} onError={() => setFailedGuestPhotos((failed) => [...failed, activePhoto])} />
                </div>
              )}
              {entryQr}
              {isDemoQr && <span>DEMO QR</span>}
            </aside>
          </div>

          {isPrimaryStudent && footerItems.length > 0 && (
            <footer
              className="ceremonial-pass-footer"
              style={{ gridTemplateColumns: `repeat(${footerItems.length}, minmax(0, 1fr))` }}
            >
              {footerItems.map((item) => (
                <div key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </footer>
          )}
        </div>
      </article>

      <button className="single-pass-download" disabled={photoLoading} onClick={() => onDownload(elementId, name)}>
        <Icon name="download" size={16}/> Download {label.toLowerCase()}
      </button>
    </div>
  )
}

interface KitItemConfig {
  id: string
  title: string
  subtitle: string
  stepNumber: string
}

const GRADUATION_KIT_ITEMS: KitItemConfig[] = [
  {
    id: 'gown',
    title: 'Academic Gown',
    subtitle: 'Ceremonial convocation gown (Size 40 / L) · Counter 04',
    stepNumber: 'Kit Item 1',
  },
  {
    id: 'robe',
    title: 'Ceremony Robe & Stole',
    subtitle: 'Ceremonial discipline academic stole & hood',
    stepNumber: 'Kit Item 2',
  },
  {
    id: 'breakfast_token',
    title: 'Breakfast Token',
    subtitle: 'Token #BF-10245 · Valid for student & registered guests at Food Court 02',
    stepNumber: 'Token 1',
  },
  {
    id: 'lunch_token',
    title: 'Lunch Token',
    subtitle: 'Token #LN-10245 · Valid post ceremony & photo session at Food Court 02',
    stepNumber: 'Token 2',
  },
]

interface GraduationDayFlowProps {
  onNavigateToSeating?: () => void
  onNavigateToMap?: () => void
}

export function GraduationDayLifecyclePanel({ onNavigateToSeating, onNavigateToMap }: GraduationDayFlowProps) {
  // Graduation Day lifecycle stages state
  const [faceCheckinDone] = useState(true)
  const [kitReceived] = useState(true)
  const [breakfastRedeemed, setBreakfastRedeemed] = useState(false)
  const [auditoriumGateAdmitted] = useState(true)
  const [degreeDistributed, setDegreeDistributed] = useState(false)
  const [photoSessionDone, setPhotoSessionDone] = useState(false)
  const [lunchRedeemed, setLunchRedeemed] = useState(false)

  return (
    <div className="graduation-lifecycle-wrapper">
      <aside className="panel graduation-lifecycle-card">
        <header className="kit-card-header">
          <div className="kit-header-info">
            <span className="eyebrow">GRADUATION DAY PROCESS FLOW</span>
            <h3>Event Day Milestones & Clearance</h3>
          </div>
          <div className="kit-header-badges">
            <span className="kit-verified-badge success">
              <Icon name="check" size={13} />
              Registration Completed Online
            </span>
            {onNavigateToMap && (
              <button type="button" className="kit-verified-badge info-clickable" onClick={onNavigateToMap}>
                <Icon name="map" size={13} />
                Campus, Dining & Parking Map
              </button>
            )}
          </div>
        </header>

        <p className="lifecycle-lead-note">
          No separate registration is needed on campus. Present your pass for face recognition attendance, kit collection, and token redemption.
        </p>

        <div className="lifecycle-timeline">
          {/* 3. In-Person Check & Kit Distribution */}
          <div className={`lifecycle-milestone ${faceCheckinDone ? 'completed' : 'pending'}`}>
            <div className="milestone-indicator">
              <Icon name={faceCheckinDone ? 'check' : 'clock'} size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Step 3: Campus Arrival & In-Person Face Check</strong>
                <span className={`status-pill ${faceCheckinDone ? 'success' : 'pending'}`}>
                  {faceCheckinDone ? 'Face Verified & Attendance Recorded' : 'Pending Campus Arrival'}
                </span>
              </div>
              <p>Face recognition performed at campus entrance. No manual desk registration required.</p>
            </div>
          </div>

          {/* Kit Distribution items */}
          <div className={`lifecycle-milestone ${kitReceived ? 'completed' : 'pending'}`}>
            <div className="milestone-indicator">
              <Icon name={kitReceived ? 'check' : 'tag'} size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Graduation Kit Distribution</strong>
                <span className={`status-pill ${kitReceived ? 'success' : 'pending'}`}>
                  {kitReceived ? 'Kit Issued (Counter 04)' : 'Pending Collection'}
                </span>
              </div>
              <div className="kit-items-subgrid">
                {GRADUATION_KIT_ITEMS.map((item) => (
                  <div key={item.id} className="kit-subitem">
                    <Icon name="check" size={12} />
                    <div>
                      <strong>{item.title}</strong>
                      <small>{item.subtitle}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Breakfast */}
          <div className={`lifecycle-milestone ${breakfastRedeemed ? 'completed' : 'active'}`}>
            <div className="milestone-indicator">
              <Icon name={breakfastRedeemed ? 'check' : 'clock'} size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Step 4: Breakfast (Token Validation)</strong>
                <span className={`status-pill ${breakfastRedeemed ? 'success' : 'info'}`}>
                  {breakfastRedeemed ? 'Breakfast Token Validated · Food Court 02' : 'Token Ready to Redeem'}
                </span>
              </div>
              <p>Present breakfast token from Graduation Kit at Food Court 02 counter between 08:15 AM and 09:15 AM.</p>
              <div className="lifecycle-action-row">
                {!breakfastRedeemed && (
                  <button
                    type="button"
                    className="token-validate-btn"
                    onClick={() => setBreakfastRedeemed(true)}
                  >
                    <Icon name="check" size={14} /> Validate Breakfast Token (Demonstration)
                  </button>
                )}
                {onNavigateToMap && (
                  <button
                    type="button"
                    className="token-validate-btn secondary"
                    onClick={onNavigateToMap}
                  >
                    <Icon name="coffee" size={14} /> View Food Court 01 on Map
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 5. Auditorium Entry */}
          <div className={`lifecycle-milestone ${auditoriumGateAdmitted ? 'completed' : 'pending'}`}>
            <div className="milestone-indicator">
              <Icon name={auditoriumGateAdmitted ? 'check' : 'shield'} size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Step 5: Auditorium Entry Face Recognition</strong>
                <span className={`status-pill ${auditoriumGateAdmitted ? 'success' : 'pending'}`}>
                  {auditoriumGateAdmitted ? 'Gate 02 Face ID Verified · Entry Allowed' : 'Pending Gate Scan'}
                </span>
              </div>
              <p>Scanned and verified via facial recognition at Gate 02. Admitted to Dr. T. P. Ganesan Auditorium.</p>
            </div>
          </div>

          {/* 6. Seat Identification */}
          <div className="lifecycle-milestone completed">
            <div className="milestone-indicator">
              <Icon name="grid" size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Step 6: Seat Identification</strong>
                <span className="status-pill success">Allotted Seat: A-25</span>
              </div>
              <p>Front Left Block, Row A, Seat 6 (A-6). Clearly displayed with aisle navigation.</p>
              {onNavigateToSeating && (
                <button
                  type="button"
                  className="seat-lookup-btn"
                  onClick={onNavigateToSeating}
                >
                  <Icon name="grid" size={14} /> View Auditorium Seating Map
                </button>
              )}
            </div>
          </div>

          {/* 7 & 8. Degree Certificate Distribution by Registered Faculty */}
          <div className={`lifecycle-milestone ${degreeDistributed ? 'completed' : 'active'}`}>
            <div className="milestone-indicator">
              <Icon name={degreeDistributed ? 'check' : 'award'} size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Steps 7 & 8: Degree Certificate Distribution</strong>
                <span className={`status-pill ${degreeDistributed ? 'success' : 'info'}`}>
                  {degreeDistributed ? 'Certificate Distributed by Faculty' : 'Faculty Distribution in Progress'}
                </span>
              </div>
              <p>
                Supporting Faculty: <strong>Dr. Meena Krishnan</strong> (School of Management · Assigned to Row A).
                Faculty verifies graduate seat A-25 and distributes certificate inside auditorium.
              </p>
              {!degreeDistributed && (
                <button
                  type="button"
                  className="token-validate-btn"
                  onClick={() => {
                    setDegreeDistributed(true)
                  }}
                >
                  <Icon name="award" size={14} /> Acknowledge Degree Certificate Received
                </button>
              )}
            </div>
          </div>

          {/* 9. Photo Session */}
          <div className={`lifecycle-milestone ${photoSessionDone ? 'completed' : degreeDistributed ? 'active' : 'pending'}`}>
            <div className="milestone-indicator">
              <Icon name={photoSessionDone ? 'check' : 'camera'} size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Step 9: Official Photo Session</strong>
                <span className={`status-pill ${photoSessionDone ? 'success' : degreeDistributed ? 'info' : 'pending'}`}>
                  {photoSessionDone ? 'Photo Session Completed' : degreeDistributed ? 'Proceed to Photo Studio' : 'Awaiting Certificate Handover'}
                </span>
              </div>
              <p>Graduates proceed to the stage right studio for the official degree portrait session.</p>
              {degreeDistributed && !photoSessionDone && (
                <button
                  type="button"
                  className="token-validate-btn"
                  onClick={() => setPhotoSessionDone(true)}
                >
                  <Icon name="camera" size={14} /> Complete Photo Session
                </button>
              )}
            </div>
          </div>

          {/* 10. Lunch */}
          <div className={`lifecycle-milestone ${lunchRedeemed ? 'completed' : photoSessionDone ? 'active' : 'pending'}`}>
            <div className="milestone-indicator">
              <Icon name={lunchRedeemed ? 'check' : 'clock'} size={14} />
            </div>
            <div className="milestone-content">
              <div className="milestone-title-row">
                <strong>Step 10: Lunch (Token Validation)</strong>
                <span className={`status-pill ${lunchRedeemed ? 'success' : photoSessionDone ? 'info' : 'pending'}`}>
                  {lunchRedeemed ? 'Lunch Token Validated · Food Court 02' : 'Present Lunch Token Post-Ceremony'}
                </span>
              </div>
              <p>After photo session, present the lunch token from your Graduation Kit at Food Court 02.</p>
              <div className="lifecycle-action-row">
                {photoSessionDone && !lunchRedeemed && (
                  <button
                    type="button"
                    className="token-validate-btn"
                    onClick={() => setLunchRedeemed(true)}
                  >
                    <Icon name="check" size={14} /> Validate Lunch Token (Demonstration)
                  </button>
                )}
                {onNavigateToMap && (
                  <button
                    type="button"
                    className="token-validate-btn secondary"
                    onClick={onNavigateToMap}
                  >
                    <Icon name="coffee" size={14} /> View Food Court 02 on Map
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}

export function ConvocationPassPage({ guests, photoUrl, student = STUDENT, guestEnabled: guestFeatureEnabled = true }: ConvocationPassPageProps) {
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'working' | 'error'>('idle')
  const dispatch = useDispatch<AppDispatch>()
  const pass = useSelector((state: RootState) => state.auth.pass)
  const { guestAdded, guestPassGenerated } = useSelector(selectRegistrationStatus)
  const passData = pass?.record
  const [guestPreviews, setGuestPreviews] = useState(() => new Map<string, string | undefined>())
  const token = useSelector((state: RootState) => state.auth.loginResponse?.token)
  useEffect(() => {
    if (!pass) void dispatch(loadStudentPass())
  }, [dispatch, pass])

  useEffect(() => {
    if (!token || !passData) return
    const controller = new AbortController()
    const { signal } = controller
    const names = new Set(passData.student_guest_details?.map((guest) => guest.photo_file_name_gui?.trim()))
    for (const fileName of names) {
      if (!fileName) continue
      getGuestPhotoPreview(token, fileName, signal)
        .catch(() => undefined)
        .then((photo) => {
          if (!signal.aborted) setGuestPreviews((previous) => new Map(previous).set(fileName, photo))
        })
    }
    return () => controller.abort()
  }, [token, passData])

  if (pass?.failed) return (
    <div className="page passes-page">
      <div className="panel empty-guest-state" role="alert">
        <strong>Unable to load your pass.</strong>
        <button type="button" className="secondary-button" onClick={() => void dispatch(loadStudentPass())}>Retry</button>
      </div>
    </div>
  )
  if (!passData) return <div className="page passes-page" role="status">Loading your pass…</div>

  const activeStudent: Student = {
    ...student,
    name: passData.student_name || student.name,
    registrationId: passData.stud_convoc_reg_no || student.registrationId,
    degree: passData.stud_degree || student.degree,
    program: passData.stud_program || student.program,
    academicYear: passData.academic_year || student.academicYear,
    email: passData.officialmail_id || student.email,
    personalEmail: passData.personal_email || student.personalEmail,
    mobile: passData.mobile_no || student.mobile,
    seatNumber: passData.stud_seat_no || (passData.seat_id != null ? String(passData.seat_id) : student.seatNumber),
  }

  const guestDetails = passData.student_guest_details ?? []
  const guestPhotos = guestDetails.map((guest) => {
    const fileName = guest.photo_file_name_gui?.trim()
    return {
      guestPreview: fileName ? guestPreviews.get(fileName) : undefined,
      photoLoading: Boolean(fileName && !guestPreviews.has(fileName)),
    }
  })
  const photosLoading = guestPhotos.some((photo) => photo.photoLoading)
  const guestEnabled = guestFeatureEnabled || guestAdded || guestDetails.length > 0
  const activeGuests: Guest[] = guestDetails.map((guest) => ({
    name: guest.guest_name || guest.name || 'Guest',
    relationship: guest.relationship || guest.relation || 'Registered Guest',
    aadhaarNumber: guest.aadhar_no || guest.aadhaar_no || guest.aadhaarNumber || '',
    mobile: guest.mobile_no || '',
    convocGuestId: guest.convoc_guest_id,
    photoPreview: guestPassPhotoFallback(guest.photo_base64, [passData.photo_base64, photoUrl, student.photoUrl])
      ?? (guest.convoc_guest_id ? guests.find((saved) => saved.convocGuestId === guest.convoc_guest_id)?.photoPreview : undefined),
  }))

  const activeGuestCount = passData.guest_count ?? activeGuests.length
  const guestPassPending = guestAdded && !guestPassGenerated && !activeGuests.length
  const activeRegistrationNo = passData.stud_convoc_reg_no || undefined

  const filenameFor = (personName: string) =>
    personName.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '-graduation-pass.png'

  const waitForImages = async (element: HTMLElement) => {
    const images = Array.from(element.querySelectorAll('img'))
    await Promise.all(images.map((image) => {
      if (image.complete) return Promise.resolve()
      return new Promise<void>((resolve) => {
        image.addEventListener('load', () => resolve(), { once: true })
        image.addEventListener('error', () => resolve(), { once: true })
      })
    }))
  }

  const renderPass = async (elementId: string) => {
    const passElement = document.getElementById(elementId)
    if (!passElement) throw new Error('Pass element was not found')

    const exportHost = document.createElement('div')
    exportHost.className = 'pass-export-host'
    exportHost.setAttribute('aria-hidden', 'true')

    const exportPass = passElement.cloneNode(true) as HTMLElement
    exportPass.removeAttribute('id')
    exportPass.classList.add('pass-exporting')
    exportHost.appendChild(exportPass)
    document.body.appendChild(exportHost)

    try {
      await document.fonts.ready
      await waitForImages(exportPass)
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

      return await toPng(exportPass, {
        // Preserve signed photo URLs and distinguish guests whose URLs differ only by query.
        includeQueryParams: true,
        pixelRatio: 2,
        width: PASS_EXPORT_WIDTH,
        height: PASS_EXPORT_HEIGHT,
        backgroundColor: '#ffffff',
        style: {
          width: `${PASS_EXPORT_WIDTH}px`,
          height: `${PASS_EXPORT_HEIGHT}px`,
          maxWidth: 'none',
          minWidth: `${PASS_EXPORT_WIDTH}px`,
        },
      })
    } finally {
      exportHost.remove()
    }
  }

  const triggerDownload = (blob: Blob, filename: string) => {
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = filename
    link.href = objectUrl
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }

  const downloadPass = async (elementId: string, personName: string) => {
    try {
      setDownloadStatus('working')
      const image = await renderPass(elementId)
      const response = await fetch(image)
      triggerDownload(await response.blob(), filenameFor(personName))
      setDownloadStatus('idle')
    } catch {
      setDownloadStatus('error')
    }
  }

  const downloadAllPasses = async () => {
    try {
      setDownloadStatus('working')
      const archive = new JSZip()
      const people = [{ name: activeStudent.name, elementId: 'convocation-pass-0' }].concat(
        activeGuests.map((guest, index) => ({ name: guest.name, elementId: 'convocation-pass-' + (index + 1) })),
      )
      for (const person of people) {
        const image = await renderPass(person.elementId)
        archive.file(filenameFor(person.name), image.split(',')[1], { base64: true })
      }
      const zipBlob = await archive.generateAsync({ type: 'blob' })
      triggerDownload(zipBlob, 'campus-trust-graduation-passes.zip')
      setDownloadStatus('idle')
    } catch {
      setDownloadStatus('error')
    }
  }

  const guestSection = (
    <section className="pass-group guest-pass-group">
      <div className="pass-group-heading">
        <div><h2>Guest Pass</h2></div>
      </div>
      {activeGuests.length ? (
        <div className="passes-row guest-pass-row">
          {activeGuests.map((guest, index) => (
            <PersonPass
              key={guest.convocGuestId ?? index}
              name={guest.name}
              relationship={guest.relationship}
              label={'GUEST ' + (index + 1)}
              index={index + 1}
              photoUrl={guest.photoPreview}
              student={activeStudent}
              guests={activeGuests}
              registrationNo={activeRegistrationNo}
              passData={passData}
              guestData={guestDetails[index]}
              guestPreview={guestPhotos[index]?.guestPreview}
              photoLoading={guestPhotos[index]?.photoLoading}
              guestAadhaarNumber={guest.aadhaarNumber}
              linkedStudent={student}
              guestEnabled={guestEnabled}
              onDownload={downloadPass}
            />
          ))}
        </div>
      ) : (
        <div className="no-guest-passes">
          {guestPassPending ? 'Your guest is registered. The guest pass has not been generated yet.'
            : guestPassGenerated ? 'Your guest pass details are currently unavailable.'
              : 'No accompanying guest passes were requested.'}
        </div>
      )}
    </section>
  )
  const downloadError = downloadStatus === 'error' && (
    <p className="download-error">The download could not be prepared. Please try Print / Save as PDF.</p>
  )

  return (
    <div className="page passes-page prototype-page">
      <div className="five-step-progress">
        {Array.from({ length: guestEnabled ? 5 : 4 }, (_, index) => (
          <Fragment key={index}>
            <span className="done"><Icon name="check" size={16}/></span>
            {index < (guestEnabled ? 5 : 4) - 1 && <i className="done"/>}
          </Fragment>
        ))}
      </div>

      <div className="pass-success">
        <span><Icon name="check" size={24}/></span>
        <div>
          <strong>{guestPassPending ? 'Your student pass is ready' : 'Online Registration & Pass Generation Complete'}</strong>
          <p>
            Attendance confirmed, live photo registered, and regalia fee paid.
            Present this pass on Graduation Day for face recognition check-in, Graduation Kit collection (Gown, Robe, Breakfast and Lunch tokens), and auditorium entry.
          </p>
        </div>
      </div>

      <section className="pass-group student-pass-group">
        <div className="pass-group-heading">
          <div><h2>Student Pass</h2></div>
        </div>
        <div className="passes-row student-pass-row">
          <PersonPass
            name={activeStudent.name}
            label="GRADUATE PASS"
            index={0}
            photoUrl={photoUrl}
            student={activeStudent}
            guests={activeGuests}
            guestCount={activeGuestCount}
            registrationNo={activeRegistrationNo}
            passData={passData}
            guestEnabled={guestEnabled}
            onDownload={downloadPass}
          />
        </div>
      </section>

      {guestEnabled && guestSection}

      <div className="pass-download-options">
        <button className="download-pass-button" onClick={downloadAllPasses} disabled={photosLoading || downloadStatus === 'working'}>
          <Icon name="download" size={19}/> {photosLoading ? 'Loading guest photos…' : downloadStatus === 'working' ? 'Preparing Download…' : activeGuests.length ? 'Download All Passes' : 'Download Student Pass'}
        </button>
        <button className="print-pass-button" disabled={photosLoading} onClick={() => window.print()}>
          <Icon name="file" size={18}/> Print / Save as PDF
        </button>
      </div>

      {downloadError}
      <p className="download-hint">
        {guestEnabled
          ? 'Each pass contains all 10 verified fields: Photo, Name, Register Number, Program, Accompanying Guest details, Graduation Date, Venue, Seat Number, Kit Counter, and QR code.'
          : 'The student pass contains verified photo, name, register number, program, graduation date, venue, seat number, kit counter, and QR code.'}
      </p>
    </div>
  )
}
