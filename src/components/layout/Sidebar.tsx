import { useState } from 'react'
import { useSelector } from 'react-redux'
import type { RootState } from '../../store'
import type { BackendNavigationItem, PageId } from '../../config/navigation'
import { STUDENT } from '../../config/student'
import type { Student } from '../../types/registration'
import { Icon } from '../ui/Icon'

interface SidebarProps {
  items: BackendNavigationItem[]
  lockReason: (page: PageId) => string | undefined
  activePage: PageId
  isOpen: boolean
  isCollapsed: boolean
  student?: Student
  onClose: () => void
  onToggleCollapse: () => void
  onNavigate: (page: PageId) => void
  onLogout: () => void
  guestLabel: string | null
}

export function Sidebar({ items, lockReason, activePage, isOpen, isCollapsed, student = STUDENT, onClose, onToggleCollapse, onNavigate, onLogout, guestLabel }: SidebarProps) {
  const [profileOpen, setProfileOpen] = useState(false)
  const loginUserRefId = useSelector((state: RootState) => state.auth.loginResponse?.studentInfo.userDetails.userRefId)
  const userRefId = loginUserRefId ?? student.userRefId ?? '-'

  const logout = () => {
    setProfileOpen(false)
    onLogout()
  }

  const initials = student.name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return <>
    <button className={`sidebar-scrim ${isOpen ? 'visible' : ''}`} aria-label="Close navigation" onClick={onClose} />
    <aside className={`sidebar ${isOpen ? 'open' : ''} ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><img src={import.meta.env.BASE_URL + 'campus-trust-logo.png'} alt="Campus Trust" /></div>
        <div className="brand-copy">
          <strong>Campus<span className="brand-highlight">Trust</span></strong>
          <small className="brand-subtitle">Convocation</small>
        </div>
      </div>
      <button
        type="button"
        className="sidebar-collapse-button"
        onClick={() => {
          setProfileOpen(false)
          onToggleCollapse()
        }}
        aria-label={isCollapsed ? 'Expand navigation' : 'Collapse navigation'}
        title={isCollapsed ? 'Expand navigation' : 'Collapse navigation'}
      >
        <Icon name="chevron" size={16} />
      </button>
      <nav className="main-nav" aria-label="Main navigation" tabIndex={0}>
        {/* <p className="nav-label">MAIN MENU</p> */}
        {items.map((item) => {
          const label = item.page === 'Guest Addition' ? guestLabel : item.label
          if (!label) return null
          const reason = lockReason(item.page)
          return (
            <button
              key={item.path}
              className={activePage === item.page ? 'active' : ''}
              disabled={Boolean(reason)}
              onClick={() => onNavigate(item.page)}
              title={reason ? `${reason} to access ${label}` : isCollapsed ? label : undefined}
            >
              <Icon name={reason ? 'lock' : item.icon} /><span>{label}</span>
            </button>
          )
        })}
      </nav>
      <div className="sidebar-footer">
        {profileOpen && <div className="profile-popup" role="dialog" aria-label="Student profile">
          <div className="profile-popup-heading">
            <span>Student profile</span>
            <button type="button" onClick={() => setProfileOpen(false)} aria-label="Close profile"><Icon name="x" size={16} /></button>
          </div>
          <div className="profile-popup-user">
            <div className="avatar">{student.photoUrl ? <img src={student.photoUrl} alt={student.name} /> : initials}</div>
            <div><strong>{student.name}</strong><span>{userRefId}</span></div>
          </div>
          <div className="profile-popup-detail"><span>Programme</span><strong>{student.degree} — {student.program}</strong></div>
          <button type="button" className="profile-signout" onClick={logout}><Icon name="logout" size={17} /><span>Sign out</span></button>
        </div>}
        <button type="button" className="student-card profile-trigger" title={student.name} onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen} aria-haspopup="dialog">
          <div className="avatar">{student.photoUrl ? <img src={student.photoUrl} alt={student.name} /> : initials}</div><div><strong>{student.name}</strong><span>{userRefId}</span></div><Icon name="chevron" size={17} />
        </button>
      </div>
    </aside>
  </>
}
