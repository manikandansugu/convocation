import type { IconName } from '../components/ui/Icon'

export type PageId =
  | 'Instructions'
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

export const navigationItems: NavigationItem[] = [
  { label: 'Instructions', icon: 'file' },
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
