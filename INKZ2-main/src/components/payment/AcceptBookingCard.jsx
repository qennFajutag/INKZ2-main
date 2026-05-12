import React from 'react'
import { Check, X } from 'lucide-react'
import PaymentStatus from './PaymentStatus'

function formatPeso(value) {
  const numeric = Number(value || 0)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(numeric) ? 0 : numeric)
}

export default function AcceptBookingCard({
  quote,
  paymentMethod = '',
  canAccept = false,
  actioning = false,
  onAccept,
  onReject,
}) {
  const quotedPrice = Number(quote?.quoted_price || 0)
  const depositAmount = Number(quote?.deposit_amount || 0)

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#67E8F9]">Pending Acceptance</p>
          <h2 className="mt-2 text-xl font-semibold text-white">Review paid deposit</h2>
        </div>
        {quote?.status === 'deposit_paid' ? <PaymentStatus status="deposit_paid" /> : null}
      </div>

      <div className="mt-5 grid gap-3 text-sm text-white/65 sm:grid-cols-2">
        <p>
          Client: <span className="text-white">{quote?.clients?.name || 'Unknown client'}</span>
        </p>
        <p>
          Artist: <span className="text-white">{quote?.artists?.name || 'Artist TBD'}</span>
        </p>
        <p>
          Date: <span className="text-white">{quote?.preferred_date || 'Flexible'}</span>
        </p>
        <p>
          Total quoted price: <span className="text-white">{formatPeso(quotedPrice)}</span>
        </p>
        <p>
          Deposit paid: <span className="text-white">{formatPeso(depositAmount)}</span>
        </p>
        <p>
          Payment method: <span className="text-white">{paymentMethod || 'Not paid yet'}</span>
        </p>
      </div>

      {!canAccept ? (
        <div className="mt-5 rounded-lg border border-cyan-400/20 bg-cyan-950/20 px-4 py-3 text-sm text-cyan-50/80">
          Accept Booking is unlocked only after the client completes the deposit payment.
        </div>
      ) : (
        <div className="mt-5 rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-100/85">
          Deposit Paid. Manager can now accept the booking and create the appointment.
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={actioning || !canAccept}
          onClick={onAccept}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check className="h-4 w-4" />
          Accept Booking
        </button>
        <button
          type="button"
          disabled={actioning}
          onClick={onReject}
          className="inline-flex items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-600 disabled:opacity-60"
        >
          <X className="h-4 w-4" />
          Reject
        </button>
      </div>
    </div>
  )
}
