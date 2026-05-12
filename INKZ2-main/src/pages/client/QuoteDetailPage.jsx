import React from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  acceptQuote,
  declineQuote,
  getQuoteById,
} from '@services/supabase/quotes.service'
import { ROUTES } from '@utils/constants'

function formatPeso(value) {
  const numeric = Number(value || 0)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(numeric) ? 0 : numeric)
}

export default function QuoteDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [quote, setQuote] = React.useState(null)
  const [error, setError] = React.useState('')
  const [actioning, setActioning] = React.useState('')

  React.useEffect(() => {
    if (!id) return
    let cancelled = false

    getQuoteById(id)
      .then((data) => {
        if (!cancelled) {
          setQuote(data)
          setError('')
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setQuote(null)
          setError(e?.message || 'Failed to load quote.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [id])

  const handleAccept = async () => {
    if (!quote?.id) return

    setActioning('accept')
    setError('')
    try {
      const updatedQuote = await acceptQuote(quote.id)
      setQuote((current) => ({ ...current, ...updatedQuote }))
      navigate(ROUTES.PAYMENT(quote.id))
    } catch (e) {
      setError(e?.message || 'Failed to accept quote.')
    } finally {
      setActioning('')
    }
  }

  const handleDecline = async () => {
    if (!quote?.id) return
    if (!window.confirm('Decline this quote?')) return

    setActioning('decline')
    setError('')
    try {
      const updatedQuote = await declineQuote(quote.id)
      setQuote((current) => ({ ...current, ...updatedQuote }))
    } catch (e) {
      setError(e?.message || 'Failed to decline quote.')
    } finally {
      setActioning('')
    }
  }

  if (!quote && !error) {
    return <p className="text-gray-500">Loading...</p>
  }

  if (!quote) {
    return <p className="text-red-300">{error}</p>
  }

  const quotedPrice = Number(quote.quoted_price || 0)
  const depositAmount = Number(quote.deposit_amount || 0)
  const remainingBalance = Math.max(0, quotedPrice - depositAmount)
  const pendingManagerApproval =
    (quote.status === 'deposit_paid' || quote.status === 'accepted') && !quote.appointment_id
  const canProceedToPayment =
    quote.status === 'quoted' && !quote.appointment_id

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-[28px] border border-white/10 bg-[#111] p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
              Quote Details
            </p>
            <h1 className="mt-3 font-serif text-4xl text-white">Booking quote</h1>
            <p className="mt-2 text-white/55">
              Review the studio quote, confirm your deposit, and lock in your session.
            </p>
          </div>
          <span className="rounded-full border border-[#C1121F]/30 bg-[#C1121F]/10 px-4 py-2 text-xs uppercase tracking-[0.16em] text-white">
            {quote.status}
          </span>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-3 text-sm text-red-100/85">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[24px] border border-white/10 bg-[#111] p-6">
          <h2 className="font-serif text-2xl text-white">Design summary</h2>
          <p className="mt-4 text-sm leading-7 text-white/65">
            {quote.design_description || 'No design summary provided yet.'}
          </p>
          <div className="mt-6 grid gap-3 text-sm text-white/65 sm:grid-cols-2">
            <p>
              Artist: <span className="text-white">{quote.artists?.name || 'Artist TBD'}</span>
            </p>
            <p>
              Date: <span className="text-white">{quote.preferred_date || 'To be confirmed'}</span>
            </p>
            <p>
              Placement: <span className="text-white">{quote.placement || 'Not set'}</span>
            </p>
            <p>
              Size: <span className="text-white">{quote.size || 'Not set'}</span>
            </p>
          </div>
        </div>

        <div className="rounded-[24px] border border-white/10 bg-[#111] p-6">
          <h2 className="font-serif text-2xl text-white">Payment summary</h2>
          <div className="mt-6 space-y-4 text-sm text-white/65">
            <div className="flex items-center justify-between">
              <span>Quoted total</span>
              <span className="text-white">{formatPeso(quotedPrice)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Deposit required</span>
              <span className="text-white">{formatPeso(depositAmount)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span>Remaining on the day</span>
              <span className="text-white">{formatPeso(remainingBalance)}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            {canProceedToPayment ? (
              <>
                <button
                  type="button"
                  disabled={!!actioning}
                  onClick={handleAccept}
                  className="ink-button-animated inline-flex min-h-[52px] items-center justify-center rounded-[18px] bg-[#C1121F] px-6 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#d81c2a] disabled:opacity-60"
                >
                  {actioning === 'accept' ? 'Preparing payment...' : 'Proceed to Deposit Payment'}
                </button>

                {quote.status === 'quoted' ? (
                  <button
                    type="button"
                    disabled={!!actioning}
                    onClick={handleDecline}
                    className="ink-button-animated inline-flex min-h-[52px] items-center justify-center rounded-[18px] border border-white/15 bg-transparent px-6 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:border-[#C1121F]/50 hover:bg-[#C1121F]/10 disabled:opacity-60"
                  >
                    {actioning === 'decline' ? 'Declining...' : 'Decline Quote'}
                  </button>
                ) : null}
              </>
            ) : pendingManagerApproval ? (
              <p className="text-sm text-white/45">
                Your deposit has been recorded. The booking will only be confirmed after the manager reviews the payment and accepts the booking.
              </p>
            ) : (
              <p className="text-sm text-white/45">
                This quote already has a linked appointment or is no longer awaiting client payment.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
