import { useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { CONVOCATION_DATE } from '../config/ceremony'
import { REGISTRATION_AMOUNT } from '../config/student'
import type { StudentStatus } from '../services/auth'
import type { PaymentReceipt } from '../types/registration'
import type { AppDispatch, RootState } from './index'
import { paymentRecorded } from './auth'

function readReceipt(key: string): PaymentReceipt | null {
  try {
    const receipt = JSON.parse(localStorage.getItem(key) ?? 'null') as PaymentReceipt | null
    if (typeof receipt?.paymentId !== 'string' || !receipt.paymentId.trim()
      || !Number.isFinite(receipt.amount) || receipt.amount <= 0
      || !receipt.paidAt || !Number.isFinite(Date.parse(receipt.paidAt))) return null
    return receipt
  } catch {
    return null
  }
}

function paymentTime(completedAt?: string | null) {
  const value = completedAt?.trim()
  if (!value) return undefined
  // Campus timestamps without an explicit offset are in India Standard Time.
  const timestamp = /T\d\d:\d\d(?::\d\d(?:\.\d+)?)?$/.test(value) ? `${value}+05:30` : value
  return Number.isFinite(Date.parse(timestamp)) ? timestamp : undefined
}

export function usePaymentReceipt(studentId?: number, completedPayment?: StudentStatus) {
  const dispatch = useDispatch<AppDispatch>()
  const sessionPayment = useSelector((state: RootState) => state.auth.sessionPayment)
  const key = studentId ? `convocation-test-payment-${CONVOCATION_DATE}-${studentId}` : null
  const receipt = useMemo(() => {
    if (!key) return null
    // Only a checkout completed during this login can unlock access without status 24.
    if (!completedPayment) return sessionPayment ?? null
    const saved = readReceipt(key)
    return {
      amount: saved?.amount ?? REGISTRATION_AMOUNT,
      paidAt: paymentTime(completedPayment.completedAt) ?? saved?.paidAt,
      paymentId: saved?.paymentId,
    }
  }, [key, sessionPayment, completedPayment])

  const recordPayment = (paymentId: string) => {
    if (!studentId || !key || receipt || !paymentId.trim()) return
    const payment = { paymentId, amount: REGISTRATION_AMOUNT, paidAt: new Date().toISOString() }
    dispatch(paymentRecorded({ studentId, receipt: payment }))
    try {
      localStorage.setItem(key, JSON.stringify(payment))
    } catch {
      // The current session already has the receipt.
    }
  }

  return { receipt, recordPayment }
}
