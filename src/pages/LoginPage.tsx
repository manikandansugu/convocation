import { useState, type FormEvent } from 'react'
import { Icon } from '../components/ui/Icon'
import { loginStudent, type ConvocationLoginResponse } from '../services/auth'
import { DEFAULT_STAFF, type StaffMember } from '../config/staff'
import { FACULTY_LOGIN_CREDENTIALS, INITIAL_FACULTY_LIST } from '../config/faculty'
import type { FacultyMember } from '../types/faculty'

export type UserRole = 'student' | 'staff'

export type StaffTab = 'counter' | 'tokens' | 'auditorium-entry' | 'seating' | 'faculty-distribution' | 'roster' | 'instructions'

interface LoginPageProps {
  onLogin: (
    role: UserRole,
    payload?: {
      loginResponse?: ConvocationLoginResponse
      faculty?: FacultyMember
      staff?: StaffMember
      initialTab?: StaffTab
    },
  ) => void
}
export function LoginPage({ onLogin }: LoginPageProps) {
  const [role, setRole] = useState<UserRole>('student')

  // Student Form State
  const [netId, setNetId] = useState('')
  const [password, setPassword] = useState('')
  const [studentError, setStudentError] = useState('')

  // Faculty and staff sign-in state
  const [operationsNetId, setOperationsNetId] = useState('FACMCA01')
  const [operationsPassword, setOperationsPassword] = useState('Mca@2026')
  const [operationsError, setOperationsError] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleStudentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    setStudentError('')
    if (!netId.trim() || !password) {
      setStudentError('Please enter your Student ID and password.')
      return
    }
    setIsSubmitting(true)
    try {
      const loginResponse = await loginStudent(netId, password)
      onLogin('student', { loginResponse })
    } catch (error) {
      setStudentError(error instanceof Error ? error.message : 'Unable to sign in. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOperationsSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setOperationsError('')
    if (!operationsNetId.trim() || !operationsPassword.trim()) {
      setOperationsError('Please enter your User NetID and Password.')
      return
    }

    const normalizedNetId = operationsNetId.trim().toUpperCase()
    const facultyLogin = FACULTY_LOGIN_CREDENTIALS.find(
      (credential) => credential.netId.toUpperCase() === normalizedNetId,
    )
    const faculty = facultyLogin
      ? INITIAL_FACULTY_LIST.find((member) => member.id === facultyLogin.facultyId)
      : undefined

    if (facultyLogin && facultyLogin.password !== operationsPassword) {
      setOperationsError('Invalid password for this Faculty NetID.')
      return
    }

    if (facultyLogin && faculty) {
      const facultyStaff: StaffMember = {
        name: faculty.name,
        employeeId: faculty.employeeId,
        role: faculty.designation,
        department: faculty.department,
        counter: `${faculty.department} Faculty Desk`,
        gate: 'Auditorium',
      }
      setIsSubmitting(true)
      window.setTimeout(() => {
        setIsSubmitting(false)
        onLogin('staff', { faculty, staff: facultyStaff, initialTab: 'instructions' })
      }, 600)
      return
    }

    if (normalizedNetId !== DEFAULT_STAFF.employeeId || operationsPassword !== '123456') {
      setOperationsError('Invalid User NetID or password.')
      return
    }

    const staffDetails: StaffMember = {
      ...DEFAULT_STAFF,
      employeeId: normalizedNetId,
    }
    setIsSubmitting(true)
    window.setTimeout(() => {
      setIsSubmitting(false)
      onLogin('staff', { staff: staffDetails, initialTab: 'instructions' })
    }, 600)
  }

  return (
    <main className="login-page">
      <section className="login-brand-panel" aria-label="CampusTrust introduction">
        <img className="login-white-logo" src={import.meta.env.BASE_URL + 'campus-trust-white-logo.png'} alt="CampusTrust" />

        <div className="login-brand-copy">
          <p className="login-convocation-label">
            <span /> Convocation 2026 · Official Portal
          </p>
          <h1>
            {role === 'student' ? <>Your Gateway<br />to Graduation Day 2026!</> : <>Faculty & Staff<br />Operations Desk</>}
          </h1>
          {/* <p>
            {role === 'student'
              ? 'Restricted registration for COE-approved graduates. Confirm attendance, verify live photo ID, and generate your Graduation Day Pass.'
              : 'Unified operations workspace for campus arrival check-in, kit distribution, faculty registration, and auditorium degree certificate distribution.'}
          </p> */}

        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-form-wrap">
          {/* Role Switcher Tabs */}
          <div className="login-role-tabs" role="tablist" aria-label="Select user role">
            <button
              type="button"
              role="tab"
              aria-selected={role === 'student'}
              className={`login-role-tab ${role === 'student' ? 'active' : ''}`}
              onClick={() => { setRole('student'); setStudentError('') }}
            >
              <Icon name="cap" size={16} />
              <span>Student Portal</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'staff'}
              className={`login-role-tab ${role === 'staff' ? 'active' : ''}`}
              onClick={() => { setRole('staff'); setOperationsError('') }}
            >
              <Icon name="shield" size={16} />
              <span>Faculty & Staff Desk</span>
            </button>
          </div>

          {/* Student Login Flow */}
          {role === 'student' && (
            <>
              <div className="login-form-heading">
                <span className="login-role-tag">ONLINE STUDENT REGISTRATION</span>
                <h2>Graduate Login</h2>
                <p>Login with your NetID to access registration and generate your Graduation Day Pass</p>
              </div>

                <form className="login-form" onSubmit={handleStudentSubmit} noValidate>
                  <div className="login-input">
                    <Icon name="user" size={21} />
                    <input
                      value={netId}
                      onChange={(event) => setNetId(event.target.value)}
                      placeholder="Student ID"
                      disabled={isSubmitting}
                      aria-label="NetID"
                      autoComplete="username"
                    />
                  </div>

                  <div className="login-input">
                    <Icon name="lock" size={21} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Password"
                      aria-label="Password"
                      autoComplete="current-password"
                      disabled={isSubmitting}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <Icon name={showPassword ? 'eye' : 'eye-off'} size={19} />
                    </button>
                  </div>

                  {studentError && (
                    <p className="login-error" role="alert">
                      <Icon name="x" size={16} /> {studentError}
                    </p>
                  )}

                  <button type="submit" className="login-submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <><span className="spinner" /> Signing in…</>
                    ) : (
                      <>Access Online Registration <Icon name="arrow" size={19} /></>
                    )}
                  </button>

                  <div className="login-assistance-card">
                    <div className="login-assistance-icon">
                      <Icon name="help" size={16} />
                    </div>
                    <div className="login-assistance-text">
                      <strong>Login Assistance:</strong> If you experience any difficulties while logging in to the student portal or accessing your Graduation Pass, please contact the support team or raise a support ticket through your student portal for assistance.
                    </div>
                  </div>
                </form>
            </>
          )}

          {/* Faculty & Staff Operations Desk Flow */}
          {role === 'staff' && (
            <>
              <div className="login-form-heading">
                <span className="login-role-tag staff-tag">EVENT OPERATIONS DESK</span>
                <h2>Faculty & Staff Sign In</h2>
                <p>Enter your User NetID and password to access the assigned convocation desk.</p>
              </div>

              <form className="login-form" onSubmit={handleOperationsSubmit} noValidate>
                <div className="login-input">
                  <Icon name="user" size={21} />
                  <input
                    value={operationsNetId}
                    onChange={(event) => setOperationsNetId(event.target.value)}
                    placeholder="User NetID"
                    aria-label="User NetID"
                    autoComplete="username"
                  />
                </div>

                <div className="login-input">
                  <Icon name="lock" size={21} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={operationsPassword}
                    onChange={(event) => setOperationsPassword(event.target.value)}
                    placeholder="Password"
                    aria-label="Password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <Icon name={showPassword ? 'eye' : 'eye-off'} size={19} />
                  </button>
                </div>

                {operationsError && (
                  <p className="login-error" role="alert">
                    <Icon name="x" size={16} /> {operationsError}
                  </p>
                )}

                <button type="submit" className="login-submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <><span className="spinner" /> Signing in…</>
                  ) : (
                    <>Sign In <Icon name="arrow" size={19} /></>
                  )}
                </button>

              </form>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
