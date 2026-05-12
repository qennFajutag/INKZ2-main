import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, ChevronRight, Sparkles, Trash2 } from 'lucide-react'
import PaymentHistory from '@components/payment/PaymentHistory'
import { useAuthContext } from '@context/AuthContext'
import supabase from '@services/supabase'
import { deleteClientQuote } from '@services/supabase/quotes.service'
import { getClientTransactions } from '@services/supabase/transactions.service'
import { APPOINTMENT_STATUS, QUOTE_STATUS, ROUTES } from '@utils/constants'

function formatQuoteStatus(status) {
  if (!status) return '-'
  return status.replace(/_/g, ' ')
}

function formatSupabaseError(err) {
  if (!err) return null
  if (typeof err === 'string') return err
  const message = err.message || err.msg || err.error_description || 'Unknown error'
  const code = err.code || err.error_code
  const details = err.details
  const hint = err.hint
  const base = [
    message,
    code ? `code: ${code}` : null,
    details ? `details: ${details}` : null,
    hint ? `hint: ${hint}` : null,
  ]
    .filter(Boolean)
    .join(' • ')

  if (base !== 'Unknown error') return base

  try {
    return `${base} • raw: ${JSON.stringify(err)}`
  } catch {
    return base
  }
}

function formatEmptyErrorFallback(err) {
  if (!err) return 'Supabase returned an empty error message.'
  if (typeof err === 'string' && err.trim() !== '') return err
  const msg = err?.message
  if (typeof msg === 'string' && msg.trim() !== '') return msg
  try {
    return `Supabase returned an empty error message. raw: ${JSON.stringify(err)}`
  } catch {
    return 'Supabase returned an empty error message.'
  }
}

function DashboardSkeleton() {
  return (
    <div
      className="space-y-12 pb-16 animate-pulse"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <header className="space-y-4 border-b border-white/5 pb-10">
        <div className="h-3 w-36 rounded-full bg-white/10" />
        <div className="h-12 w-full max-w-xl rounded-full bg-white/10" />
        <div className="h-5 w-full max-w-2xl rounded-full bg-white/5" />
        <div className="h-5 w-4/5 max-w-xl rounded-full bg-white/5" />
      </header>

      <section aria-hidden="true">
        <div className="grid gap-6 sm:grid-cols-3">
          {[1, 2, 3].map((card) => (
            <article
              key={card}
              className="rounded-2xl border border-white/5 bg-[#111]/90 p-8"
            >
              <div className="h-3 w-28 rounded-full bg-white/10" />
              <div className="mt-5 h-10 w-16 rounded-full bg-white/10" />
              <div className="mt-4 h-4 w-32 rounded-full bg-white/5" />
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-10 lg:grid-cols-2" aria-hidden="true">
        {[1, 2].map((panel) => (
          <div
            key={panel}
            className="rounded-2xl border border-white/5 bg-[#0d0d0d] p-8"
          >
            <div className="mb-6 flex items-center justify-between gap-4">
              <div className="h-7 w-40 rounded-full bg-white/10" />
              <div className="h-5 w-5 rounded-full bg-[#C1121F]/20" />
            </div>
            <div className="space-y-4">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="border-t border-white/5 pt-4 first:border-t-0 first:pt-0"
                >
                  <div className="h-4 w-4/5 rounded-full bg-white/10" />
                  <div className="mt-3 h-3 w-1/3 rounded-full bg-white/5" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section aria-hidden="true">
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
          {[1, 2, 3].map((button) => (
            <div
              key={button}
              className="h-[52px] flex-1 rounded-sm border border-white/10 bg-white/5"
            />
          ))}
        </div>
      </section>
    </div>
  )
}

export default function ClientDashboard() {
  const { user, loading: authLoading } = useAuthContext()
  const [loadState, setLoadState] = useState({ status: 'idle', errorMessage: null })
  const [stats, setStats] = useState({
    upcomingAppointments: 0,
    pendingQuotes: 0,
    completedSessions: 0,
  })
  const [recentQuotes, setRecentQuotes] = useState([])
  const [paymentQuotes, setPaymentQuotes] = useState([])
  const [recentAppointments, setRecentAppointments] = useState([])
  const [paymentTransactions, setPaymentTransactions] = useState([])
  const [paymentError, setPaymentError] = useState('')
  const [quoteActionNotice, setQuoteActionNotice] = useState({ type: '', message: '' })
  const [deletingQuoteId, setDeletingQuoteId] = useState('')

  const displayName =
    user?.user_metadata?.name?.trim() || user?.email?.split('@')[0] || 'Collector'

  const loadDashboard = useCallback(async () => {
    const clientId = user?.id
    if (!clientId) {
      setLoadState({ status: 'error', errorMessage: 'No signed-in client. Please log in again.' })
      return
    }

    setLoadState({ status: 'loading', errorMessage: null })

    try {
      const today = new Date().toISOString().slice(0, 10)

      const [
        upcomingRes,
        pendingQuotesRes,
        completedRes,
        quotesFeedRes,
        paymentQuotesRes,
        apptFeedRes,
        transactionsRes,
      ] =
        await Promise.all([
          supabase
            .from('appointments')
            .select('id', { count: 'exact' })
            .eq('client_id', clientId)
            .gte('date', today)
            .in('status', [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.RESCHEDULED])
            .range(0, 0),
          supabase
            .from('quotes')
            .select('id', { count: 'exact' })
            .eq('client_id', clientId)
            .eq('status', QUOTE_STATUS.PENDING)
            .range(0, 0),
          supabase
            .from('appointments')
            .select('id', { count: 'exact' })
            .eq('client_id', clientId)
            .eq('status', APPOINTMENT_STATUS.COMPLETED)
            .range(0, 0),
          supabase
            .from('quotes')
            .select('id, client_id, status, updated_at, design_description')
            .eq('client_id', clientId)
            .order('updated_at', { ascending: false })
            .limit(4),
          supabase
            .from('quotes')
            .select('id, status, quoted_price, deposit_amount, preferred_date, created_at, artists(name, specialty)')
            .eq('client_id', clientId)
            .order('created_at', { ascending: false }),
          supabase
            .from('appointments')
            .select('id, date, time, status, artists(name)')
            .eq('client_id', clientId)
            .order('date', { ascending: false })
            .limit(4),
          getClientTransactions(clientId),
        ])

      const namedResults = [
        { name: 'upcoming appointments count', res: upcomingRes },
        { name: 'pending quotes count', res: pendingQuotesRes },
        { name: 'completed sessions count', res: completedRes },
        { name: 'recent quotes feed', res: quotesFeedRes },
        { name: 'payment history quotes', res: paymentQuotesRes },
        { name: 'recent appointments feed', res: apptFeedRes },
      ]

      const failed = namedResults.find((r) => r?.res?.error)

      if (failed) {
        console.error('[ClientDashboard] Supabase query failed:', failed.name, failed.res?.error, failed.res)
        setLoadState({
          status: 'error',
          errorMessage:
            `Query "${failed.name}" failed: ` +
            (formatSupabaseError(failed.res.error) || formatEmptyErrorFallback(failed.res.error)),
        })
        return
      }

      setStats({
        upcomingAppointments: upcomingRes.count ?? 0,
        pendingQuotes: pendingQuotesRes.count ?? 0,
        completedSessions: completedRes.count ?? 0,
      })
      setRecentQuotes(quotesFeedRes.data ?? [])
      setPaymentQuotes(paymentQuotesRes.data ?? [])
      setRecentAppointments(apptFeedRes.data ?? [])
      setPaymentTransactions(transactionsRes ?? [])
      setPaymentError('')
      setLoadState({ status: 'ready', errorMessage: null })
    } catch (e) {
      setPaymentTransactions([])
      setPaymentError('')
      setLoadState({
        status: 'error',
        errorMessage: formatSupabaseError(e) || 'Could not load your dashboard.',
      })
    }
  }, [user?.id])

  useEffect(() => {
    if (authLoading) return
    if (!user?.id) {
      setLoadState({ status: 'error', errorMessage: 'Session not available.' })
      return
    }
    loadDashboard()
  }, [authLoading, user?.id, loadDashboard])

  const handleDeleteQuote = async (quoteId) => {
    if (!user?.id && !user?.user_metadata?.client_id) return

    const quoteToDelete = recentQuotes.find((quote) => quote.id === quoteId)
    const confirmed = window.confirm(
      'Delete this quote activity entry? This permanently removes the quote record.'
    )
    if (!confirmed) return

    setDeletingQuoteId(quoteId)
    setQuoteActionNotice({ type: '', message: '' })

    try {
      await deleteClientQuote(
        quoteId,
        quoteToDelete?.client_id || user?.id || user?.user_metadata?.client_id
      )
      setRecentQuotes((current) => current.filter((quote) => quote.id !== quoteId))
      setStats((current) => ({
        ...current,
        pendingQuotes: Math.max(
          0,
          current.pendingQuotes - (quoteToDelete?.status === QUOTE_STATUS.PENDING ? 1 : 0)
        ),
      }))
      setQuoteActionNotice({
        type: 'success',
        message: 'Quote activity deleted successfully.',
      })
    } catch (e) {
      setQuoteActionNotice({
        type: 'error',
        message: e?.message || 'Failed to delete quote activity.',
      })
    } finally {
      setDeletingQuoteId('')
    }
  }

  if (authLoading) {
    return <DashboardSkeleton />
  }

  if (loadState.status === 'error') {
    return (
      <div
        className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 px-6 py-10 text-center"
        role="alert"
      >
        <p className="text-lg font-semibold text-cyan-100/90">{loadState.errorMessage}</p>
        <button
          type="button"
          onClick={() => loadDashboard()}
          className="ink-button-animated mt-6 inline-flex items-center justify-center rounded-full border border-[#00E5FF]/40 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F5F5F5] transition hover:border-[#00E5FF] hover:bg-[#00E5FF]/10"
        >
          Try again
        </button>
      </div>
    )
  }

  if (loadState.status === 'loading') {
    return <DashboardSkeleton />
  }

  return (
    <div className="space-y-12 pb-16">
      <header className="space-y-4 border-b border-white/5 pb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#67E8F9]">
          Inkzomia Atelier
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          Welcome back, <span className="text-[#67E8F9]">{displayName}</span>
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-[#D4E8F4]/68">
          Your next piece deserves the same care as the last. Review open quotes, confirm
          appointments, and explore the house roster when you are ready.
        </p>
      </header>

      <section aria-labelledby="dashboard-stats-heading">
        <h2 id="dashboard-stats-heading" className="sr-only">
          Overview statistics
        </h2>
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            {
              label: 'Upcoming sessions',
              value: stats.upcomingAppointments,
              hint: 'Scheduled from today',
            },
            {
              label: 'Pending quotes',
              value: stats.pendingQuotes,
              hint: 'Awaiting the house reply',
            },
            {
              label: 'Completed sessions',
              value: stats.completedSessions,
              hint: 'Finished in our books',
            },
          ].map((card) => (
            <article
              key={card.label}
              className="group ink-panel rounded-2xl p-8 transition duration-300 hover:border-[#00E5FF]/25 hover:shadow-[0_0_24px_rgba(0,229,255,0.14)]"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/40">
                {card.label}
              </p>
              <p className="mt-4 text-4xl font-semibold text-white transition group-hover:text-[#67E8F9]">
                {card.value}
              </p>
              <p className="mt-3 text-sm text-white/45">{card.hint}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-10 lg:grid-cols-2" aria-labelledby="activity-heading">
        <div className="ink-panel rounded-2xl p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 id="activity-heading" className="text-xl font-semibold text-white">
              Quote activity
            </h2>
            <Sparkles className="h-5 w-5 text-[#67E8F9]/80" aria-hidden />
          </div>
          {quoteActionNotice.message ? (
            <div
              className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
                quoteActionNotice.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-100/85'
                  : 'border-red-500/30 bg-red-950/20 text-red-100/85'
              }`}
            >
              {quoteActionNotice.message}
            </div>
          ) : null}
          {recentQuotes.length === 0 ? (
            <p className="text-sm text-white/45">No quote updates yet.</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {recentQuotes.map((quote) => (
                <li key={quote.id} className="py-4 first:pt-0">
                  <div className="flex items-start justify-between gap-4 rounded-lg py-1">
                    <Link
                      to={ROUTES.QUOTE_DETAIL(quote.id)}
                      className="group flex min-w-0 flex-1 items-start justify-between gap-4 transition hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-white/80 group-hover:text-white">
                          {(quote.design_description || 'Inquiry').slice(0, 72)}
                          {(quote.design_description || '').length > 72 ? '…' : ''}
                        </p>
                        <p className="mt-1 text-xs uppercase tracking-wider text-[#D4E8F4]/48">
                          {formatQuoteStatus(quote.status)}
                        </p>
                      </div>
                      <ChevronRight
                        className="mt-1 h-4 w-4 shrink-0 text-[#67E8F9]/60 transition group-hover:translate-x-0.5 group-hover:text-[#67E8F9]"
                        aria-hidden
                      />
                    </Link>
                    <button
                      type="button"
                      disabled={deletingQuoteId === quote.id}
                      onClick={() => handleDeleteQuote(quote.id)}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-red-200 transition hover:bg-red-500/10 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="ink-panel rounded-2xl p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-white">Recent appointments</h2>
            <Calendar className="h-5 w-5 text-[#67E8F9]/80" aria-hidden />
          </div>
          {recentAppointments.length === 0 ? (
            <p className="text-sm text-white/45">No appointments on file yet.</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {recentAppointments.map((appointment) => (
                <li key={appointment.id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm text-white/85">
                      {appointment.date} · {appointment.time?.slice(0, 5) ?? appointment.time}
                    </p>
                    <span className="rounded-full border border-[#00E5FF]/25 bg-[#00E5FF]/10 px-3 py-0.5 text-xs uppercase tracking-wider text-white">
                      {appointment.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-white/50">
                    {appointment.artists?.name ?? 'Artist TBD'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="ink-panel rounded-2xl p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">Payment history</h2>
            <p className="mt-1 text-sm text-[#D4E8F4]/60">
              Track deposits, balances, and final payment outcomes tied to your bookings.
            </p>
          </div>
          <Link
            to={ROUTES.QUOTES}
            className="text-xs uppercase tracking-[0.12em] text-[#67E8F9] hover:text-[#D4F7FF]"
          >
            View quotes
          </Link>
        </div>

        <PaymentHistory
          quotes={paymentQuotes}
          transactions={paymentTransactions}
          loading={false}
          error={paymentError}
        />
      </section>

      <section aria-labelledby="cta-heading">
        <h2 id="cta-heading" className="sr-only">
          Quick actions
        </h2>
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
          <Link
            to={ROUTES.BROWSE}
            className="ink-button-animated inline-flex min-h-[52px] flex-1 items-center justify-center rounded-[18px] border border-[#00E5FF]/45 bg-[#0F1723] px-8 py-4 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#F5F5F5] shadow-[0_0_24px_rgba(0,229,255,0.14)] transition hover:bg-[#00D7F2] hover:text-[#061018]"
          >
            Browse artists
          </Link>
          <Link
            to={ROUTES.INQUIRY}
            className="ink-button-animated inline-flex min-h-[52px] flex-1 items-center justify-center rounded-[18px] border border-[#8FC9E6]/14 bg-transparent px-8 py-4 text-center text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:border-[#00E5FF]/42 hover:text-[#F5F5F5] hover:bg-[#00E5FF]/10"
          >
            Book now
          </Link>
          <Link
            to={ROUTES.HISTORY}
            className="ink-button-animated inline-flex min-h-[52px] flex-1 items-center justify-center rounded-[18px] border border-[#8FC9E6]/14 bg-transparent px-8 py-4 text-center text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:border-[#00E5FF]/42 hover:text-[#F5F5F5] hover:bg-[#00E5FF]/10"
          >
            My appointments
          </Link>
        </div>
        <p className="mt-4 text-xs text-white/35">
          Appointments list uses your booking history until a dedicated appointments view ships.
        </p>
      </section>
    </div>
  )
}
