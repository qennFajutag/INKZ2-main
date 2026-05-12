import React from 'react'

function formatPeso(value) {
  const numeric = Number(value || 0)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(numeric) ? 0 : numeric)
}

export default function PricingPanel({
  pricing,
  onPricingChange,
  onSendQuote,
  locked = false,
  loading = false,
}) {
  const quotedTotal = Number(pricing?.quoted_price || 0)
  const depositAmount = Number(pricing?.deposit_amount || 0)
  const remainingBalance = Math.max(0, quotedTotal - depositAmount)

  return (
    <div className="rounded-2xl border border-[#8FC9E6]/10 bg-[#0B111B] p-5">
      <div className="mb-5">
        <p className="text-xs uppercase tracking-[0.18em] text-[#67E8F9]">Pricing Panel</p>
        <h2 className="mt-2 text-xl font-semibold text-white">Set quote and deposit</h2>
        <p className="mt-2 text-sm text-white/55">
          A client cannot proceed to payment until both pricing fields are set and the quote is sent.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="quoted_price"
            className="mb-2 block text-xs uppercase tracking-[0.18em] text-white/45"
          >
            Total Quoted Price (PHP)
          </label>
          <input
            id="quoted_price"
            name="quoted_price"
            type="number"
            min="1"
            step="1"
            value={pricing?.quoted_price ?? ''}
            onChange={onPricingChange}
            disabled={locked || loading}
            className="ink-input w-full rounded-[18px] px-4 py-3 disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="2500"
          />
        </div>

        <div>
          <label
            htmlFor="deposit_amount"
            className="mb-2 block text-xs uppercase tracking-[0.18em] text-white/45"
          >
            Deposit Amount (PHP)
          </label>
          <input
            id="deposit_amount"
            name="deposit_amount"
            type="number"
            min="1"
            step="1"
            value={pricing?.deposit_amount ?? ''}
            onChange={onPricingChange}
            disabled={locked || loading}
            className="ink-input w-full rounded-[18px] px-4 py-3 disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="500"
          />
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-[#8FC9E6]/10 bg-white/[0.02] px-4 py-4">
        <p className="text-xs uppercase tracking-[0.18em] text-white/45">Remaining Balance</p>
        <p className="mt-2 text-lg font-semibold text-white">{formatPeso(remainingBalance)}</p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={locked || loading}
          onClick={onSendQuote}
          className="ink-button-animated inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/42 bg-[#00D7F2] px-5 py-3 text-sm font-medium text-[#061018] transition hover:bg-[#18F0FF] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Send Quote to Client'}
        </button>
        {locked ? (
          <span className="text-xs uppercase tracking-[0.12em] text-white/40">
            Pricing locked after deposit payment or booking decision
          </span>
        ) : null}
      </div>
    </div>
  )
}
