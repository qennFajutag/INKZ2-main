import React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import DepositPaymentScreen from '@components/payment/DepositPaymentScreen'
import { useAuthContext } from '@context/AuthContext'
import { getQuoteById } from '@services/supabase/quotes.service'
import { confirmDepositPayment } from '@services/supabase/transactions.service'
import { ROUTES } from '@utils/constants'

function normalizeRelationRecord(value) {
  if (Array.isArray(value)) return value[0] || null
  return value || null
}

function extractSummaryValue(description, label) {
  if (typeof description !== 'string' || !description.trim()) return null
  const prefix = `${label}:`
  const line = description
    .split('\n')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix))
  return line ? line.slice(prefix.length).trim() : null
}

export default function PaymentPage() {
  const { quoteId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuthContext()
  const [quote, setQuote] = React.useState(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [paymentMethod, setPaymentMethod] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [successData, setSuccessData] = React.useState(null)

  React.useEffect(() => {
    if (!quoteId) return
    let cancelled = false

    setLoading(true)
    setError('')

    getQuoteById(quoteId)
      .then((data) => {
        if (cancelled) return
        setQuote(data)
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e?.message || 'Failed to load quote payment details.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [quoteId])

  const handleConfirmPayment = async () => {
    if (!quoteId || !user?.id || !paymentMethod) return

    setSubmitting(true)
    setError('')
    try {
      const result = await confirmDepositPayment({
        quoteId,
        clientId: user.id,
        paymentMethod,
      })

      const artist = normalizeRelationRecord(result?.quote?.artists)
      const successPayload = {
        artistName: artist?.name || result?.summary?.artistName || 'Artist TBD',
        date: result?.summary?.date || result?.appointment?.date || quote?.preferred_date,
        time: result?.summary?.time || result?.appointment?.time || extractSummaryValue(quote?.design_description, 'Preferred time'),
        totalPrice: result?.summary?.totalPrice ?? quote?.quoted_price ?? 0,
        depositAmount: result?.summary?.depositAmount ?? quote?.deposit_amount ?? 0,
        remainingBalance: result?.summary?.remainingBalance ?? 0,
      }

      setSuccessData(successPayload)
    } catch (e) {
      setError(e?.message || 'Failed to confirm deposit payment.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="h-80 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
          <div className="h-64 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
        </div>
      </div>
    )
  }

  if (error && !quote) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-950/20 px-6 py-8">
        <h1 className="font-serif text-2xl text-red-200">Could not load payment details</h1>
        <p className="mt-3 text-sm text-red-100/80">{error}</p>
      </div>
    )
  }

  const artist = normalizeRelationRecord(quote?.artists)
  const appointmentTime =
    extractSummaryValue(quote?.design_description, 'Preferred time') || 'To be confirmed'

  return (
    <DepositPaymentScreen
      quote={quote}
      artistName={artist?.name || 'Artist TBD'}
      appointmentDate={quote?.preferred_date || 'To be confirmed'}
      appointmentTime={appointmentTime}
      paymentMethod={paymentMethod}
      onPaymentMethodChange={setPaymentMethod}
      onConfirmPayment={handleConfirmPayment}
      submitting={submitting}
      successData={successData}
      error={error}
      onViewHistory={() => navigate(ROUTES.HISTORY)}
      onViewQuotes={() => navigate(ROUTES.QUOTES)}
    />
  )
}
