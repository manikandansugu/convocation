import { useEffect, useMemo, useState } from 'react'
import { CONVOCATION_DATE } from '../config/ceremony'
import { REGISTRATION_AMOUNT } from '../config/student'

export interface PaymentReceipt {
  paymentId: string
  amount: number
  paidAt: string
}

function readReceipt(key: string): PaymentReceipt | null {
  try {
    const receipt = JSON.parse(localStorage.getItem(key) ?? 'null') as PaymentReceipt | null
    if (typeof receipt?.paymentId !== 'string' || !receipt.paymentId.trim()
      || !Number.isFinite(receipt.amount) || receipt.amount <= 0
      || !Number.isFinite(Date.parse(receipt.paidAt))) return null
    return receipt
  } catch {
    return null
  }
}

// This test receipt controls UI navigation only. The server must authorize guest and pass requests.
export function usePaymentReceipt(studentId?: number) {
  const key = studentId ? `convocation-test-payment-${CONVOCATION_DATE}-${studentId}` : null
  const [latest, setLatest] = useState<{ key: string; receipt: PaymentReceipt | null }>()
  const receipt = useMemo(() => {
    if (!key) return null
    return latest?.key === key ? latest.receipt : readReceipt(key)
  }, [key, latest])

  useEffect(() => {
    if (!key) return
    const syncReceipt = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setLatest({ key, receipt: readReceipt(key) })
    }
    window.addEventListener('storage', syncReceipt)
    return () => window.removeEventListener('storage', syncReceipt)
  }, [key])

  const recordPayment = (paymentId: string) => {
    if (!key) return
    const receipt = { paymentId, amount: REGISTRATION_AMOUNT, paidAt: new Date().toISOString() }
    setLatest({ key, receipt })
    try {
      localStorage.setItem(key, JSON.stringify(receipt))
    } catch {
      // Keep the receipt available during navigation even when storage is unavailable.
    }
  }

  return { receipt, recordPayment }
}
