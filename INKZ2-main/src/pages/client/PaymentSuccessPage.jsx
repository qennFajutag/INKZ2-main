import React from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@utils/constants'

export default function PaymentSuccessPage() {
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-[28px] border border-emerald-500/25 bg-[#111] p-8 text-center">
        <h1 className="font-serif text-4xl text-white">Payment successful</h1>
        <p className="mt-3 text-white/55">
          Your deposit has been recorded and your booking can now move forward.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          to={ROUTES.HISTORY}
          className="ink-button-animated inline-flex min-h-[52px] flex-1 items-center justify-center rounded-[18px] bg-[#C1121F] px-6 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#d81c2a]"
        >
          View Booking History
        </Link>
        <Link
          to={ROUTES.QUOTES}
          className="ink-button-animated inline-flex min-h-[52px] flex-1 items-center justify-center rounded-[18px] border border-white/15 bg-transparent px-6 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:border-[#C1121F]/50 hover:bg-[#C1121F]/10"
        >
          Back to Quotes
        </Link>
      </div>
    </section>
  )
}
