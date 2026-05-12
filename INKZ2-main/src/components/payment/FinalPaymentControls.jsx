import React from 'react'

export default function FinalPaymentControls({
  transactionId,
  value,
  actioningId = '',
  enabled = false,
  onChange,
  onMarkFullyPaid,
  onMarkNoShow,
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-3">
      {enabled ? (
        <label className="min-w-[220px]">
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
            Final amount received
          </span>
          <input
            type="number"
            min="0"
            step="1"
            value={value}
            onChange={(event) => onChange?.(event.target.value)}
            className="ink-input w-full rounded-[16px] px-4 py-3 text-sm"
          />
        </label>
      ) : null}

      <button
        type="button"
        disabled={actioningId === transactionId || !enabled}
        onClick={onMarkFullyPaid}
        className="rounded-full border border-emerald-500/35 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-200 transition hover:bg-emerald-500/10 disabled:opacity-50"
      >
        {actioningId === transactionId ? 'Saving...' : 'Mark Fully Paid'}
      </button>
      <button
        type="button"
        disabled={actioningId === transactionId || !enabled}
        onClick={onMarkNoShow}
        className="rounded-full border border-red-500/35 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-red-200 transition hover:bg-red-500/10 disabled:opacity-50"
      >
        {actioningId === transactionId ? 'Saving...' : 'Mark No Show'}
      </button>
    </div>
  )
}
