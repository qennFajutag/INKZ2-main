import React from 'react'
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

function resolveTotalPrice(transaction) {
  return Number(
    transaction?.gateway_response?.quoted_price ??
      transaction?.booking_quote?.quoted_price ??
      0
  )
}

function resolveQuoteId(transaction) {
  return (
    transaction?.gateway_response?.quote_id ||
    transaction?.booking_quote?.id ||
    null
  )
}

function resolveHistoryRows({ quotes = [], transactions = [] }) {
  const transactionQuoteIds = new Set(
    transactions.map((transaction) => resolveQuoteId(transaction)).filter(Boolean)
  )

  const transactionRows = transactions.map((transaction) => {
    const appointment = normalizeRelationRecord(transaction.appointments)
    const artist =
      normalizeRelationRecord(appointment?.artists) ||
      normalizeRelationRecord(transaction?.booking_quote?.artists)
    const totalPrice = resolveTotalPrice(transaction)
    const depositPaid = Number(transaction.amount || 0)
    const displayStatus = resolveTransactionBookingStatus(transaction)
    const remaining =
      displayStatus === 'fully_paid' ? 0 : Math.max(0, totalPrice - depositPaid)

    return {
      id: `transaction-${transaction.id}`,
      date:
        appointment?.date ||
        transaction?.gateway_response?.preferred_date ||
        transaction.created_at?.slice?.(0, 10) ||
        'No date',
      artistName: artist?.name || 'Artist TBD',
      totalPrice,
      depositPaid,
      remaining,
      status: displayStatus,
      sortDate: transaction.created_at || '',
    }
  })

  const pendingQuoteRows = quotes
    .filter(
      (quote) =>
        !transactionQuoteIds.has(quote.id) &&
        ['pending', 'quoted'].includes(String(quote.status || ''))
    )
    .map((quote) => {
      const totalPrice = Number(quote.quoted_price || 0)
      const depositPaid = Number(quote.deposit_amount || 0)
      return {
        id: `quote-${quote.id}`,
        date: quote.preferred_date || quote.created_at?.slice?.(0, 10) || 'No date',
        artistName: normalizeRelationRecord(quote?.artists)?.name || 'Artist TBD',
        totalPrice,
        depositPaid,
        remaining: Math.max(0, totalPrice - depositPaid),
        status: 'pending_quote',
        sortDate: quote.created_at || '',
      }
    })

  return [...transactionRows, ...pendingQuoteRows].sort((a, b) =>
    String(b.sortDate || '').localeCompare(String(a.sortDate || ''))
  )
}

export default function PaymentHistory({
  quotes = [],
  transactions = [],
  loading = false,
  error = '',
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

  if (error) {
    return <p className="text-sm text-red-200/80">{error}</p>
  }

  const rows = resolveHistoryRows({ quotes, transactions })

  if (rows.length === 0) {
    return <p className="text-sm text-white/50">No payment activity yet.</p>
  }

  return (
    <>
      <div className="hidden overflow-hidden rounded-[24px] border border-white/10 bg-[#111] lg:block">
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_0.9fr] gap-4 border-b border-white/8 px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/35">
          <span>Date</span>
          <span>Artist</span>
          <span>Total Price</span>
          <span>Deposit Paid</span>
          <span>Balance</span>
          <span>Status</span>
        </div>
        <div className="divide-y divide-white/8">
          {rows.map((row) => (
            <div key={row.id} className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_0.9fr] gap-4 px-5 py-4 lg:items-center">
              <p className="text-white/80">{row.date}</p>
              <p className="text-white">{row.artistName}</p>
              <p className="text-white">{formatPeso(row.totalPrice)}</p>
              <p className="text-white">{formatPeso(row.depositPaid)}</p>
              <p className="text-white">{formatPeso(row.remaining)}</p>
              <div>
                <PaymentStatus status={row.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 lg:hidden">
        {rows.map((row) => (
          <article key={row.id} className="rounded-2xl border border-white/10 bg-[#111] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-white/45">{row.date}</p>
                <p className="mt-1 text-lg text-white">{row.artistName}</p>
              </div>
              <PaymentStatus status={row.status} />
            </div>

            <div className="mt-4 grid gap-3 text-sm text-white/65 sm:grid-cols-3">
              <p>Total: <span className="text-white">{formatPeso(row.totalPrice)}</span></p>
              <p>Deposit: <span className="text-white">{formatPeso(row.depositPaid)}</span></p>
              <p>Balance: <span className="text-white">{formatPeso(row.remaining)}</span></p>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
