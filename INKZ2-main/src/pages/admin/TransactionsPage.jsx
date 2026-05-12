import React from 'react'
import supabase from '@services/supabase'
import TransactionsTable from '@components/payment/TransactionsTable'
import {
  markTransactionBookingStatus,
  PAYMENT_STATUS,
  resolveTransactionBookingStatus,
} from '@services/supabase/transactions.service'

function formatPeso(value) {
  const numeric = Number(value || 0)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(numeric) ? 0 : numeric)
}

function resolveQuotedPrice(transaction) {
  return Number(
    transaction?.gateway_response?.quoted_price ??
      transaction?.booking_quote?.quoted_price ??
      0
  )
}

function extractBookingQuoteId(transaction) {
  const gatewayQuoteId = transaction?.gateway_response?.quote_id
  if (typeof gatewayQuoteId === 'string' && gatewayQuoteId.trim()) return gatewayQuoteId.trim()

  if (typeof transaction?.transaction_id !== 'string') return null
  const bookingMatch = transaction.transaction_id.match(/^booking-(.+)$/)
  return bookingMatch?.[1] || null
}

const TRANSACTIONS_CACHE_TTL_MS = 60_000
let transactionsPageCache = null

export default function TransactionsPage() {
  const [rows, setRows] = React.useState([])
  const [finalAmounts, setFinalAmounts] = React.useState({})
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [notice, setNotice] = React.useState({ type: '', message: '' })
  const [actioningId, setActioningId] = React.useState('')

  const loadTransactions = React.useCallback(() => {
    const hasCachedRows = !!transactionsPageCache
    const cacheIsFresh =
      hasCachedRows && Date.now() - transactionsPageCache.timestamp < TRANSACTIONS_CACHE_TTL_MS

    if (cacheIsFresh) {
      setRows(transactionsPageCache.rows)
      setFinalAmounts(transactionsPageCache.finalAmounts)
      setError('')
      setLoading(false)
    } else if (!hasCachedRows) {
      setLoading(true)
      setError('')
    }

    supabase
      .from('transactions')
      .select(
        'id, client_id, appointment_id, amount, payment_method, status, transaction_id, gateway_response, created_at, clients(name, email), appointments(id, date, time, status, artists(name, specialty))'
      )
      .order('created_at', { ascending: false })
      .limit(150)
      .then(async ({ data, error: queryError }) => {
        if (queryError) {
          throw queryError
        }

        const baseRows = data || []
        const bookingQuoteIds = [...new Set(baseRows.map(extractBookingQuoteId).filter(Boolean))]
        let bookingQuoteMap = new Map()

        if (bookingQuoteIds.length > 0) {
          const { data: bookingQuotes, error: bookingQuotesError } = await supabase
            .from('quotes')
            .select('id, quoted_price, artists(name, specialty)')
            .in('id', bookingQuoteIds)

          if (bookingQuotesError) {
            throw bookingQuotesError
          }

          bookingQuoteMap = new Map((bookingQuotes || []).map((quote) => [quote.id, quote]))
        }

        const nextRows = baseRows.map((row) => ({
          ...row,
          booking_quote: bookingQuoteMap.get(extractBookingQuoteId(row)) || null,
        }))

        const nextFinalAmounts = nextRows.reduce((acc, row) => {
            const quotedPrice = resolveQuotedPrice(row)
            const depositPaid = Number(row.amount || 0)
            const remainingBalance = Math.max(0, quotedPrice - depositPaid)
            acc[row.id] = String(row?.gateway_response?.final_payment_amount ?? remainingBalance)
            return acc
          }, {})

        transactionsPageCache = {
          timestamp: Date.now(),
          rows: nextRows,
          finalAmounts: nextFinalAmounts,
        }

        setRows(nextRows)
        setFinalAmounts(nextFinalAmounts)
      })
      .catch((e) => {
        setRows([])
        setError(e?.message || 'Failed to load transactions.')
      })
      .finally(() => setLoading(false))
  }, [])

  React.useEffect(() => {
    loadTransactions()
  }, [loadTransactions])

  const handleStatusChange = async (transaction, nextStatus, finalAmount) => {
    const confirmed = window.confirm(
      nextStatus === PAYMENT_STATUS.FULLY_PAID
        ? 'Mark this transaction as fully paid?'
        : 'Mark this transaction as no-show?'
    )
    if (!confirmed) return

    setActioningId(transaction.id)
    setNotice({ type: '', message: '' })

    try {
      if (nextStatus === PAYMENT_STATUS.FULLY_PAID) {
        const normalizedFinalAmount = Number(finalAmount)
        if (!Number.isFinite(normalizedFinalAmount) || normalizedFinalAmount <= 0) {
          throw new Error('Enter a valid final amount received before marking the booking as fully paid.')
        }
      }

      await markTransactionBookingStatus({
        transactionId: transaction.id,
        status: nextStatus,
        finalAmount,
      })

      setRows((current) =>
        current.map((row) =>
          row.id === transaction.id
            ? {
                ...row,
                status: row.status,
                gateway_response: {
                  ...(row.gateway_response || {}),
                  booking_status: nextStatus,
                  ...(nextStatus === PAYMENT_STATUS.FULLY_PAID
                    ? { final_payment_amount: Number(finalAmount || 0) }
                    : {}),
                },
              }
            : row
        )
      )

      setNotice({
        type: 'success',
        message:
          nextStatus === PAYMENT_STATUS.FULLY_PAID
            ? 'Transaction marked as fully paid.'
            : 'Transaction marked as no-show.',
      })
    } catch (e) {
      setNotice({
        type: 'error',
        message: e?.message || 'Failed to update transaction status.',
      })
    } finally {
      setActioningId('')
    }
  }

  const totalRevenue = rows.reduce((sum, row) => {
    if (resolveTransactionBookingStatus(row) !== PAYMENT_STATUS.FULLY_PAID) return sum
    return sum + resolveQuotedPrice(row)
  }, 0)

  const depositPaidCount = rows.filter(
    (row) => resolveTransactionBookingStatus(row) === PAYMENT_STATUS.CONFIRMED
  ).length
  const noShowCount = rows.filter(
    (row) => resolveTransactionBookingStatus(row) === PAYMENT_STATUS.NO_SHOW
  ).length

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-48 animate-pulse rounded-full bg-white/10" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/5"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
      </div>
    )
  }

  if (error) {
    return <p className="text-sm text-red-300">{error}</p>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Transactions</h1>
        <p className="mt-2 text-sm text-white/60">
          Review deposit collection, remaining balances, and final payment outcomes.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <article className="rounded-[24px] border border-white/10 bg-[#111] p-5">
          <p className="text-xs uppercase tracking-[0.14em] text-white/45">Total revenue</p>
          <p className="mt-4 font-serif text-3xl text-white">{formatPeso(totalRevenue)}</p>
          <p className="mt-2 text-sm text-white/45">Sum of all fully paid bookings.</p>
        </article>

        <article className="rounded-[24px] border border-white/10 bg-[#111] p-5">
          <p className="text-xs uppercase tracking-[0.14em] text-white/45">Confirmed bookings</p>
          <p className="mt-4 font-serif text-3xl text-white">{depositPaidCount}</p>
          <p className="mt-2 text-sm text-white/45">
            Appointments waiting for final balance settlement.
          </p>
        </article>

        <article className="rounded-[24px] border border-white/10 bg-[#111] p-5">
          <p className="text-xs uppercase tracking-[0.14em] text-white/45">Flagged no-show</p>
          <p className="mt-4 font-serif text-3xl text-white">{noShowCount}</p>
          <p className="mt-2 text-sm text-white/45">
            Attendance issues captured by the studio.
          </p>
        </article>
      </div>

      {notice.message ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-100/85'
              : 'border-red-500/30 bg-red-950/20 text-red-100/85'
          }`}
        >
          {notice.message}
        </div>
      ) : null}

      <TransactionsTable
        rows={rows}
        loading={loading}
        actioningId={actioningId}
        finalAmounts={finalAmounts}
        onFinalAmountChange={(transactionId, value) =>
          setFinalAmounts((current) => ({
            ...current,
            [transactionId]: value,
          }))
        }
        onStatusChange={handleStatusChange}
      />
    </div>
  )
}
