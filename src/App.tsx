import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Header, type HeaderProps } from './components/layout/Header'
import { Sidebar } from './components/layout/Sidebar'
import { CONVOCATION_NAME, CONVOCATION_YEAR } from './config/ceremony'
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
import { persistor, store, type AppDispatch, type RootState } from './store'
import { usePaymentReceipt } from './store/usePaymentReceipt'
import { guestRegistered, loadStudentGuests, loadStudentPass, loggedOut, photoCaptured, selectPassRequest, selectRegistrationStatus, selectStudent, staffLoggedIn, studentLoggedIn, verificationReset } from './store/auth'
import { StaffPortalPage } from './pages/StaffPortalPage'
import type { Guest } from './types/registration'
import type { ConvocationNotification } from './types/notifications'
import { getNotifications, markNotificationsRead } from './services/notifications'
import { getCeremonyDetails } from './services/ceremony'
import type { StudentQuery } from './types/queries'
import { getConvocationQueries, saveConvocationQuery } from './services/queries'
import { saveConvocationGuest } from './services/guests'
import type { CertificateStatus, CertificateStatusMap } from './types/certificate'
import './App.css'
import './styles/typography.css'

const SESSION_KEY = 'convocation-portal-session'

// A history refresh has counts only. Keep the thread until View fetches it again.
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
  const studentId = auth.loginResponse?.studentInfo.profileDetails.studentId
  const { faceVerified, paid, paymentCompletedAt, guestAdded, studentPassGenerated } = useSelector(selectRegistrationStatus)
  const passRequest = useSelector(selectPassRequest)
  const { receipt, recordPayment } = usePaymentReceipt(studentId, paid, paymentCompletedAt)
  const loginGuestCount = getLoginGuestCount(auth.loginResponse)
  const guestEnabled = guestAdded || (loginGuestCount !== null
    ? loginGuestCount > 0
    : window.localStorage.getItem('convocation-guest-enabled') !== 'false')
  const registrationLock = (page: PageId) => {
    if (page !== 'Payment' && page !== 'Guest Addition' && page !== 'Convocation Pass') return
    if (!faceVerified) return { redirect: 'Face Verification Consent', reason: 'Complete face verification' } as const
    if (page !== 'Payment' && !receipt) return { redirect: 'Payment', reason: 'Complete payment' } as const
    if (page === 'Convocation Pass' && !studentPassGenerated) {
      return { redirect: guestEnabled ? 'Guest Addition' : 'Payment', reason: 'Generate your pass' } as const
    }
  }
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
  const [signedOut, setSignedOut] = useState(false)
  const [guests, setGuests] = useState<Guest[]>([])
  const registrationStepCount = guestEnabled ? 5 : 4
  const maxGuestsAllowed = loginGuestCount && loginGuestCount > 0 ? loginGuestCount : 1
  const savedGuests = auth.guestLookup?.guests
  const guestLabel = guestAdded ? 'Guest' : 'Guest Addition'
  const shouldLoadGuest = guestAdded && !registrationLock('Guest Addition')
  const guestLoading = shouldLoadGuest && !savedGuests && !auth.guestLookup?.failed
  const onGuestPage = activePage === 'Guest Addition'
  useEffect(() => {
    if (auth.role !== 'student' || !studentId || !shouldLoadGuest) return
    void dispatch(loadStudentGuests(onGuestPage ? 'refresh' : 'initial'))
  }, [dispatch, auth.role, studentId, shouldLoadGuest, onGuestPage])

  const retryGuestCheck = () => { void dispatch(loadStudentGuests('refresh')) }
  const queryStudentId = studentId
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

  const openConvocationPass = async (reason?: 'guestAdded') => {
    const current = store.getState().auth
    if (!queryToken || current.loginResponse?.token !== queryToken) return
    if (!studentPassGenerated || reason === 'guestAdded' || current.pass?.error) {
      const sourcePath = window.location.pathname
      const result = await dispatch(loadStudentPass(reason))
      // Stay on the originating form on failure. Ignore a late result after leaving it.
      if (!loadStudentPass.fulfilled.match(result) || store.getState().auth.pass?.requestId !== result.meta.requestId
        || window.location.pathname !== sourcePath) return
    }
    navigateTo('Convocation Pass')
  }

  const showVerificationResultPreview = (photoUrl: string) => {
    if (faceVerified) return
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
            item.id === updated.id ? updated : item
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
          faceVerified={faceVerified}
          paymentCompleted={Boolean(receipt)}
          onViewPayment={() => navigateTo('Payment')}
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
      const continueAfterPayment = () => {
        if (guestEnabled && !studentPassGenerated) navigateTo('Guest Addition')
        else void openConvocationPass()
      }
      return <PaymentPage
        student={studentInfo}
        receipt={receipt}
        passRequest={!guestEnabled || studentPassGenerated ? passRequest : undefined}
        continueLabel={studentPassGenerated ? 'View Passes' : guestEnabled ? `Continue to ${guestLabel}` : 'Generate Student Pass'}
        onContinue={continueAfterPayment}
        onBack={() => navigateTo('Student Information')}
        onSuccess={(paymentId) => {
          recordPayment(paymentId)
          continueAfterPayment()
        }}
      />
    }
    if (guestLoading && (onGuestPage || (activePage === 'Convocation Pass' && !auth.pass))) {
      return <div className="page guest-addition-page" role="status">Checking guest details…</div>
    }
    if (onGuestPage && guestAdded) {
      if (!savedGuests?.length) return <div className="page guest-addition-page">
        <div className="panel empty-guest-state" role="alert">
          {auth.pass?.error && <strong>{auth.pass.error}</strong>}
          <strong>Your guest is registered, but their details are unavailable.</strong>
          <button type="button" className="secondary-button" onClick={retryGuestCheck}>Retry</button>
        </div>
      </div>
      return <GuestAdditionPage
        key={studentId}
        savedGuests={savedGuests}
        passIssued={studentPassGenerated}
        paidAmount={receipt?.amount}
        maxGuests={maxGuestsAllowed}
        onBack={() => navigateTo('Payment')}
        onViewPass={() => void openConvocationPass()}
      />
    }
    if (onGuestPage) {
      return <GuestAdditionPage
        key={`${studentId}-${maxGuestsAllowed}`}
        paidAmount={receipt?.amount}
        maxGuests={maxGuestsAllowed}
        passIssued={studentPassGenerated}
        onBack={() => navigateTo('Payment')}
        onSaveGuest={async (guest, index, files) => {
          if (!queryToken || !studentId) throw new Error('Please sign in again to save guest details.')
          if (index === 0) {
            const result = await dispatch(loadStudentGuests('beforeSave'))
            if (!loadStudentGuests.fulfilled.match(result)) throw new Error('Unable to check your guest details. Please try again.')
            if (result.payload.length) throw new Error('A guest is already registered.')
          }
          return saveConvocationGuest(queryToken, studentId, guest, files, index + 1)
        }}
        onContinue={(updatedGuests) => {
          if (!studentId || store.getState().auth.loginResponse?.token !== queryToken) return
          if (updatedGuests.length) dispatch(guestRegistered(studentId))
          setGuests(updatedGuests)
          void openConvocationPass(updatedGuests.length ? 'guestAdded' : undefined)
        }}
      />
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
    setSignedOut(true)
    setGuests([])
    window.sessionStorage.removeItem(SESSION_KEY)
    window.sessionStorage.removeItem(LOGIN_RESPONSE_KEY)
    dispatch(loggedOut())
    void persistor.flush()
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
          eyebrow: CONVOCATION_NAME,
          icon: 'location',
          hideStatus: true,
        }
      case 'Notifications':
        return {
          title: 'Notifications',
          subtitle: 'Announcements, alerts and reminders specifically shared for your convocation journey.',
          eyebrow: CONVOCATION_NAME,
          icon: 'bell',
          status: { label: `${unreadNotificationCount} unread`, icon: 'bell', tone: 'info' },
        }
      case 'Queries & Support':
        return {
          title: 'Support History',
          subtitle: 'Track your submitted queries and responses from the convocation support team.',
          eyebrow: CONVOCATION_NAME,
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
          eyebrow: `DR. T. P. GANESAN AUDITORIUM · ${CONVOCATION_NAME}`,
          icon: 'grid',
        }
      case 'Map':
        return {
          title: 'Campus & Venue Map',
          subtitle: 'Find the auditorium, documented campus access and parking locations on Google Maps.',
          eyebrow: `SRM CAMPUS · ${CONVOCATION_NAME}`,
          icon: 'map',
          status: { label: 'Event Day Guide', icon: 'location', tone: 'info' },
        }
      case 'Student Information':
        return {
          title: 'Student Information',
          subtitle: 'Review the prefilled details provided by your college.',
          eyebrow: `CAMPUS TRUST · ${CONVOCATION_NAME}`,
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
          eyebrow: `GRADUATION DAY ${CONVOCATION_YEAR}`,
          icon: 'tag',
          hideStatus: true,
        }
      case 'Photo Gallery':
        return {
          title: 'Photo Gallery',
          subtitle: `View and download official group photographs from ${CONVOCATION_NAME}.`,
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
          eyebrow: CONVOCATION_NAME,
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
          title: guestLabel,
          subtitle: '',
          eyebrow: 'ACCOMPANYING GUESTS',
          icon: 'user',
          status: { label: 'Step 4 of 5', tone: 'neutral' },
        }
      case 'Convocation Pass':
        return {
          title: 'Graduation Day Passes',
          subtitle: 'View and download your graduation day passes.',
          eyebrow: studentPassGenerated ? 'REGISTRATION COMPLETE' : 'CONVOCATION REGISTRATION',
          icon: 'ticket',
          status: { label: guestEnabled ? 'Step 5 of 5' : 'Step 4 of 4', icon: studentPassGenerated ? 'check' : 'ticket', tone: studentPassGenerated ? 'success' : 'neutral' },
        }
    }
  })()

  if (location.pathname === '/stepper/success') return <Navigate to={`${pageRoutes['Face Verification Result']}${location.search}`} replace />
  // Preserve links shared before clean URL routing was introduced.
  if (location.hash.startsWith('#/face-verification-result')) return <Navigate to={location.hash.slice(1)} replace />
  const publicResultRoute = location.pathname === pageRoutes['Face Verification Result']
  if (!isAuthenticated && (!publicResultRoute || signedOut) && location.pathname !== '/login') {
    // An explicit sign-out must not carry the previous student's page into a new login.
    return <Navigate to="/login" replace state={signedOut ? null : { from: location.pathname }} />
  }
  if (location.pathname === '/login') {
    if (isAuthenticated) {
      const requestedPath = (location.state as { from?: string } | null)?.from
      const staffLogin = userRole === 'staff'
      const fallback = staffLogin ? `/staff/${staffInitialTab}` : homePath
      const destination = requestedPath && requestedPath.startsWith('/staff/') === staffLogin ? requestedPath : fallback
      return <Navigate to={destination} replace />
    }
    return (
      <LoginPage
        onLogin={(role, payload) => {
          setSignedOut(false)
          if (role === 'student') {
            if (!payload?.loginResponse) return
            dispatch(studentLoggedIn(payload.loginResponse))
          } else {
            dispatch(staffLoggedIn({ staff: payload?.staff, faculty: payload?.faculty }))
          }
          setStaffInitialTab(payload?.initialTab || 'instructions')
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
  if (faceVerified && (activePage === 'ID Verification' || activePage === 'Face Verification Consent')) {
    return <Navigate to={routeFor('Student Information')} replace />
  }
  if (faceVerified && activePage === 'Face Verification Result') {
    // Keep the successful callback visible without starting another verification.
    const currentResult = auth.verification.status === 'success' && auth.verification.studentId === studentId
      && auth.verification.params.code === new URLSearchParams(location.search).get('code')
    if (!currentResult) return <Navigate to={routeFor('Payment')} replace />
  }
  const lock = registrationLock(activePage)
  if (lock) return <Navigate to={routeFor(lock.redirect)} replace />
  if (!guestEnabled && activePage === 'Guest Addition') return <Navigate to={routeFor('Convocation Pass')} replace />

  return (
    <div className="app-shell">
      <Sidebar
        items={backendNavigation}
        lockReason={(page) => registrationLock(page)?.reason}
        activePage={activePage}
        isOpen={sidebarOpen}
        isCollapsed={sidebarCollapsed}
        student={studentInfo}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onNavigate={navigateTo}
        onLogout={logout}
        guestLabel={guestEnabled ? guestLabel : null}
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
