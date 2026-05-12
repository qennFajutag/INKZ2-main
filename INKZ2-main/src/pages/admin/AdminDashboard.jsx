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
  const message = String(error?.message || '').toLowerCase()
  const details = String(error?.details || '').toLowerCase()
  const hint = String(error?.hint || '').toLowerCase()
  const code = String(error?.code || '').toLowerCase()
  const needle = String(value || '').toLowerCase()
  const combined = `${message} ${details} ${hint}`

  return (
    combined.includes('quote_status') &&
    combined.includes(needle) &&
    (combined.includes('invalid input value for enum') || code === '22p02')
  )
}

function normalizeAndSliceBookingRequests(quotes, bookingTransactionMap = new Map()) {
  return quotes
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
    .slice(0, 6)
}

let depositPaidStatusMode = 'unknown'

async function resolveDepositPaidStatusMode() {
  if (depositPaidStatusMode !== 'unknown') {
    return depositPaidStatusMode
  }

  const probeResult = await supabase
    .from('quotes')
    .select('id', { head: true, count: 'exact' })
    .eq('status', 'deposit_paid')

  if (!probeResult.error) {
    depositPaidStatusMode = 'supported'
    return depositPaidStatusMode
  }

  if (isQuoteStatusEnumValueError(probeResult.error, 'deposit_paid')) {
    depositPaidStatusMode = 'legacy_accepted'
    return depositPaidStatusMode
  }

  depositPaidStatusMode = 'legacy_accepted'
  return depositPaidStatusMode
}

const DASHBOARD_CACHE_TTL_MS = 3_000
let dashboardOverviewCache = null

export default function AdminDashboard() {
  const [actionError, setActionError] = React.useState('')
  const [actioningId, setActioningId] = React.useState('')
  const [statsError, setStatsError] = React.useState('')
  const [bookingRequestsError, setBookingRequestsError] = React.useState('')
  const [appointmentsError, setAppointmentsError] = React.useState('')
  const [statsLoading, setStatsLoading] = React.useState(true)
  const [bookingRequestsLoading, setBookingRequestsLoading] = React.useState(true)
  const [appointmentsLoading, setAppointmentsLoading] = React.useState(true)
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
  const statsRef = React.useRef(stats)
  const bookingRequestsRef = React.useRef(bookingRequests)
  const recentAppointmentsRef = React.useRef(recentAppointments)

  React.useEffect(() => {
    statsRef.current = stats
  }, [stats])

  React.useEffect(() => {
    bookingRequestsRef.current = bookingRequests
  }, [bookingRequests])

  React.useEffect(() => {
    recentAppointmentsRef.current = recentAppointments
  }, [recentAppointments])

  const loadOverview = React.useCallback(({ preferCache = false } = {}) => {
    let cancelled = false
    const hasCachedOverview = !!dashboardOverviewCache
    const cacheIsFresh =
      hasCachedOverview &&
      Date.now() - dashboardOverviewCache.timestamp < DASHBOARD_CACHE_TTL_MS

    if (preferCache && cacheIsFresh) {
      setStats(dashboardOverviewCache.stats)
      setBookingRequests(dashboardOverviewCache.bookingRequests)
      setRecentAppointments(dashboardOverviewCache.recentAppointments)
      setStatsLoading(false)
      setBookingRequestsLoading(false)
      setAppointmentsLoading(false)
      setStatsError('')
      setBookingRequestsError('')
      setAppointmentsError('')
    } else if (!hasCachedOverview) {
      setStatsLoading(true)
      setBookingRequestsLoading(true)
      setAppointmentsLoading(true)
      setStatsError('')
      setBookingRequestsError('')
      setAppointmentsError('')
    }

    const today = new Date().toISOString().slice(0, 10)

    const updateDashboardCache = (partial) => {
      dashboardOverviewCache = {
        timestamp: Date.now(),
        stats: partial.stats ?? statsRef.current,
        bookingRequests: partial.bookingRequests ?? bookingRequestsRef.current,
        recentAppointments: partial.recentAppointments ?? recentAppointmentsRef.current,
      }
    }

    const loadStats = async () => {
      const depositStatusMode = await resolveDepositPaidStatusMode()
      const depositStatusValue =
        depositStatusMode === 'supported' ? 'deposit_paid' : 'accepted'
      const [
        pendingCountRes,
        quotedCountRes,
        directDepositReviewCountRes,
        acceptedLegacyIdsRes,
        upcomingRes,
        depositsRes,
        artistsRes,
      ] = await Promise.all([
        supabase
          .from('quotes')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending'),
        supabase
          .from('quotes')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'quoted'),
        supabase
          .from('quotes')
          .select('id', { count: 'exact', head: true })
          .eq('status', depositStatusValue)
          .is('appointment_id', null),
        depositStatusMode === 'legacy_accepted'
          ? supabase
              .from('quotes')
              .select('id')
              .eq('status', 'accepted')
              .is('appointment_id', null)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .gte('date', today)
          .in('status', ['scheduled', 'rescheduled']),
        supabase
          .from('transactions')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'deposit_paid'),
        supabase
          .from('artists')
          .select('id', { count: 'exact', head: true })
          .eq('availability', true),
      ])

      const queryError =
        pendingCountRes.error ||
        quotedCountRes.error ||
        directDepositReviewCountRes.error ||
        acceptedLegacyIdsRes.error ||
        upcomingRes.error ||
        depositsRes.error ||
        artistsRes.error

      if (queryError) {
        throw queryError
      }

      let acceptedLegacyDepositCount = 0
      const acceptedLegacyIds = (acceptedLegacyIdsRes.data || []).map((quote) => quote.id).filter(Boolean)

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
          throw acceptedLegacyTransactionsError
        }

        const bookingTransactionMap = new Map()
        ;(acceptedLegacyTransactions || []).forEach((transaction) => {
          bookingTransactionMap.set(transaction.transaction_id, transaction)
        })

        acceptedLegacyDepositCount = acceptedLegacyIds.reduce((count, quoteId) => {
          const transaction = bookingTransactionMap.get(buildBookingTransactionId(quoteId))
          return resolveTransactionBookingStatus(transaction) === 'deposit_paid' ? count + 1 : count
        }, 0)
      }

      return {
        pendingInquiries: pendingCountRes.count || 0,
        quotedAwaitingClient: quotedCountRes.count || 0,
        depositPendingReview:
          depositStatusMode === 'supported'
            ? (directDepositReviewCountRes.count || 0) + acceptedLegacyDepositCount
            : acceptedLegacyDepositCount,
        upcomingAppointments: upcomingRes.count || 0,
        depositPaidTransactions: depositsRes.count || 0,
        activeArtists: artistsRes.count || 0,
      }
    }

    const loadBookingRequests = async () => {
      const depositStatusMode = await resolveDepositPaidStatusMode()
      const depositStatusValue =
        depositStatusMode === 'supported' ? 'deposit_paid' : 'accepted'
      const [pendingQuotesRes, quotedQuotesRes] = await Promise.all([
        supabase
          .from('quotes')
          .select('id, status, appointment_id, created_at, design_description, placement, size, preferred_date, quoted_price, deposit_amount, reference_image_url, clients(name), artists(name)')
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('quotes')
          .select('id, status, appointment_id, created_at, design_description, placement, size, preferred_date, quoted_price, deposit_amount, reference_image_url, clients(name), artists(name)')
          .eq('status', 'quoted')
          .order('created_at', { ascending: false })
          .limit(6),
      ])

      const queryError = pendingQuotesRes.error || quotedQuotesRes.error

      if (queryError) {
        throw queryError
      }

      const initialQuotes = [
        ...(pendingQuotesRes.data || []),
        ...(quotedQuotesRes.data || []),
      ]
      const initialRows = normalizeAndSliceBookingRequests(initialQuotes)

      if (!cancelled) {
        setBookingRequests(initialRows)
        setBookingRequestsLoading(false)
        updateDashboardCache({ bookingRequests: initialRows })
      }

      const directDepositReviewQuotesRes = await supabase
        .from('quotes')
        .select('id, status, appointment_id, created_at, design_description, placement, size, preferred_date, quoted_price, deposit_amount, reference_image_url, clients(name), artists(name)')
        .eq('status', depositStatusValue)
        .is('appointment_id', null)
        .order('created_at', { ascending: false })
        .limit(depositStatusMode === 'supported' ? 6 : 12)

      if (directDepositReviewQuotesRes.error) {
        throw directDepositReviewQuotesRes.error
      }

      if (depositStatusMode !== 'legacy_accepted') {
        const finalRows = normalizeAndSliceBookingRequests([
          ...(pendingQuotesRes.data || []),
          ...(quotedQuotesRes.data || []),
          ...(directDepositReviewQuotesRes.data || []),
        ])

        if (!cancelled) {
          setBookingRequests(finalRows)
          updateDashboardCache({ bookingRequests: finalRows })
        }

        return finalRows
      }

      const acceptedLegacyQuotes = directDepositReviewQuotesRes.data || []
      const acceptedLegacyIds = acceptedLegacyQuotes.map((quote) => quote.id).filter(Boolean)

      if (acceptedLegacyIds.length === 0) {
        return initialRows
      }

      const bookingTransactionMap = new Map()
      const { data: acceptedLegacyTransactions, error: acceptedLegacyTransactionsError } =
        await supabase
          .from('transactions')
          .select('transaction_id, payment_method, status, amount, gateway_response')
          .in(
            'transaction_id',
            acceptedLegacyIds.map((quoteId) => buildBookingTransactionId(quoteId))
          )

      if (acceptedLegacyTransactionsError) {
        throw acceptedLegacyTransactionsError
      }

      ;(acceptedLegacyTransactions || []).forEach((transaction) => {
        bookingTransactionMap.set(transaction.transaction_id, transaction)
      })

      const finalRows = normalizeAndSliceBookingRequests(
        [
          ...(pendingQuotesRes.data || []),
          ...(quotedQuotesRes.data || []),
          ...acceptedLegacyQuotes,
        ],
        bookingTransactionMap
      )

      if (!cancelled) {
        setBookingRequests(finalRows)
        updateDashboardCache({ bookingRequests: finalRows })
      }

      return finalRows
    }

    const loadRecentAppointments = async () => {
      const appointmentsRes = await supabase
        .from('appointments')
        .select('id, date, time, status, clients(name), artists(name)')
        .order('date', { ascending: true })
        .limit(5)

      if (appointmentsRes.error) {
        throw appointmentsRes.error
      }

      return appointmentsRes.data || []
    }

    loadStats()
      .then((nextStats) => {
        if (cancelled) return
        setStats(nextStats)
        setStatsLoading(false)
        setStatsError('')
        updateDashboardCache({ stats: nextStats })
      })
      .catch((error) => {
        if (cancelled) return
        setStatsLoading(false)
        setStatsError(error?.message || 'Failed to load dashboard stats.')
      })

    loadBookingRequests()
      .then((nextBookingRequests) => {
        if (cancelled) return
        setBookingRequests(nextBookingRequests)
        setBookingRequestsLoading(false)
        setBookingRequestsError('')
        updateDashboardCache({ bookingRequests: nextBookingRequests })
      })
      .catch((error) => {
        if (cancelled) return
        setBookingRequestsLoading(false)
        setBookingRequestsError(error?.message || 'Failed to load booking requests.')
      })

    loadRecentAppointments()
      .then((nextRecentAppointments) => {
        if (cancelled) return
        setRecentAppointments(nextRecentAppointments)
        setAppointmentsLoading(false)
        setAppointmentsError('')
        updateDashboardCache({ recentAppointments: nextRecentAppointments })
      })
      .catch((error) => {
        if (cancelled) return
        setAppointmentsLoading(false)
        setAppointmentsError(error?.message || 'Failed to load appointments.')
      })

    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => loadOverview({ preferCache: true }), [loadOverview])

  React.useEffect(() => {
    const scheduleRefresh = () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
      }

      refreshTimerRef.current = setTimeout(() => {
        dashboardOverviewCache = null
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
      dashboardOverviewCache = null
      loadOverview()
    } catch (e) {
      setActionError(e?.message || 'Failed to update booking request.')
    } finally {
      setActioningId('')
    }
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
        {statsLoading
          ? [1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-[24px] border border-white/10 bg-white/5"
              />
            ))
          : [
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

      {statsError ? (
        <div className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 px-5 py-4 text-sm text-cyan-50/85">
          {statsError}
        </div>
      ) : null}

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="ink-panel ink-panel-accent rounded-[28px] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Booking Requests</h2>
            <Link to={ROUTES.ADMIN_INQUIRIES} className="text-xs uppercase tracking-[0.12em] text-[#67E8F9]">
              View all
            </Link>
          </div>

          {bookingRequestsLoading ? (
            <div className="space-y-4">
              {[1, 2].map((item) => (
                <div
                  key={item}
                  className="h-40 animate-pulse rounded-2xl border border-[#8FC9E6]/10 bg-white/[0.04]"
                />
              ))}
            </div>
          ) : bookingRequestsError ? (
            <p className="text-sm text-white/60">{bookingRequestsError}</p>
          ) : bookingRequests.length === 0 ? (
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
          {appointmentsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-20 animate-pulse rounded-2xl border border-[#8FC9E6]/10 bg-white/[0.04]"
                />
              ))}
            </div>
          ) : appointmentsError ? (
            <p className="text-sm text-white/60">{appointmentsError}</p>
          ) : recentAppointments.length === 0 ? (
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
