import React from 'react'
import { useParams } from 'react-router-dom'
import AcceptBookingCard from '@components/payment/AcceptBookingCard'
import PricingPanel from '@components/payment/PricingPanel'
import { getQuoteById, sendQuote, updateQuoteStatus } from '@services/supabase/quotes.service'
import { withStorageImageWidth } from '@utils/artistImages'

export default function InquiryDetailPage() {
  const { id } = useParams()
  const [quote, setQuote] = React.useState(null)
  const [error, setError] = React.useState('')
  const [actioning, setActioning] = React.useState(false)
  const [quoteNotice, setQuoteNotice] = React.useState('')
  const [pricing, setPricing] = React.useState({
    quoted_price: '',
    deposit_amount: '',
  })

  const loadQuote = React.useCallback(() => {
    if (!id) return
    setError('')
    getQuoteById(id)
      .then((data) => {
        setQuote(data)
        setPricing({
          quoted_price: data?.quoted_price ?? '',
          deposit_amount: data?.deposit_amount ?? '',
        })
      })
      .catch((e) => {
        setQuote(null)
        setError(e?.message || 'Failed to load inquiry.')
      })
  }, [id])

  React.useEffect(() => {
    loadQuote()
  }, [loadQuote])

  const handleStatusChange = async (status) => {
    if (!quote) return
    setActioning(true)
    setError('')
    try {
      const result = await updateQuoteStatus(quote.id, status)
      setQuote(result?.quote || quote)
      if (result?.email?.status === 'failed') {
        setError(result?.warning || `Booking approved, but the email could not be delivered to ${result?.email?.recipient || 'the client'}.`)
      }
    } catch (e) {
      setError(e?.message || 'Failed to update inquiry.')
    } finally {
      setActioning(false)
    }
  }

  const handlePricingChange = (event) => {
    const { name, value } = event.target
    setPricing((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const handleSendQuote = async () => {
    if (!quote) return

    const total = Number(pricing.quoted_price)
    const deposit = Number(pricing.deposit_amount)

    setError('')
    setQuoteNotice('')

    if (!pricing.quoted_price || !pricing.deposit_amount) {
      setError('Quoted price and deposit amount are required before sending the quote.')
      return
    }

    if (!Number.isFinite(total) || total <= 0) {
      setError('Total quoted price must be greater than ₱0.')
      return
    }

    if (!Number.isFinite(deposit) || deposit <= 0) {
      setError('Deposit amount must be greater than ₱0.')
      return
    }

    if (deposit > total) {
      setError('Deposit amount must not exceed the total quoted price.')
      return
    }

    setActioning(true)
    try {
      const updatedQuote = await sendQuote(quote.id, {
        quoted_price: total,
        deposit_amount: deposit,
      })
      setQuote((current) => ({
        ...current,
        ...updatedQuote,
      }))
      setQuoteNotice('Quote pricing saved and marked as ready for client deposit payment.')
    } catch (e) {
      setError(e?.message || 'Failed to send quote pricing.')
    } finally {
      setActioning(false)
    }
  }

  if (error && !quote) {
    return <p className="text-sm text-red-300">{error}</p>
  }

  if (!quote) return <p className="text-gray-500">Loading...</p>

  const canAccept =
    quote.status === 'deposit_paid' ||
    (quote.status === 'accepted' && !quote.appointment_id)
  const pricingLocked = ['deposit_paid', 'accepted', 'confirmed', 'declined'].includes(quote.status)
  const paymentMethodSelected =
    quote?.design_description
      ?.split('\n')
      ?.map((entry) => entry.trim())
      ?.find((entry) => entry.startsWith('Payment method selected in UI:'))
      ?.split(':')
      ?.slice(1)
      ?.join(':')
      ?.trim() || ''

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Booking Request</h1>
        <p className="mt-2 text-sm text-white/60">
          Review the request details, including the client’s warped preview image.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-500/30 bg-red-950/20 px-4 py-3 text-sm text-red-100/85">
          {error}
        </div>
      ) : null}

      {quoteNotice ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-100/85">
          {quoteNotice}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111]">
          <div className="aspect-[4/5] bg-black">
            {quote.reference_image_url ? (
              <img
                src={withStorageImageWidth(quote.reference_image_url)}
                alt="Warped client tattoo preview"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center px-4 text-center text-xs uppercase tracking-[0.14em] text-white/35">
                No warped preview available
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6 rounded-2xl border border-white/10 bg-[#111] p-6">
          <PricingPanel
            pricing={pricing}
            onPricingChange={handlePricingChange}
            onSendQuote={handleSendQuote}
            locked={pricingLocked}
            loading={actioning}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Client</p>
              <p className="mt-2 text-white">{quote.clients?.name || 'Unknown client'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Artist</p>
              <p className="mt-2 text-white">{quote.artists?.name || 'Artist TBD'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Placement</p>
              <p className="mt-2 text-white">{quote.placement || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Size</p>
              <p className="mt-2 text-white">{quote.size || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Preferred date</p>
              <p className="mt-2 text-white">{quote.preferred_date || 'Flexible'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/40">Status</p>
              <p className="mt-2 text-white">{quote.status}</p>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/40">Design description</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
              {quote.design_description || 'No design description provided.'}
            </p>
          </div>

          <AcceptBookingCard
            quote={quote}
            paymentMethod={paymentMethodSelected}
            canAccept={canAccept}
            actioning={actioning}
            onAccept={() => handleStatusChange('confirmed')}
            onReject={() => handleStatusChange('declined')}
          />
        </div>
      </div>
    </div>
  )
}
