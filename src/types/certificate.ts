export interface CertificateStatus {
  issued: boolean
  issuedAt?: string
  issuedBy?: string
  received: boolean
  receivedAt?: string
  receivedBy?: string
  staffAcknowledged?: boolean
  staffAcknowledgedAt?: string
  staffAcknowledgedBy?: string
}

export type CertificateStatusMap = Record<string, CertificateStatus>
