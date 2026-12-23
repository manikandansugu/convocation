import { useState, type FormEvent } from 'react'
import { Icon } from '../components/ui/Icon'
import { GRADUATION_REGALIA_AMOUNT, REGISTRATION_AMOUNT } from '../config/student'
import { processRazorpayPayment, type PaymentMethod } from '../services/razorpay'
import type { PaymentReceipt, Student } from '../types/registration'

interface PaymentPageProps {
  student: Student
  receipt: PaymentReceipt | null
  passRequest?: { pending: boolean; error?: string }
  continueLabel: string
  onContinue: () => void
  onBack: () => void
  onSuccess: (paymentId: string) => void
}

export function PaymentPage({ student, receipt, passRequest, continueLabel, onContinue, onBack, onSuccess }: PaymentPageProps) {
  const [method, setMethod] = useState<PaymentMethod>('upi')
  const [isProcessing, setIsProcessing] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const registrationNo = student.registrationId || student.registerNumber

  if (receipt) {
    const paidAt = receipt.paidAt ? new Date(receipt.paidAt) : null
    const timeZone = 'Asia/Kolkata'
    const date = paidAt?.toLocaleDateString('en-GB', { timeZone }).replaceAll('/', '-')
    const time = paidAt?.toLocaleTimeString('en-US', { timeZone, hour: '2-digit', minute: '2-digit' })

    return (
      <div className="page payment-page">
        <article className="panel payment-receipt" aria-label="Payment receipt">
          <header>
            <span className="receipt-check"><Icon name="check" size={26}/></span>
            <h2>Payment successful</h2>
            <strong>₹{receipt.amount.toLocaleString('en-IN')}</strong>
            <span>Graduation Gown</span>
          </header>
          <dl>
            <div><dt>Student name</dt><dd>{student.name}</dd></div>
            <div><dt>Registration number</dt><dd>{registrationNo || '–'}</dd></div>
            <div><dt>Paid on</dt><dd>{paidAt ? <time dateTime={receipt.paidAt}>{date} · {time} IST</time> : '–'}</dd></div>
            <div><dt>Razorpay payment ID</dt><dd>{receipt.paymentId || '–'}</dd></div>
          </dl>
          <footer>
            {passRequest?.error && <p className="pass-request-error" role="alert">{passRequest.error}</p>}
            <button type="button" className="flow-primary" disabled={passRequest?.pending} onClick={onContinue}>
              {passRequest?.pending ? 'Preparing passes…' : continueLabel} <Icon name="arrow" size={18} />
            </button>
          </footer>
        </article>
      </div>
    )
  }

  const initials = student.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()

  const startPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isProcessing) return
    setPaymentError('')
    setIsProcessing(true)
    try {
      const response = await processRazorpayPayment(method)
      const paymentId = response.razorpay_payment_id?.trim()
      if (!paymentId) throw new Error('Razorpay did not return a payment ID. Please check your payment status.')
      onSuccess(paymentId)
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Payment could not be completed.')
      setIsProcessing(false)
    }
  }

  return (
    <div className="page payment-page prototype-page">
      <div className="five-step-progress"><span className="done"><Icon name="check" size={16}/></span><i className="done"/><span className="done"><Icon name="check" size={16}/></span><i className="done"/><span className="active">3</span><i/><span>4</span><i/><span>5</span></div>

      <div className="payment-layout">
        <form className="panel payment-card" onSubmit={startPayment}>
          <div className="payment-card-header"><div><p className="eyebrow">PAYMENT METHOD</p><h2>Choose how you want to pay</h2></div><span className="secure-payment">Secure payment</span></div>
          <div className="payment-methods">
            <button type="button" className={method === 'upi' ? 'selected' : ''} onClick={() => setMethod('upi')}><span><Icon name="phone"/></span><strong>UPI</strong><small>GPay, PhonePe, Paytm</small></button>
            <button type="button" className={method === 'card' ? 'selected' : ''} onClick={() => setMethod('card')}><span><Icon name="card"/></span><strong>Card</strong><small>Credit or debit card</small></button>
            <button type="button" className={method === 'bank' ? 'selected' : ''} onClick={() => setMethod('bank')}><span><Icon name="bank"/></span><strong>Net Banking</strong><small>All major banks</small></button>
          </div>

          <div className="payment-fields">
            <div className="razorpay-method-note">
              <span><Icon name={method === 'upi' ? 'phone' : method === 'card' ? 'card' : 'bank'} size={22}/></span>
              <div><strong>{method === 'upi' ? 'Pay with UPI' : method === 'card' ? 'Pay with card' : 'Pay with net banking'}</strong><small>Your payment details will be entered securely in Razorpay Checkout. You can change the method in the checkout window.</small></div>
            </div>
          </div>

          {paymentError && <p className="payment-error" role="alert">{paymentError}</p>}
          <div className="payment-actions"><button type="button" className="secondary-button" onClick={onBack} disabled={isProcessing}>Back</button><button className="pay-now-button" type="submit" disabled={isProcessing}>{isProcessing ? <><span className="spinner"/> Opening Razorpay…</> : <>Pay ₹{REGISTRATION_AMOUNT.toLocaleString('en-IN')} now <Icon name="arrow" size={18}/></>}</button></div>
        </form>

        <aside className="panel order-summary">
          <p className="eyebrow">ORDER SUMMARY</p><h2>Graduation Regalia</h2>
          <div className="student-summary"><div className="mini-avatar">{initials}</div><div><strong>{student.name}</strong><span>{registrationNo}</span></div></div>
          <dl><div><dt>Graduation Regalia</dt><dd>₹{GRADUATION_REGALIA_AMOUNT.toLocaleString('en-IN')}</dd></div></dl>
          <div className="order-total"><span>Total amount</span><strong>₹{REGISTRATION_AMOUNT.toLocaleString('en-IN')}</strong></div>
          <div className="refreshment-note"><strong>Note</strong><span>Please use this for refreshment.</span></div>
          <p className="payment-note"><Icon name="check" size={16}/> Razorpay test checkout is enabled for this frontend-only demonstration.</p>
        </aside>
      </div>
    </div>
  )
}
