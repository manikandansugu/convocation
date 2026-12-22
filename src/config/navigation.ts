import type { IconName } from '../components/ui/Icon'
import type { LoginUserAccess } from '../services/auth'

export type PageId =
  | 'Instructions'
  | 'Venue'
  | 'Notifications'
  | 'Queries & Support'
  | 'Seating'
  | 'Seating Layout'
  | 'Map'
  | 'Student Information'
  | 'Graduation Kit Status'
  | 'ID Verification'
  | 'Face Verification Result'
  | 'Face Verification Consent'
  | 'Payment'
  | 'Guest Addition'
  | 'Convocation Pass'
  | 'Photo Gallery'

export interface NavigationItem {
  label: PageId
  icon: IconName
}

export const pageRoutes: Record<PageId, string> = {
  Instructions: '/instructions',
  Venue: import.meta.env.BASE_URL.endsWith('/convocation/') ? '/venue' : '/convocation/venue',
  Notifications: '/notifications',
  'Queries & Support': '/queries',
  Seating: '/seating',
  'Seating Layout': '/seating',
  Map: '/map',
  'Student Information': '/student-information',
  'Graduation Kit Status': '/graduation-kit-status',
  'ID Verification': '/identity-verification',
  'Face Verification Result': '/face-verification-result',
  'Face Verification Consent': '/face-verification-consent',
  Payment: '/payment',
  'Guest Addition': '/guest-addition',
  'Convocation Pass': '/convocation-pass',
  'Photo Gallery': '/photo-gallery',
}

const venueItem = { label: 'Venue', icon: 'location' } as const

export const navigationItems: NavigationItem[] = [
  { label: 'Instructions', icon: 'file' },
  venueItem,
  { label: 'Notifications', icon: 'bell' },
  { label: 'Student Information', icon: 'user' },
  { label: 'Graduation Kit Status', icon: 'tag' },
  { label: 'Payment', icon: 'wallet' },
  { label: 'Guest Addition', icon: 'user' },
  { label: 'Convocation Pass', icon: 'ticket' },
  { label: 'Photo Gallery', icon: 'camera' },
  { label: 'Seating', icon: 'grid' },
  { label: 'Map', icon: 'map' },
  { label: 'Queries & Support', icon: 'help' },
]

export interface BackendNavigationItem {
  page: PageId
  label: string
  path: string
  icon: IconName
}

const studentScreens: Record<string, PageId> = {
  STU001: 'Instructions', STU002: 'Notifications', STU003: 'Student Information',
  STU004: 'Graduation Kit Status', STU005: 'Payment', STU006: 'Guest Addition',
  STU007: 'Convocation Pass', STU009: 'Seating', STU010: 'Queries & Support',
}

export function getBackendNavigation(access: LoginUserAccess[] | undefined, basePath = '/'): BackendNavigationItem[] {
  const screens = (access ?? []).flatMap((role) => role.screens ?? [])
    .map((screen, index) => ({ screen, index }))
    .sort((a, b) => (a.screen.displayOrder ?? a.index) - (b.screen.displayOrder ?? b.index))
  const items: BackendNavigationItem[] = []
  const base = `/${basePath.replace(/^\/+|\/+$/g, '')}`
  for (const { screen } of screens) {
    const rawPath = screen.screenPath?.trim()
    const label = screen.screenName?.trim()
    if (!rawPath || !label || rawPath.startsWith('//') || /[:?#\\]/.test(rawPath)) continue
    let path = `/${rawPath.replace(/^\/+|\/+$/g, '')}`
    // Menu paths can include either the full Pages path or just the app directory.
    if (base !== '/' && path.startsWith(`${base}/`)) path = path.slice(base.length)
    else if (base.endsWith('/convocation') && path.startsWith('/convocation/')) path = path.slice('/convocation'.length)
    const page = studentScreens[screen.screenCode ?? '']
      ?? navigationItems.find((item) => item.label.toLowerCase() === label.toLowerCase())?.label
      ?? (Object.keys(pageRoutes) as PageId[]).find((key) => path === pageRoutes[key] || path.endsWith(`/convocation${pageRoutes[key]}`))
    if (!page || items.some((item) => item.path === path || item.page === page)) continue
    items.push({ page, label, path, icon: navigationItems.find((item) => item.label === page)?.icon ?? 'file' })
  }
  // Keep Venue beside Instructions until it is included in the student menu.
  const instructionsIndex = items.findIndex((item) => item.page === 'Instructions')
  if (instructionsIndex >= 0 && !items.some((item) => item.page === 'Venue' || item.path === pageRoutes.Venue)) {
    items.splice(instructionsIndex + 1, 0, { ...venueItem, page: 'Venue', path: pageRoutes.Venue })
  }
  return items
}
