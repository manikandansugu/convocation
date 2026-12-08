import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Header, type HeaderProps } from './components/layout/Header'
import { Sidebar } from './components/layout/Sidebar'
import { pageRoutes, type PageId } from './config/navigation'
import { ConvocationPassPage } from './pages/ConvocationPassPage'
import { GuestAdditionPage } from './pages/GuestAdditionPage'
import { IdentityVerificationPage } from './pages/IdentityVerificationPage'
import { FaceVerificationResultPage, type FaceVerificationResult } from './pages/FaceVerificationResultPage'
import { FaceVerificationConsentPage } from './pages/FaceVerificationConsentPage'
import { InstructionsPage } from './pages/InstructionsPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { QueriesPage } from './pages/QueriesPage'
import { SeatingLayoutPage } from './pages/SeatingLayoutPage'
import { MapPage } from './pages/MapPage'
import { PaymentPage } from './pages/PaymentPage'
import { StudentInformationPage } from './pages/StudentInformationPage'
import { KitDetailsPage } from './pages/KitDetailsPage'
import { PhotoGalleryPage } from './pages/PhotoGalleryPage'
import { LoginPage, type UserRole, type StaffTab } from './pages/LoginPage'
import { StaffPortalPage } from './pages/StaffPortalPage'
import type { Guest, Student } from './types/registration'
import { STUDENT } from './config/student'
import { DEFAULT_STAFF, type StaffMember } from './config/staff'
import { DEFAULT_FACULTY } from './config/faculty'
import type { FacultyMember } from './types/faculty'
import { INITIAL_NOTIFICATIONS, type ConvocationNotification } from './types/notifications'
import { INITIAL_QUERIES, type StudentQuery } from './types/queries'
import type { CertificateStatus, CertificateStatusMap } from './types/certificate'
import './App.css'

const DEFAULT_GUESTS: Guest[] = [
  { name: '', relationship: '', aadhaarNumber: '' },
]

interface PortalSession {
  role: UserRole
  student: Student
  staff: StaffMember
  faculty: FacultyMember
  photoUrl: string
}

const SESSION_KEY = 'convocation-portal-session'
const readPortalSession = (): PortalSession | null => {
  try {
    const session = JSON.parse(window.sessionStorage.getItem(SESSION_KEY) || 'null') as PortalSession | null
    return session && (session.role === 'student' || session.role === 'staff')
      && session.student?.registerNumber && session.staff?.employeeId && session.faculty?.id ? session : null
  } catch {
    return null
  }
}

const readVerificationResult = (search = window.location.search): FaceVerificationResult => {
  const params = new URLSearchParams(search)
  return {
    status: params.get('status') === 'failed' ? 'failed' : 'success',
    referenceId: params.get('referenceId') || '',
    processedAt: params.get('processedAt') || '',
  }
}

const readCertificateStatuses = (): CertificateStatusMap => {
  try {
    return JSON.parse(window.localStorage.getItem('convocation-certificate-statuses') || '{}') as CertificateStatusMap
  } catch {
    return {}
  }
}

const startFaceVerificationRedirect = (externalRefId: string) => {
  // A verification attempt needs fresh transaction values, including retries.
  const random1 = window.crypto.randomUUID()
  const random2 = window.crypto.randomUUID()
  window.location.assign(
    `https://demoidv-authserver.dev-quantum.necdp.com/realms/cb907b11-7d45-474b-ac68-a3c863012582/protocol/openid-connect/auth?client_id=srmtent-auth&redirect_uri=https://manikandansugu.github.io/convocation/face-verification-result&response_type=code&scope=openid%20profile%20idv_auth&state=ikEoOmGEbj2M%7CcorrelationId%3D6615778M${random1}&nonce=SlN9PinFFRVV6Lp2PLsw2a3v2yJVzM${random2}M&login_hint=externalRefId=${encodeURIComponent(externalRefId)}`,
  )
}

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [savedSession] = useState(readPortalSession)
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(savedSession))
  const [userRole, setUserRole] = useState<UserRole>(savedSession?.role || 'student')
  const [studentInfo, setStudentInfo] = useState<Student>(savedSession?.student || STUDENT)
  const [currentFaculty, setCurrentFaculty] = useState<FacultyMember>(savedSession?.faculty || DEFAULT_FACULTY)
  const [currentStaff, setCurrentStaff] = useState<StaffMember>(savedSession?.staff || DEFAULT_STAFF)
  const [staffInitialTab, setStaffInitialTab] = useState<StaffTab>('instructions')
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string>(savedSession?.photoUrl || '')
  const [faceVerificationResult, setFaceVerificationResult] = useState<FaceVerificationResult>(() => readVerificationResult())

  const activePage = (Object.keys(pageRoutes) as PageId[]).find((page) => pageRoutes[page] === location.pathname) || 'Instructions'
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [location.pathname])
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [guests, setGuests] = useState<Guest[]>(DEFAULT_GUESTS)
  const [guestEnabled, setGuestEnabled] = useState(() => window.localStorage.getItem('convocation-guest-enabled') !== 'false')
  const [notifications, setNotifications] = useState<ConvocationNotification[]>(INITIAL_NOTIFICATIONS)
  const [queries, setQueries] = useState<StudentQuery[]>(INITIAL_QUERIES)
  const [queryFormOpen, setQueryFormOpen] = useState(false)
  const [certificateStatuses, setCertificateStatuses] = useState<CertificateStatusMap>(readCertificateStatuses)

  useEffect(() => {
    if (isAuthenticated) {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        role: userRole, student: studentInfo, staff: currentStaff,
        faculty: currentFaculty, photoUrl: capturedPhotoUrl,
      } satisfies PortalSession))
    } else {
      window.sessionStorage.removeItem(SESSION_KEY)
    }
  }, [isAuthenticated, userRole, studentInfo, currentStaff, currentFaculty, capturedPhotoUrl])

  const updateCertificateStatus = (registerNumber: string, status: CertificateStatus) => {
    setCertificateStatuses((current) => {
      const updated = { ...current, [registerNumber]: status }
      window.localStorage.setItem('convocation-certificate-statuses', JSON.stringify(updated))
      return updated
    })
  }

  const navigateTo = (page: PageId) => {
    navigate(pageRoutes[!guestEnabled && page === 'Guest Addition' ? 'Convocation Pass' : page])
    setSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const showVerificationResultPreview = (photoUrl: string) => {
    setCapturedPhotoUrl(photoUrl)
    setFaceVerificationResult({
      status: 'success',
      referenceId: `FV-DEMO-${studentInfo.registerNumber}`,
      processedAt: 'Just now',
      message: 'Your live photo was successfully matched with the registered student photograph.',
      matchScore: 98.7,
    })
    navigateTo('Face Verification Consent')
  }

  const renderPage = () => {
    if (activePage === 'Face Verification Consent') {
      return <FaceVerificationConsentPage
        onBack={() => navigateTo('Student Information')}
        onAgree={() => startFaceVerificationRedirect(studentInfo.netId || studentInfo.registerNumber)}
      />
    }
    if (activePage === 'Instructions') {
      return <InstructionsPage guestEnabled={guestEnabled} onStartRegistration={() => navigateTo('Student Information')} />
    }
    if (activePage === 'Seating' || activePage === 'Seating Layout') {
      return <SeatingLayoutPage />
    }
    if (activePage === 'Map') {
      return <MapPage />
    }
    if (activePage === 'Notifications') {
      return (
        <NotificationsPage
          notifications={notifications}
          queries={queries}
          onMarkRead={(id) => setNotifications((items) => items.map((item) => item.id === id ? { ...item, read: true } : item))}
          onMarkAllRead={() => setNotifications((items) => items.map((item) => ({ ...item, read: true })))}
          onOpenQueries={() => {
            setQueryFormOpen(false)
            navigateTo('Queries & Support')
          }}
        />
      )
    }
    if (activePage === 'Queries & Support') {
      return (
        <QueriesPage
          queries={queries}
          onSubmitQuery={(query) => setQueries((items) => [query, ...items])}
          onReplyQuery={(queryId, body, attachmentName) => setQueries((items) => items.map((query) => (
            query.id === queryId
              ? {
                  ...query,
                  status: 'Open',
                  messages: [...query.messages, {
                    id: `query-message-${Date.now()}`,
                    sender: 'Student',
                    body,
                    attachmentName,
                    sentAt: 'Just now',
                    channel: 'Portal',
                  }],
                }
              : query
          )))}
          showQueryForm={queryFormOpen}
          guestEnabled={guestEnabled}
          onCloseQueryForm={() => setQueryFormOpen(false)}
        />
      )
    }
    if (activePage === 'Student Information') {
      return (
        <StudentInformationPage
          student={studentInfo}
          onContinue={() => showVerificationResultPreview(studentInfo.photoUrl || '')}
        />
      )
    }
    if (activePage === 'Graduation Kit Status') {
      const certificateStatus = certificateStatuses[studentInfo.registerNumber] || { issued: false, received: false }
      return (
        <KitDetailsPage
          student={studentInfo}
          photoUrl={capturedPhotoUrl}
          guestEnabled={guestEnabled}
          certificateStatus={certificateStatus}
          onConfirmCertificateReceipt={() => {
            if (!certificateStatus.issued || certificateStatus.received) return
            const receivedAt = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
            updateCertificateStatus(studentInfo.registerNumber, {
              ...certificateStatus,
              received: true,
              receivedAt,
              receivedBy: studentInfo.name,
              staffAcknowledged: false,
              staffAcknowledgedAt: undefined,
              staffAcknowledgedBy: undefined,
            })
          }}
        />
      )
    }
    if (activePage === 'Photo Gallery') {
      return <PhotoGalleryPage />
    }
    if (activePage === 'ID Verification') {
      return (
        <IdentityVerificationPage
          photoUrl={studentInfo.photoUrl}
          onPhotoCaptured={(url) => setCapturedPhotoUrl(url)}
          onBack={() => navigateTo('Student Information')}
          onStartVerification={showVerificationResultPreview}
          onNavigateToQueries={() => {
            setQueryFormOpen(true)
            navigateTo('Queries & Support')
          }}
        />
      )
    }
    if (activePage === 'Face Verification Result') {
      return (
        <FaceVerificationResultPage
          student={studentInfo}
          result={location.search ? readVerificationResult(location.search) : faceVerificationResult}
          photoUrl={capturedPhotoUrl}
          onContinue={() => {
            setIsAuthenticated(true)
            setUserRole('student')
            navigateTo('Payment')
          }}
          onRetry={() => {
            setIsAuthenticated(true)
            setUserRole('student')
            navigateTo('ID Verification')
          }}
          onRaiseQuery={() => {
            setIsAuthenticated(true)
            setUserRole('student')
            setQueryFormOpen(true)
            navigateTo('Queries & Support')
          }}
        />
      )
    }
    if (activePage === 'Payment') {
      return <PaymentPage onBack={() => navigateTo('ID Verification')} onSuccess={() => navigateTo(guestEnabled ? 'Guest Addition' : 'Convocation Pass')} />
    }
    if (activePage === 'Guest Addition') {
      return <GuestAdditionPage studentRegisterNumber={studentInfo.registerNumber} initialGuests={guests} onBack={() => navigateTo('Payment')} onContinue={(updatedGuests) => { setGuests(updatedGuests); navigateTo('Convocation Pass') }} />
    }
    return (
      <ConvocationPassPage
        guests={guestEnabled ? guests : []}
        guestEnabled={guestEnabled}
        photoUrl={capturedPhotoUrl}
        student={studentInfo}
        onNavigateToSeating={() => navigateTo('Seating')}
        onNavigateToMap={() => navigateTo('Map')}
      />
    )
  }

  const logout = () => {
    window.sessionStorage.removeItem(SESSION_KEY)
    setIsAuthenticated(false)
    setUserRole('student')
    navigate('/login', { replace: true })
    setStaffInitialTab('instructions')
    setSidebarOpen(false)
    setSidebarCollapsed(false)
  }

  const updateGuestAccess = (enabled: boolean) => {
    setGuestEnabled(enabled)
    window.localStorage.setItem('convocation-guest-enabled', String(enabled))
    if (!enabled && activePage === 'Guest Addition') navigateTo('Convocation Pass')
  }

  const unreadNotificationCount = notifications.filter((notification) => !notification.read).length
  const pageHeaderDetails: Partial<Omit<HeaderProps, 'activePage' | 'onOpenNavigation'>> = (() => {
    switch (activePage) {
      case 'Instructions':
        return {
          title: 'Instructions & Guidelines',
          subtitle: 'Read the essential procedures and important information carefully before attending the Graduation Day ceremony.',
          eyebrow: 'GRADUATION DAY 2026',
          icon: 'file',
          status: { label: '29 Nov 2026 · 11:00 AM', icon: 'calendar', tone: 'info' },
        }
      case 'Notifications':
        return {
          title: 'Notifications',
          subtitle: 'Announcements, alerts and reminders specifically shared for your convocation journey.',
          eyebrow: 'CONVOCATION 2026',
          icon: 'bell',
          status: { label: `${unreadNotificationCount} unread`, icon: 'bell', tone: 'info' },
        }
      case 'Queries & Support':
        return {
          title: 'Support History',
          subtitle: 'Track your submitted queries and responses from the convocation support team.',
          eyebrow: 'CONVOCATION 2026',
          icon: 'help',
          action: {
            label: queryFormOpen ? 'Cancel' : 'New Query',
            icon: queryFormOpen ? 'x' : 'plus',
            onClick: () => setQueryFormOpen((open) => !open),
          },
        }
      case 'Seating':
      case 'Seating Layout':
        return {
          title: 'Seating',
          subtitle: 'Dr. T. P. Ganesan Auditorium Seating Layout (2,852 Seats · 52 Rows)',
          eyebrow: 'DR. T. P. GANESAN AUDITORIUM · CONVOCATION 2026',
          icon: 'grid',
          status: { label: `Seat allocated: ${studentInfo.seatNumber || 'A-1'}`, icon: 'check', tone: 'success' },
        }
      case 'Map':
        return {
          title: 'Campus & Venue Map',
          subtitle: 'Find the auditorium, documented campus access and parking locations on Google Maps.',
          eyebrow: 'SRM CAMPUS · CONVOCATION 2026',
          icon: 'map',
          status: { label: 'Event Day Guide', icon: 'location', tone: 'info' },
        }
      case 'Student Information':
        return {
          title: 'Student Information',
          subtitle: 'Review the prefilled details provided by your college.',
          eyebrow: 'CAMPUS TRUST · CONVOCATION 2026',
          icon: 'user',
          status: { label: `Step 1 of ${guestEnabled ? 5 : 4}`, tone: 'neutral' },
        }
      case 'Face Verification Consent':
        return {
          title: 'Consent for Face Verification',
          subtitle: 'Review how your face will be verified and provide your consent to continue.',
          eyebrow: 'CONVOCATION REGISTRATION',
          icon: 'shield',
        }
      case 'Graduation Kit Status':
        return {
          title: 'Graduation Kit Status',
          subtitle: 'View your attendance and issued graduation-kit items.',
          eyebrow: 'GRADUATION DAY 2026',
          icon: 'tag',
          status: { label: 'Kit Issued', icon: 'check', tone: 'success' },
        }
      case 'Photo Gallery':
        return {
          title: 'Photo Gallery',
          subtitle: 'View and download official group photographs from Convocation 2026.',
          eyebrow: 'CONVOCATION MEMORIES',
          icon: 'camera',
          status: { label: '3 photos available', icon: 'download', tone: 'info' },
        }
      case 'ID Verification':
        return {
          title: 'Live Photo Capture',
          subtitle: 'Capture a clear live photo for secure campus and auditorium face recognition entry.',
          eyebrow: 'FACIAL RECOGNITION SERVICE',
          icon: 'camera',
          status: { label: `Step 2 of ${guestEnabled ? 5 : 4}`, tone: 'neutral' },
        }
      case 'Face Verification Result':
        return {
          title: 'Face Verification Result',
          subtitle: 'Review the identity-verification response returned by the secure face verification service.',
          eyebrow: 'FACIAL RECOGNITION SERVICE',
          icon: 'shield',
          status: {
            label: faceVerificationResult.status === 'success' ? 'Verification Successful' : 'Verification Failed',
            icon: faceVerificationResult.status === 'success' ? 'check' : 'x',
            tone: faceVerificationResult.status === 'success' ? 'success' : 'neutral',
          },
        }
      case 'Payment':
        return {
          title: 'Payment Gateway',
          subtitle: 'Complete your payment to confirm your convocation registration.',
          eyebrow: 'SECURE CHECKOUT',
          icon: 'wallet',
          status: { label: `Step 3 of ${guestEnabled ? 5 : 4}`, tone: 'neutral' },
        }
      case 'Guest Addition':
        return {
          title: 'Guest Addition',
          subtitle: 'Add up to three people attending the convocation with you.',
          eyebrow: 'ACCOMPANYING GUESTS',
          icon: 'user',
          status: { label: 'Step 4 of 5', tone: 'neutral' },
        }
      case 'Convocation Pass':
        return {
          title: 'Graduation Day Passes',
          subtitle: `${guestEnabled ? guests.length + 1 : 1} individual QR pass${guestEnabled && guests.length ? 'es' : ''} generated with complete event day milestones.`,
          eyebrow: 'REGISTRATION COMPLETE',
          icon: 'ticket',
          status: { label: guestEnabled ? 'Step 5 of 5' : 'Step 4 of 4', icon: 'check', tone: 'success' },
        }
    }
  })()

  if (location.pathname === '/stepper/success') return <Navigate to={`${pageRoutes['Face Verification Result']}${location.search}`} replace />
  // Preserve links shared before clean URL routing was introduced.
  if (location.hash.startsWith('#/face-verification-result')) return <Navigate to={location.hash.slice(1)} replace />
  const publicResultRoute = location.pathname === pageRoutes['Face Verification Result']
  if (!isAuthenticated && !publicResultRoute && location.pathname !== '/login') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (location.pathname === '/login') {
    if (isAuthenticated) return <Navigate to={userRole === 'staff' ? '/staff/instructions' : pageRoutes.Instructions} replace />
    return (
      <LoginPage
        onLogin={(role, payload) => {
          setUserRole(role)
          if (payload?.faculty) setCurrentFaculty(payload.faculty)
          if (payload?.staff) setCurrentStaff(payload.staff)
          setStaffInitialTab(payload?.initialTab || 'instructions')
          if (payload?.student) {
            setStudentInfo((prev) => ({
              ...prev,
              name: payload.student!.name,
              registerNumber: payload.student!.registerNumber,
              netId: payload.student!.netId,
              degree: payload.student!.degree,
              program: payload.student!.program,
              department: payload.student!.department,
              email: payload.student!.email,
              personalEmail: payload.student!.personalEmail,
              mobile: payload.student!.mobile,
            }))
          }
          setIsAuthenticated(true)
          const requestedPath = (location.state as { from?: string } | null)?.from
          navigate(role === 'staff'
            ? requestedPath?.startsWith('/staff/') ? requestedPath : `/staff/${payload?.initialTab || 'instructions'}`
            : requestedPath && !requestedPath.startsWith('/staff') ? requestedPath : pageRoutes.Instructions,
          { replace: true })
        }}
      />
    )
  }

  if (userRole === 'staff') {
    if (!location.pathname.startsWith('/staff/')) return <Navigate to="/staff/instructions" replace />
    return (
      <StaffPortalPage
        staff={currentStaff}
        faculty={currentFaculty}
        initialTab={staffInitialTab}
        guestEnabled={guestEnabled}
        certificateStatuses={certificateStatuses}
        onCertificateStatusChange={updateCertificateStatus}
        onLogout={logout}
      />
    )
  }

  if (location.pathname.startsWith('/staff/')) return <Navigate to={pageRoutes.Instructions} replace />
  if (!guestEnabled && activePage === 'Guest Addition') return <Navigate to={pageRoutes['Convocation Pass']} replace />

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        isOpen={sidebarOpen}
        isCollapsed={sidebarCollapsed}
        student={studentInfo}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onNavigate={navigateTo}
        onLogout={logout}
        guestEnabled={guestEnabled}
        onGuestEnabledChange={updateGuestAccess}
      />
      <main className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <Header
          activePage={activePage}
          onOpenNavigation={() => setSidebarOpen(true)}
          {...pageHeaderDetails}
        />
        <Routes>
          {[...new Set(Object.values(pageRoutes))].map((path) => <Route key={path} path={path} element={renderPage()} />)}
          <Route path="*" element={<Navigate to={pageRoutes.Instructions} replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
