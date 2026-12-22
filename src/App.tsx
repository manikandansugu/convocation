import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Header, type HeaderProps } from './components/layout/Header'
import { Sidebar } from './components/layout/Sidebar'
import { getBackendNavigation, pageRoutes, type PageId } from './config/navigation'
import { ConvocationPassPage } from './pages/ConvocationPassPage'
import { GuestAdditionPage } from './pages/GuestAdditionPage'
import { IdentityVerificationPage } from './pages/IdentityVerificationPage'
import { FaceVerificationCallbackPage } from './pages/FaceVerificationCallbackPage'
import { FaceVerificationConsentPage } from './pages/FaceVerificationConsentPage'
import { InstructionsPage } from './pages/InstructionsPage'
import { VenuePage } from './pages/VenuePage'
import { NotificationsPage } from './pages/NotificationsPage'
import { QueriesPage } from './pages/QueriesPage'
import { SeatingLayoutPage } from './pages/SeatingLayoutPage'
import { MapPage } from './pages/MapPage'
import { PaymentPage } from './pages/PaymentPage'
import { StudentInformationPage } from './pages/StudentInformationPage'
import { KitDetailsPage } from './pages/KitDetailsPage'
import { PhotoGalleryPage } from './pages/PhotoGalleryPage'
import { LoginPage, type StaffTab } from './pages/LoginPage'
import { getLoginGuestCount, LOGIN_RESPONSE_KEY } from './services/auth'
// import { IDVS_CALLBACK_URL } from './services/verification'
import { useDispatch, useSelector } from 'react-redux'
import { persistor, type AppDispatch, type RootState } from './store'
import { usePaymentReceipt } from './store/usePaymentReceipt'
import { loggedOut, photoCaptured, selectStudent, staffLoggedIn, studentLoggedIn, verificationReset } from './store/auth'
import { StaffPortalPage } from './pages/StaffPortalPage'
import type { Guest } from './types/registration'
import type { ConvocationNotification } from './types/notifications'
import { getNotifications, markNotificationsRead } from './services/notifications'
import { getCeremonyDetails } from './services/ceremony'
import type { StudentQuery } from './types/queries'
import { getConvocationQueries, saveConvocationComment, saveConvocationQuery } from './services/queries'
import { saveConvocationGuest } from './services/guests'
import type { CertificateStatus, CertificateStatusMap } from './types/certificate'
import './App.css'
import './styles/typography.css'

const DEFAULT_GUESTS: Guest[] = [
  { name: '', relationship: '', aadhaarNumber: '' },
]

const SESSION_KEY = 'convocation-portal-session'

// Query history and details return a reply count without the saved comment text.
function keepSavedReplies(query: StudentQuery, previous?: StudentQuery): StudentQuery {
  if (!previous?.messages.length || query.messages.length) return query
  return {
    ...query,
    messages: previous.messages,
    replyCount: Math.max(query.replyCount ?? 0, previous.replyCount ?? previous.messages.length),
  }
}

const readCertificateStatuses = (): CertificateStatusMap => {
  try {
    return JSON.parse(window.localStorage.getItem('convocation-certificate-statuses') || '{}') as CertificateStatusMap
  } catch {
    return {}
  }
}

const startFaceVerificationRedirect = (idvsUrl: string | null) => {
  // A verification attempt needs fresh transaction values, including retries.
  // const random1 = window.crypto.randomUUID()
  // const random2 = window.crypto.randomUUID()
  // window.location.assign(
  //   `https://demoidv-authserver.dev-quantum.necdp.com/realms/cb907b11-7d45-474b-ac68-a3c863012582/protocol/openid-connect/auth?client_id=srmtent-auth&redirect_uri=${IDVS_CALLBACK_URL}&response_type=code&scope=openid%20profile%20idv_auth&state=ikEoOmGEbj2M%7CcorrelationId%3D6615778M${random1}&nonce=SlN9PinFFRVV6Lp2PLsw2a3v2yJVzM${random2}M&login_hint=externalRefId=${encodeURIComponent(externalRefId)}`,
  // )
  if (!idvsUrl) {
    console.error('Face verification initiation URL is null or undefined. Cannot redirect to IDVS.')
    return
  }
  window.location.assign(idvsUrl || "")
}

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const auth = useSelector((state: RootState) => state.auth)
  const isAuthenticated = auth.role !== null
  const userRole = auth.role || 'student'
  const studentInfo = useSelector(selectStudent)
  const { receipt, recordPayment } = usePaymentReceipt(auth.loginResponse?.studentInfo.profileDetails.studentId)
  const requiresPayment = (page: PageId) => !receipt && (page === 'Guest Addition' || page === 'Convocation Pass')
  const currentFaculty = auth.faculty
  const currentStaff = auth.staff
  const [staffInitialTab, setStaffInitialTab] = useState<StaffTab>('instructions')
  const capturedPhotoUrl = auth.capturedPhotoUrl
  const setCapturedPhotoUrl = (url: string) => dispatch(photoCaptured(url))

  const backendNavigation = getBackendNavigation(auth.loginResponse?.studentInfo.userAccess, import.meta.env.BASE_URL)
  const routeFor = (page: PageId) => backendNavigation.find((item) => item.page === page)?.path ?? pageRoutes[page]
  const homePath = backendNavigation.find((item) => item.page === 'Instructions')?.path ?? backendNavigation[0]?.path ?? pageRoutes.Instructions
  const activePage = backendNavigation.find((item) => item.path === location.pathname)?.page
    ?? (Object.keys(pageRoutes) as PageId[]).find((page) => pageRoutes[page] === location.pathname) ?? 'Instructions'
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [location.pathname])
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [guests, setGuests] = useState<Guest[]>(DEFAULT_GUESTS)
  const loginGuestCount = getLoginGuestCount(auth.loginResponse)
  const guestEnabled = loginGuestCount !== null
    ? loginGuestCount > 0
    : window.localStorage.getItem('convocation-guest-enabled') !== 'false'
  const registrationStepCount = guestEnabled ? 5 : 4
  const maxGuestsAllowed = loginGuestCount && loginGuestCount > 0 ? loginGuestCount : 1
  const queryStudentId = auth.loginResponse?.studentInfo.profileDetails.studentId
  const notificationStudentId = auth.loginResponse?.studentInfo.userDetails.userRefId ?? queryStudentId
  const queryToken = auth.loginResponse?.token
  const queryOwner = `${queryStudentId ?? ''}:${queryToken ?? ''}`
  const [notificationHistory, setNotificationHistory] = useState<{
    owner: string; items: ConvocationNotification[]; loaded: boolean; error: string
  }>({ owner: '', items: [], loaded: false, error: '' })
  const [notificationRetry, setNotificationRetry] = useState(0)
  const notifications = notificationHistory.owner === queryOwner ? notificationHistory.items : []
  const notificationsLoading = Boolean(queryToken && notificationStudentId != null)
    && (notificationHistory.owner !== queryOwner || !notificationHistory.loaded)
  const notificationError = notificationHistory.owner === queryOwner ? notificationHistory.error : ''
  const updateNotificationReadStatus = async (ids: string[]) => {
    const studentId = auth.loginResponse?.studentInfo.profileDetails.studentId
    if (!queryToken || !studentId) throw new Error('Please sign in again to update notifications.')
    await markNotificationsRead(queryToken, studentId, ids)
    const updatedNotifications = await getNotifications(queryToken, studentId)
    setNotificationHistory((current) => current.owner !== queryOwner ? current : {
      ...current, items: updatedNotifications,
    })
  }
  useEffect(() => {
    if (!queryToken || notificationStudentId == null || auth.role !== 'student') return
    const controller = new AbortController()
    getNotifications(queryToken, notificationStudentId, controller.signal).then((items) => {
      if (!controller.signal.aborted) setNotificationHistory({ owner: queryOwner, items, loaded: true, error: '' })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setNotificationHistory({
        owner: queryOwner, items: [], loaded: true,
        error: error instanceof Error ? error.message : 'Unable to load notifications.',
      })
    })
    return () => controller.abort()
  }, [queryToken, notificationStudentId, queryOwner, auth.role, notificationRetry])
  const [queryHistory, setQueryHistory] = useState<{
    owner: string; items: StudentQuery[]; error: string; loaded: boolean
  }>({ owner: '', items: [], error: '', loaded: false })
  const queries = queryHistory.owner === queryOwner ? queryHistory.items : []
  const [queryRetry, setQueryRetry] = useState(0)
  const queryError = queryHistory.owner === queryOwner ? queryHistory.error : ''
  const queriesLoading = Boolean(queryToken && queryStudentId != null)
    && (queryHistory.owner !== queryOwner || !queryHistory.loaded)
  const setQueries = (update: (items: StudentQuery[]) => StudentQuery[]) => {
    setQueryHistory((current) => current.owner === queryOwner
      ? { ...current, items: update(current.items) }
      : current)
  }
  useEffect(() => {
    if (activePage !== 'Queries & Support' || !queryToken || queryStudentId == null) return
    const controller = new AbortController()
    getConvocationQueries(queryToken, queryStudentId, controller.signal).then((items) => {
      if (controller.signal.aborted) return
      setQueryHistory((current) => {
        const previous = new Map(current.owner === queryOwner ? current.items.map((item) => [item.id, item]) : [])
        return {
          owner: queryOwner, items: items.map((item) => keepSavedReplies(item, previous.get(item.id))),
          error: '', loaded: true,
        }
      })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setQueryHistory({
        owner: queryOwner, items: [], loaded: true,
        error: error instanceof Error ? error.message : 'Unable to load support history.',
      })
    })
    return () => controller.abort()
  }, [activePage, queryToken, queryStudentId, queryOwner, queryRetry])
  const [queryFormOpen, setQueryFormOpen] = useState(false)
  const [certificateStatuses, setCertificateStatuses] = useState<CertificateStatusMap>(readCertificateStatuses)

  useEffect(() => {
    // The auth slice is now persisted by Redux Persist; remove superseded keys.
    window.sessionStorage.removeItem(SESSION_KEY)
    window.sessionStorage.removeItem(LOGIN_RESPONSE_KEY)
  }, [])

  const updateCertificateStatus = (registerNumber: string, status: CertificateStatus) => {
    setCertificateStatuses((current) => {
      const updated = { ...current, [registerNumber]: status }
      window.localStorage.setItem('convocation-certificate-statuses', JSON.stringify(updated))
      return updated
    })
  }

  const navigateTo = (page: PageId) => {
    navigate(routeFor(!guestEnabled && page === 'Guest Addition' ? 'Convocation Pass' : page))
    setSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const showVerificationResultPreview = (photoUrl: string) => {
    setCapturedPhotoUrl(photoUrl)
    navigateTo('Face Verification Consent')
  }

  const renderPage = () => {
    if (activePage === 'Face Verification Consent') {
      return <FaceVerificationConsentPage
        totalSteps={registrationStepCount}
        onBack={() => navigateTo('Student Information')}
        onAgree={async (idvsUrl: string | null) => {
          dispatch(verificationReset())
          await persistor.flush()
          // startFaceVerificationRedirect(studentInfo.netId || studentInfo.registerNumber)
          startFaceVerificationRedirect(idvsUrl)
        }}
      />
    }
    if (activePage === 'Instructions') {
      return <InstructionsPage guestEnabled={guestEnabled} onStartRegistration={() => navigateTo('Student Information')} />
    }
    if (activePage === 'Venue') {
      return <VenuePage />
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
          loading={notificationsLoading}
          error={notificationError || (!queryToken || notificationStudentId == null ? 'Please sign in again to load notifications.' : '')}
          onRetry={() => {
            setNotificationHistory({ owner: queryOwner, items: [], loaded: false, error: '' })
            setNotificationRetry((value) => value + 1)
          }}
          queries={queries}
          onMarkAllRead={() => updateNotificationReadStatus(notifications.filter((item) => !item.read).map((item) => item.id))}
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
          key={queryStudentId}
          queries={queries}
          token={queryToken}
          studentId={queryStudentId}
          student={studentInfo}
          userId={auth.loginResponse?.studentInfo.userDetails.userId}
          onQueryChange={(updated) => setQueries((items) => items.map((item) =>
            item.id === updated.id ? keepSavedReplies(updated, item) : item
          ))}
          loading={queriesLoading}
          error={queryError || (!queryToken || queryStudentId == null ? 'Please sign in again to load support history.' : '')}
          onRetry={() => {
            setQueryHistory((current) => ({ ...current, error: '', loaded: false }))
            setQueryRetry((value) => value + 1)
          }}
          onSubmitQuery={async (query) => {
            if (!queryToken || queryStudentId == null || !auth.loginResponse) throw new Error('Please sign in again to submit your query.')
            await saveConvocationQuery(queryToken, queryStudentId, query, auth.loginResponse.studentInfo.userDetails.userId)
            setQueryHistory((current) => ({ ...current, error: '', loaded: false }))
            setQueryRetry((value) => value + 1)
          }}
          onReplyQuery={async (queryId, body, attachment) => {
            const userId = auth.loginResponse?.studentInfo.userDetails.userId
            if (!queryToken || !userId) throw new Error('Please sign in again to send your reply.')
            const result = await saveConvocationComment(queryToken, Number(queryId), userId, body, attachment)
            setQueries((items) => items.map((query) => query.id !== queryId ? query : {
              ...query,
              replyCount: (query.replyCount ?? query.messages.length) + 1,
              messages: [...query.messages, {
                id: `${queryId}-${result}-${query.messages.length}`,
                sender: 'Student',
                body,
                attachmentName: attachment?.name,
                sentAt: new Date().toLocaleString('en-IN'),
                channel: 'Portal',
              }],
            }))
          }}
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
        />
      )
    }
    if (activePage === 'Photo Gallery') {
      return <PhotoGalleryPage />
    }
    if (activePage === 'ID Verification') {
      return (
        <IdentityVerificationPage
          totalSteps={registrationStepCount}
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
        <FaceVerificationCallbackPage
          onContinue={() => {
            navigateTo('Payment')
          }}
          onRetry={() => {
            navigateTo('Face Verification Consent')
          }}
          onRaiseQuery={() => {
            setQueryFormOpen(true)
            navigateTo('Queries & Support')
          }}
        />
      )
    }
    if (activePage === 'Payment') {
      const nextPage = guestEnabled ? 'Guest Addition' : 'Convocation Pass'
      const continueAfterPayment = () => navigateTo(nextPage)
      return <PaymentPage
        student={studentInfo}
        receipt={receipt}
        nextPage={nextPage}
        onContinue={continueAfterPayment}
        onBack={() => navigateTo('ID Verification')}
        onSuccess={(paymentId) => {
          recordPayment(paymentId)
          continueAfterPayment()
        }}
      />
    }
    if (activePage === 'Guest Addition') {
      const studentId = auth.loginResponse?.studentInfo.profileDetails.studentId
      return <GuestAdditionPage key={`${studentId}-${maxGuestsAllowed}`} paidAmount={receipt?.amount} studentRegisterNumber={studentInfo.registerNumber} initialGuests={guests} maxGuests={maxGuestsAllowed} onBack={() => navigateTo('Payment')} onSaveGuest={async (guest, index, files) => {
        if (!queryToken || !studentId) throw new Error('Please sign in again to save guest details.')
        const id = await saveConvocationGuest(queryToken, studentId, guest, files, index + 1)
        setGuests((current) => {
          const saved = [...current]
          saved[index] = { ...guest, convocGuestId: id }
          return saved
        })
        return id
      }} onContinue={(updatedGuests) => {
        setGuests(updatedGuests)
        navigateTo('Convocation Pass')
      }} />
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
    setGuests(DEFAULT_GUESTS)
    window.sessionStorage.removeItem(SESSION_KEY)
    window.sessionStorage.removeItem(LOGIN_RESPONSE_KEY)
    dispatch(loggedOut())
    void persistor.flush()
    navigate('/login', { replace: true })
    setStaffInitialTab('instructions')
    setSidebarOpen(false)
    setSidebarCollapsed(false)
  }

  const unreadNotificationCount = notifications.filter((notification) => !notification.read).length
  const ceremony = getCeremonyDetails(auth.loginResponse)
  const pageHeaderDetails: Partial<Omit<HeaderProps, 'activePage' | 'onOpenNavigation'>> = (() => {
    switch (activePage) {
      case 'Instructions':
        return {
          title: 'Instructions & Guidelines',
          subtitle: 'Read the essential procedures and important information carefully before attending the Graduation Day ceremony.',
          eyebrow: ceremony.name,
          icon: 'file',
          hideStatus: true,
        }
      case 'Venue':
        return {
          title: 'Venue',
          subtitle: 'Find registration, breakfast, the guest area, the auditorium and parking on Google Maps.',
          eyebrow: 'CONVOCATION 2026',
          icon: 'location',
          hideStatus: true,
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
          status: { label: `Step 1 of ${registrationStepCount}`, tone: 'neutral' },
        }
      case 'Face Verification Consent':
        return {
          title: 'Consent for Face Verification',
          subtitle: 'Review how your face will be verified and provide your consent to continue.',
          eyebrow: 'CONVOCATION REGISTRATION',
          icon: 'shield',
          status: { label: `Step 2 of ${registrationStepCount}`, tone: 'neutral' },
        }
      case 'Graduation Kit Status':
        return {
          title: 'Graduation Kit Status',
          subtitle: 'View your attendance and issued graduation-kit items.',
          eyebrow: 'GRADUATION DAY 2026',
          icon: 'tag',
          hideStatus: true,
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
          status: { label: `Step 2 of ${registrationStepCount}`, tone: 'neutral' },
        }
      case 'Face Verification Result':
        return {
          title: 'Face Verification Result',
          subtitle: 'Review the identity-verification response returned by the secure face verification service.',
          eyebrow: 'FACIAL RECOGNITION SERVICE',
          icon: 'shield',
          status: {
            label: auth.verification.status === 'success' ? 'Verification Successful'
              : auth.verification.status === 'failed' ? 'Verification Failed' : 'Processing Verification',
            icon: auth.verification.status === 'success' ? 'check' : auth.verification.status === 'failed' ? 'x' : 'clock',
            tone: auth.verification.status === 'success' ? 'success' : 'neutral',
          },
        }
      case 'Payment':
        if (receipt) return {
          title: 'Payment Receipt',
          subtitle: 'Your graduation regalia payment details.',
          eyebrow: 'CONVOCATION 2026',
          icon: 'file',
          hideStatus: true,
        }
        return {
          title: 'Payment Gateway',
          subtitle: 'Complete your payment to confirm your convocation registration.',
          eyebrow: 'SECURE CHECKOUT',
          icon: 'wallet',
          status: { label: `Step 3 of ${registrationStepCount}`, tone: 'neutral' },
        }
      case 'Guest Addition':
        return {
          title: 'Guest Addition',
          subtitle: '',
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
    if (isAuthenticated) return <Navigate to={userRole === 'staff' ? '/staff/instructions' : homePath} replace />
    return (
      <LoginPage
        onLogin={(role, payload) => {
          if (role === 'student') {
            if (!payload?.loginResponse) return
            dispatch(studentLoggedIn(payload.loginResponse))
          } else {
            dispatch(staffLoggedIn({ staff: payload?.staff, faculty: payload?.faculty }))
          }
          setStaffInitialTab(payload?.initialTab || 'instructions')
          const requestedPath = (location.state as { from?: string } | null)?.from
          const loginNavigation = getBackendNavigation(payload?.loginResponse?.studentInfo.userAccess, import.meta.env.BASE_URL)
          const loginHome = loginNavigation.find((item) => item.page === 'Instructions')?.path ?? loginNavigation[0]?.path ?? pageRoutes.Instructions
          navigate(role === 'staff'
            ? requestedPath?.startsWith('/staff/') ? requestedPath : `/staff/${payload?.initialTab || 'instructions'}`
            : requestedPath && !requestedPath.startsWith('/staff') ? requestedPath : loginHome,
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

  if (location.pathname.startsWith('/staff/')) return <Navigate to={homePath} replace />
  if (requiresPayment(activePage)) return <Navigate to={routeFor('Payment')} replace />
  if (!guestEnabled && activePage === 'Guest Addition') return <Navigate to={routeFor('Convocation Pass')} replace />

  return (
    <div className="app-shell">
      <Sidebar
        items={backendNavigation}
        requiresPayment={requiresPayment}
        activePage={activePage}
        isOpen={sidebarOpen}
        isCollapsed={sidebarCollapsed}
        student={studentInfo}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onNavigate={navigateTo}
        onLogout={logout}
        guestEnabled={guestEnabled}
      />
      <main className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <Header
          activePage={activePage}
          onOpenNavigation={() => setSidebarOpen(true)}
          {...pageHeaderDetails}
        />
        <Routes>
          {[...new Set([...Object.values(pageRoutes), ...backendNavigation.map((item) => item.path)])].map((path) => <Route key={path} path={path} element={renderPage()} />)}
          <Route path="*" element={<Navigate to={homePath} replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
