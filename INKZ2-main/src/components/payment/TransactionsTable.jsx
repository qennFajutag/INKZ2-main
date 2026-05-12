import React from 'react'
import FinalPaymentControls from './FinalPaymentControls'
import PaymentStatus from './PaymentStatus'
import { resolveTransactionBookingStatus } from '@services/supabase/transactions.service'

function formatPeso(value) {
  const numeric = Number(value || 0)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(numeric) ? 0 : numeric)
}

function normalizeRelationRecord(value) {
  if (Array.isArray(value)) return value[0] || null
  return value || null
}

function resolveQuotedPrice(transaction) {
  return Number(
    transaction?.gateway_response?.quoted_price ??
      transaction?.booking_quote?.quoted_price ??
      0
  )
}

export default function TransactionsTable({
  rows = [],
  loading = false,
  actioningId = '',
  finalAmounts = {},
  onFinalAmountChange,
  onStatusChange,
}) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return <p className="text-sm text-white/50">No transactions yet.</p>
  }

  return (
    <div className="overflow-hidden rounded-[24px] border border-white/10 bg-[#111]">
      <div className="hidden grid-cols-[1.1fr_1fr_1fr_0.9fr_0.8fr_0.8fr_0.9fr_0.9fr] gap-4 border-b border-white/8 px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/35 lg:grid">
        <span>Client</span>
        <span>Artist</span>
        <span>Date & Time</span>
        <span>Total</span>
        <span>Deposit</span>
        <span>Remaining</span>
        <span>Method</span>
        <span>Status</span>
      </div>

      <div className="divide-y divide-white/8">
        {rows.map((transaction) => {
          const appointment = normalizeRelationRecord(transaction.appointments)
          const artist =
            normalizeRelationRecord(appointment?.artists) ||
            normalizeRelationRecord(transaction?.booking_quote?.artists)
          const quotedPrice = resolveQuotedPrice(transaction)
          const depositPaid = Number(transaction.amount || 0)
          const remainingBalance = Math.max(0, quotedPrice - depositPaid)
          const displayStatus = resolveTransactionBookingStatus(transaction)
          const finalAmountValue = finalAmounts[transaction.id] ?? String(remainingBalance || '')
          const canSettleFinalPayment = displayStatus === 'confirmed'

          return (
            <div key={transaction.id} className="px-5 py-4">
              <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr_1fr_0.9fr_0.8fr_0.8fr_0.9fr_0.9fr] lg:items-center">
                <div>
                  <p className="text-white">{transaction.clients?.name || 'Unknown client'}</p>
                  <p className="mt-1 text-xs text-white/40">{transaction.clients?.email || 'No email'}</p>
                </div>
                <p className="text-white/80">{artist?.name || 'Artist TBD'}</p>
                <p className="text-white/80">
                  {appointment?.date || transaction?.gateway_response?.preferred_date || 'Not set'}
                  <span className="block text-xs text-white/40">
                    {appointment?.time || transaction?.gateway_response?.preferred_time || 'No time'}
                  </span>
                </p>
                <p className="text-white">{formatPeso(quotedPrice)}</p>
                <p className="text-white">{formatPeso(depositPaid)}</p>
                <p className="text-white">{formatPeso(remainingBalance)}</p>
                <p className="text-white/80 uppercase">{transaction.payment_method || 'Not set'}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <PaymentStatus status={displayStatus} />
                </div>
              </div>

              <FinalPaymentControls
                transactionId={transaction.id}
                value={finalAmountValue}
                actioningId={actioningId}
                enabled={canSettleFinalPayment}
                onChange={(value) => onFinalAmountChange?.(transaction.id, value)}
                onMarkFullyPaid={() =>
                  onStatusChange?.(transaction, 'fully_paid', Number(finalAmountValue || 0))
                }
                onMarkNoShow={() => onStatusChange?.(transaction, 'no_show')}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
