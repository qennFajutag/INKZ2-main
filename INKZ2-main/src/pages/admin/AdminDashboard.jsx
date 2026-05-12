import React from 'react'
import { Link } from 'react-router-dom'
import { Activity, CalendarDays, Check, FileText, Users, X } from 'lucide-react'
import { ROUTES } from '@utils/constants'
import supabase from '@services/supabase'
import { updateQuoteStatus } from '@services/supabase/quotes.service'
import { resolveTransactionBookingStatus } from '@services/supabase/transactions.service'
import { withStorageImageWidth } from '@utils/artistImages'

function normalizeManagerBookingStatus(quote, transaction) {
  const transactionStatus = resolveTransactionBookingStatus(transaction)

  if (quote?.appointment_id) return 'confirmed'
  if (quote?.status === 'deposit_paid') return 'deposit_paid'
  if (quote?.status === 'confirmed') return 'confirmed'
  if (quote?.status === 'accepted' && transactionStatus === 'deposit_paid') return 'deposit_paid'
  if (quote?.status === 'accepted' && transactionStatus === 'confirmed') return 'confirmed'
  return quote?.status || 'pending'
}

function buildBookingTransactionId(quoteId) {
  return `booking-${quoteId}`
}

function isQuoteStatusEnumValueError(error, value) {
  const message = error?.message || ''
  return message.includes(`invalid input value for enum quote_status: "${value}"`)
}

async function runQuoteQueryWithLegacyAcceptedFallback(buildQuery, status) {
  const primaryResult = await buildQuery(status)
  if (!primaryResult.error || status !== 'deposit_paid' || !isQuoteStatusEnumValueError(primaryResult.error, status)) {
    return primaryResult
  }

  return buildQuery('accepted')
}

export default function AdminDashboard() {
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [actionError, setActionError] = React.useState('')
  const [actioningId, setActioningId] = React.useState('')
  const [stats, setStats] = React.useState({
    pendingInquiries: 0,
    quotedAwaitingClient: 0,
    depositPendingReview: 0,
    upcomingAppointments: 0,
    depositPaidTransactions: 0,
    activeArtists: 0,
  })
  const [bookingRequests, setBookingRequests] = React.useState([])
  const [recentAppointments, setRecentAppointments] = React.useState([])
  const refreshTimerRef = React.useRef(null)

  const loadOverview = React.useCallback(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')

    const today = new Date().toISOString().slice(0, 10)

    Promise.all([
      runQuoteQueryWithLegacyAcceptedFallback(
        (status) =>
          supabase
            .from('quotes')
            .select('id', { count: 'exact' })
            .eq('status', status)
            .range(0, 0),
        'pending'
      ),
      runQuoteQueryWithLegacyAcceptedFallback(
        (status) =>
          supabase
            .from('quotes')
            .select('id', { count: 'exact' })
            .eq('status', status)
            .range(0, 0),
        'quoted'
      ),
      runQuoteQueryWithLegacyAcceptedFallback(
        (status) =>
          supabase
            .from('quotes')
            .select('id', { count: 'exact' })
            .eq('status', status)
            .is('appointment_id', null)
            .range(0, 0),
        'deposit_paid'
      ),
      supabase
        .from('quotes')
        .select('id')
        .eq('status', 'accepted')
        .is('appointment_id', null),
      runQuoteQueryWithLegacyAcceptedFallback(
        (status) =>
          supabase
            .from('quotes')
            .select('id, status, appointment_id, created_at, design_description, placement, size, preferred_date, quoted_price, deposit_amount, reference_image_url, clients(name), artists(name)')
            .eq('status', status)
            .order('created_at', { ascending: false })
            .limit(6),
        'pending'
      ),
      runQuoteQueryWithLegacyAcceptedFallback(
        (status) =>
          supabase
            .from('quotes')
            .select('id, status, appointment_id, created_at, design_description, placement, size, preferred_date, quoted_price, deposit_amount, reference_image_url, clients(name), artists(name)')
            .eq('status', status)
            .order('created_at', { ascending: false })
            .limit(6),
        'quoted'
      ),
      runQuoteQueryWithLegacyAcceptedFallback(
        (status) =>
          supabase
            .from('quotes')
            .select('id, status, appointment_id, created_at, design_description, placement, size, preferred_date, quoted_price, deposit_amount, reference_image_url, clients(name), artists(name)')
            .eq('status', status)
            .is('appointment_id', null)
            .order('created_at', { ascending: false })
            .limit(6),
        'deposit_paid'
      ),
      supabase
        .from('quotes')
        .select('id, status, appointment_id, created_at, design_description, placement, size, preferred_date, quoted_price, deposit_amount, reference_image_url, clients(name), artists(name)')
        .eq('status', 'accepted')
        .is('appointment_id', null)
        .order('created_at', { ascending: false })
        .limit(12),
      supabase
        .from('appointments')
        .select('id', { count: 'exact' })
        .gte('date', today)
        .in('status', ['scheduled', 'rescheduled'])
        .range(0, 0),
      supabase
        .from('transactions')
        .select('id', { count: 'exact' })
        .eq('status', 'deposit_paid')
        .range(0, 0),
      supabase
        .from('artists')
        .select('id', { count: 'exact' })
        .eq('availability', true)
        .range(0, 0),
      supabase
        .from('appointments')
        .select('id, date, time, status, clients(name), artists(name)')
        .order('date', { ascending: true })
        .limit(5),
    ])
      .then(async (results) => {
        if (cancelled) return
        const [
          pendingCountRes,
          quotedCountRes,
          directDepositReviewCountRes,
          acceptedLegacyIdsRes,
          pendingQuotesRes,
          quotedQuotesRes,
          directDepositReviewQuotesRes,
          acceptedLegacyQueueQuotesRes,
          upcomingRes,
          depositsRes,
          artistsRes,
          appointmentsRes,
        ] = results
        const queryError =
          pendingCountRes.error ||
          quotedCountRes.error ||
          directDepositReviewCountRes.error ||
          acceptedLegacyIdsRes.error ||
          pendingQuotesRes.error ||
          quotedQuotesRes.error ||
          directDepositReviewQuotesRes.error ||
          acceptedLegacyQueueQuotesRes.error ||
          upcomingRes.error ||
          depositsRes.error ||
          artistsRes.error ||
          appointmentsRes.error

        if (queryError) {
          setLoadError(queryError.message || 'Failed to load dashboard overview.')
          return
        }

        const acceptedLegacyIds = [
          ...new Set(
            [
              ...(acceptedLegacyIdsRes.data || []).map((quote) => quote.id),
              ...(acceptedLegacyQueueQuotesRes.data || []).map((quote) => quote.id),
            ].filter(Boolean)
          ),
        ]

        const bookingTransactionMap = new Map()
        let acceptedLegacyDepositCount = 0

        if (acceptedLegacyIds.length > 0) {
          const { data: acceptedLegacyTransactions, error: acceptedLegacyTransactionsError } =
            await supabase
              .from('transactions')
              .select('transaction_id, payment_method, status, amount, gateway_response')
              .in(
                'transaction_id',
                acceptedLegacyIds.map((quoteId) => buildBookingTransactionId(quoteId))
              )

          if (acceptedLegacyTransactionsError) {
            setLoadError(
              acceptedLegacyTransactionsError.message || 'Failed to load dashboard overview.'
            )
            return
          }

          ;(acceptedLegacyTransactions || []).forEach((transaction) => {
            bookingTransactionMap.set(transaction.transaction_id, transaction)
          })

          acceptedLegacyDepositCount = (acceptedLegacyIdsRes.data || []).reduce((count, quote) => {
            const transaction = bookingTransactionMap.get(buildBookingTransactionId(quote.id))
            return resolveTransactionBookingStatus(transaction) === 'deposit_paid' ? count + 1 : count
          }, 0)
        }

        const queueCandidates = [
          ...(pendingQuotesRes.data || []),
          ...(quotedQuotesRes.data || []),
          ...(directDepositReviewQuotesRes.data || []),
          ...(acceptedLegacyQueueQuotesRes.data || []),
        ]

        const normalizedQueue = queueCandidates
          .map((quote) => {
            const transaction = bookingTransactionMap.get(buildBookingTransactionId(quote.id)) || null
            return {
              ...quote,
              booking_transaction: transaction,
              normalized_status: normalizeManagerBookingStatus(quote, transaction),
            }
          })
          .filter(
            (quote) =>
              !quote.appointment_id &&
              ['pending', 'quoted', 'deposit_paid'].includes(quote.normalized_status)
          )
          .sort((left, right) => String(right.created_at || '').localeCompare(String(left.created_at || '')))

        setStats({
          pendingInquiries: pendingCountRes.count || 0,
          quotedAwaitingClient: quotedCountRes.count || 0,
          depositPendingReview:
            (directDepositReviewCountRes.count || 0) + acceptedLegacyDepositCount,
          upcomingAppointments: upcomingRes.count || 0,
          depositPaidTransactions: depositsRes.count || 0,
          activeArtists: artistsRes.count || 0,
        })
        setBookingRequests(normalizedQueue.slice(0, 6))
        setRecentAppointments(appointmentsRes.data || [])
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e?.message || 'Failed to load dashboard overview.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => loadOverview(), [loadOverview])

  React.useEffect(() => {
    const scheduleRefresh = () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
      }

      refreshTimerRef.current = setTimeout(() => {
        loadOverview()
      }, 250)
    }

    const channel = supabase
      .channel('manager-dashboard-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quotes' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appointments' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'artists' },
        scheduleRefresh
      )
      .subscribe()

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
      }
      supabase.removeChannel(channel)
    }
  }, [loadOverview])

  const handleReviewRequest = async (quoteId, nextStatus) => {
    setActioningId(quoteId)
    setActionError('')
    try {
      const result = await updateQuoteStatus(quoteId, nextStatus)
      if (result?.email?.status === 'failed') {
        setActionError(
          result?.warning ||
            `Booking approved, but the email could not be delivered to ${result?.email?.recipient || 'the client'}.`
        )
      }
      loadOverview()
    } catch (e) {
      setActionError(e?.message || 'Failed to update booking request.')
    } finally {
      setActioningId('')
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-full bg-white/10" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
          ))}
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 px-6 py-8">
        <h1 className="text-2xl font-semibold text-cyan-100">Could not load manager overview</h1>
        <p className="mt-3 text-sm text-cyan-50/80">{loadError}</p>
        <button
          type="button"
          onClick={() => loadOverview()}
          className="mt-6 rounded-full border border-[#00E5FF]/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#67E8F9] transition hover:bg-[#00E5FF]/10"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {actionError ? (
        <div className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 px-5 py-4 text-sm text-cyan-50/85">
          {actionError}
        </div>
      ) : null}

      <header className="border-b border-[#8FC9E6]/10 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#67E8F9]">
          Manager Console
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-white">Studio Overview</h1>
        <p className="mt-2 text-sm text-[#C9DCEA]/60">
          Review incoming booking requests, verify warped client previews, and manage the studio queue.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {[
          { label: 'Pending inquiries', value: stats.pendingInquiries, icon: FileText },
          { label: 'Quoted awaiting response', value: stats.quotedAwaitingClient, icon: Activity },
          { label: 'Deposit pending review', value: stats.depositPendingReview, icon: Activity },
          { label: 'Upcoming appointments', value: stats.upcomingAppointments, icon: CalendarDays },
          { label: 'Deposit-paid transactions', value: stats.depositPaidTransactions, icon: Activity },
          { label: 'Active artists', value: stats.activeArtists, icon: Users },
        ].map((item) => (
          <article key={item.label} className="ink-panel rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.12em] text-[#D4E8F4]/68">{item.label}</p>
              <item.icon className="h-4 w-4 text-[#67E8F9]" />
            </div>
            <p className="mt-4 text-3xl font-semibold text-white">{item.value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="ink-panel ink-panel-accent rounded-[28px] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Booking Requests</h2>
            <Link to={ROUTES.ADMIN_INQUIRIES} className="text-xs uppercase tracking-[0.12em] text-[#67E8F9]">
              View all
            </Link>
          </div>

          {bookingRequests.length === 0 ? (
            <p className="text-sm text-white/60">No pending booking requests.</p>
          ) : (
            <ul className="space-y-4">
              {bookingRequests.map((request) => (
                <li key={request.id} className="overflow-hidden rounded-2xl border border-[#8FC9E6]/10 bg-[#0B111B]">
                  <div className="grid gap-4 p-4 md:grid-cols-[140px_minmax(0,1fr)]">
                    <div className="aspect-[4/5] overflow-hidden rounded-lg bg-black">
                      {request.reference_image_url ? (
                        <img
                          src={withStorageImageWidth(request.reference_image_url)}
                          alt={`Warped tattoo preview for ${request.clients?.name || 'client'}`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center px-3 text-center text-xs uppercase tracking-[0.12em] text-white/35">
                          No warped preview
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-sm text-white">
                            {request.clients?.name || 'Client'} {'->'} {request.artists?.name || 'Artist TBD'}
                          </p>
                          <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[#67E8F9]">
                            {request.normalized_status === 'deposit_paid'
                              ? 'Pending acceptance after deposit'
                              : request.normalized_status === 'quoted'
                                ? 'Quote sent - waiting for client deposit'
                                : 'New client inquiry - manager review needed'}
                          </p>
                        </div>
                        <Link
                          to={ROUTES.ADMIN_INQUIRY_DETAIL(request.id)}
                          className="text-xs uppercase tracking-[0.12em] text-[#67E8F9] hover:text-[#A8F6FF]"
                        >
                          Review details
                        </Link>
                      </div>

                      <div className="mt-4 grid gap-2 text-xs text-white/60 sm:grid-cols-3">
                        <p>
                          Quote: <span className="text-white/80">₱{Number(request.quoted_price || 0).toLocaleString('en-PH')}</span>
                        </p>
                        <p>
                          Deposit paid: <span className="text-white/80">₱{Number(request.deposit_amount || 0).toLocaleString('en-PH')}</span>
                        </p>
                        <p>
                          Payment method: <span className="text-white/80">{request.booking_transaction?.payment_method || 'Not paid yet'}</span>
                        </p>
                        <p>
                          Placement: <span className="text-white/80">{request.placement || 'Not set'}</span>
                        </p>
                        <p>
                          Size: <span className="text-white/80">{request.size || 'Not set'}</span>
                        </p>
                        <p>
                          Date: <span className="text-white/80">{request.preferred_date || 'Flexible'}</span>
                        </p>
                      </div>

                      {request.normalized_status === 'deposit_paid' ? (
                        <div className="mt-4 inline-flex rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-emerald-300">
                          Deposit Paid
                        </div>
                      ) : request.normalized_status === 'quoted' ? (
                        <div className="mt-4 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-amber-300">
                          Awaiting Deposit
                        </div>
                      ) : request.normalized_status === 'pending' ? (
                        <div className="mt-4 inline-flex rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-cyan-200">
                          New Inquiry
                        </div>
                      ) : null}

                      <p className="mt-4 line-clamp-3 text-sm text-white/70">
                        {request.design_description || 'No design description provided.'}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={actioningId === request.id || request.normalized_status !== 'deposit_paid'}
                          onClick={() => handleReviewRequest(request.id, 'confirmed')}
                          className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/42 bg-[#00D7F2] px-4 py-2 text-sm font-medium text-[#061018] transition hover:bg-[#18F0FF] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Check className="h-4 w-4" />
                          Accept Booking
                        </button>
                        <button
                          type="button"
                          disabled={actioningId === request.id}
                          onClick={() => handleReviewRequest(request.id, 'declined')}
                          className="inline-flex items-center gap-2 rounded-full border border-[#8FC9E6]/14 bg-white/[0.04] px-4 py-2 text-sm font-medium text-white transition hover:border-[#00E5FF]/22 hover:bg-[#00E5FF]/08 disabled:opacity-60"
                        >
                          <X className="h-4 w-4" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="ink-panel rounded-[28px] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Upcoming Appointments</h2>
            <Link to={ROUTES.ADMIN_APPOINTMENTS} className="text-xs uppercase tracking-[0.12em] text-[#67E8F9]">
              Manage
            </Link>
          </div>
          {recentAppointments.length === 0 ? (
            <p className="text-sm text-white/60">No appointments scheduled.</p>
          ) : (
            <ul className="space-y-3">
              {recentAppointments.map((appointment) => (
                <li key={appointment.id} className="rounded-2xl border border-[#8FC9E6]/10 bg-white/[0.02] p-4">
                  <p className="text-sm text-white">
                    {appointment.date} {appointment.time?.slice(0, 5) || appointment.time} - {appointment.clients?.name || 'Client'}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[#67E8F9]">
                    {appointment.artists?.name || 'Artist TBD'} - {appointment.status}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
