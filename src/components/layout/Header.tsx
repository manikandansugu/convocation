import { CONVOCATION_NAME } from '../../config/ceremony'
import type { PageId } from '../../config/navigation'
import { Icon, type IconName } from '../ui/Icon'

function formatHeaderLabel(label: string) {
  return label.replace(/\b[a-z]+\b/gi, (word) =>
    /^(SRM|SRMIST|ID)$/i.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1).toLowerCase(),
  )
}

export interface HeaderProps {
  hideStatus?: boolean
  activePage: PageId
  onOpenNavigation: () => void
  title?: string
  subtitle?: string
  eyebrow?: string
  icon?: IconName
  action?: {
    label: string
    icon: IconName
    onClick: () => void
  }
  status?: {
    label: string
    icon?: IconName
    tone?: 'success' | 'info' | 'neutral'
  }
}

export function Header({ activePage, onOpenNavigation, title, subtitle, eyebrow, icon, action, status, hideStatus = false }: HeaderProps) {
  const detailed = Boolean(subtitle || eyebrow || icon)

  return <header className={`topbar ${detailed ? 'topbar-detailed' : ''}`}>
    <button className="mobile-menu" onClick={onOpenNavigation} aria-label="Open navigation"><Icon name="menu" /></button>
    <div className="topbar-page-heading">
      {icon && <span className="topbar-page-icon"><Icon name={icon} size={22} /></span>}
      <div>
        {eyebrow && <p>{formatHeaderLabel(eyebrow)}</p>}
        <div className="topbar-title">{title || activePage}</div>
        {subtitle && <span>{subtitle}</span>}
      </div>
    </div>
    {(!hideStatus || action) && <div className="topbar-actions">
      {action ? (
        <button type="button" className="topbar-primary-action" onClick={action.onClick}>
          <Icon name={action.icon} size={16} /> {action.label}
        </button>
      ) : status ? (
        <span className={`topbar-success-status ${status.tone || 'success'}`}>
          {status.icon && <Icon name={status.icon} size={15} />} {status.label}
        </span>
      ) : (
        <div className="status-pill"><span /> {CONVOCATION_NAME}</div>
      )}
    </div>}
  </header>
}
