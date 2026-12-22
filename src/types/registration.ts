export interface Guest {
  mobile?: string
  photoPreview?: string
  convocGuestId?: number
  name: string
  relationship: string
  aadhaarNumber: string
}

export interface GuestFiles {
  photo?: File
  front?: File
  back?: File
}

export interface PaymentReceipt {
  paymentId?: string
  amount: number
  paidAt?: string
}

export interface Student {
  userRefId?: number | string | null
  registrationId?: string
  academicYear?: string
  name: string
  registerNumber: string
  netId?: string
  department: string
  degree: string
  program?: string
  graduationYear: string
  email: string
  personalEmail?: string
  mobile: string
  postalAddress: string
  communicationAddress: string
  seatNumber?: string
  venue?: string
  kitCounter?: string
  parkingVenue?: string
  lunchVenue?: string
  graduationDate?: string
  attendanceMode?: 'in_person' | 'in_absentia'
  coeApproved?: boolean
  photoUrl?: string
}

export interface COEStudent {
  netId: string
  registerNumber: string
  name: string
  degree: string
  program: string
  department: string
  graduationYear: string
  email: string
  personalEmail?: string
  mobile: string
  coeApproved: boolean
  attendanceMode: 'in_person' | 'in_absentia' | 'pending'
  dodeLinkSent: boolean
}
