import React from 'react'
import { CheckCircle2 } from 'lucide-react'
import DepositSummary from './DepositSummary'
import PaymentOptions from './PaymentOptions'

function formatPeso(value) {
  const numeric = Number(value || 0)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(numeric) ? 0 : numeric)
}

export default function DepositPaymentScreen({
  quote,
  artistName,
  appointmentDate,
  appointmentTime,
  paymentMethod,
  onPaymentMethodChange,
  onConfirmPayment,
  submitting = false,
  successData = null,
  error = '',
  onViewHistory,
  onViewQuotes,
}) {
  const totalPrice = Number(quote?.quoted_price || 0)
  const depositAmount = Number(quote?.deposit_amount || 0)
  const remainingBalance = Math.max(0, totalPrice - depositAmount)

  if (successData) {
    return (
      <section className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-[28px] border border-emerald-500/25 bg-[#111] p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-300">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-5 font-serif text-4xl text-white">Deposit received</h1>
          <p className="mt-3 text-white/55">
            Your booking is pending manager approval. The remaining balance of{' '}
            <span className="text-white">{formatPeso(successData.remainingBalance)}</span> is still due on the day of your appointment once the booking is confirmed.
          </p>
        </div>

        <DepositSummary
          artistName={successData.artistName}
          appointmentDate={successData.date}
          appointmentTime={successData.time}
          totalPrice={successData.totalPrice}
          depositAmount={successData.depositAmount}
          remainingBalance={successData.remainingBalance}
        />

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onViewHistory}
            className="ink-button-animated inline-flex min-h-[52px] flex-1 items-center justify-center rounded-[18px] bg-[#C1121F] px-6 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#d81c2a]"
          >
            View Booking History
          </button>
          <button
            type="button"
            onClick={onViewQuotes}
            className="ink-button-animated inline-flex min-h-[52px] flex-1 items-center justify-center rounded-[18px] border border-white/15 bg-transparent px-6 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:border-[#C1121F]/50 hover:bg-[#C1121F]/10"
          >
            Back to Quotes
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto grid max-w-6xl gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-6">
        <div className="rounded-[28px] border border-white/10 bg-[#111] p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
            Deposit Payment
          </p>
          <h1 className="mt-3 font-serif text-4xl text-white">Lock in your appointment</h1>
          <p className="mt-3 max-w-2xl text-white/55">
            Pay the required deposit for your quoted tattoo session. Your booking stays pending until the manager reviews the deposit and accepts the appointment.
          </p>
        </div>

        <DepositSummary
          artistName={artistName}
          appointmentDate={appointmentDate}
          appointmentTime={appointmentTime}
          totalPrice={totalPrice}
          depositAmount={depositAmount}
          remainingBalance={remainingBalance}
        />
      </div>

      <div className="space-y-6">
        <PaymentOptions value={paymentMethod} onChange={onPaymentMethodChange} />

        <div className="rounded-[24px] border border-white/10 bg-[#111] p-6">
          {error ? (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-3 text-sm text-red-100/85">
              {error}
            </div>
          ) : null}

          <button
            type="button"
            disabled={!paymentMethod || submitting}
            onClick={onConfirmPayment}
            className="ink-button-animated inline-flex min-h-[54px] w-full items-center justify-center rounded-[18px] bg-[#C1121F] px-6 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#d81c2a] disabled:cursor-not-allowed disabled:bg-[#5e2024] disabled:text-white/55"
          >
            {submitting ? 'Recording deposit...' : 'Pay Deposit'}
          </button>

          <p className="mt-4 text-xs leading-6 text-white/40">
            This is a simulated deposit step only. No real payment gateway is called here, and no appointment is created until the manager approves the paid deposit.
          </p>
        </div>
      </div>
    </section>
  )
}
