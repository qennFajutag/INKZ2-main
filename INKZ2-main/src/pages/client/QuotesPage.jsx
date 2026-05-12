import React from 'react'
import { Link } from 'react-router-dom'
import { CreditCard, Trash2 } from 'lucide-react'
import { useAuthContext } from '@context/AuthContext'
import {
  deleteClientQuote,
  getClientQuotes,
} from '@services/supabase/quotes.service'
import { ROUTES } from '@utils/constants'

export default function QuotesPage() {
  const { user } = useAuthContext()
  const clientId = user?.id ?? user?.user_metadata?.client_id
  const [quotes, setQuotes] = React.useState([])
  const [notice, setNotice] = React.useState({ type: '', message: '' })
  const [deletingId, setDeletingId] = React.useState('')

  React.useEffect(() => {
    if (!clientId) return
    let cancelled = false

    getClientQuotes(clientId)
      .then((data) => {
        if (!cancelled) setQuotes(data ?? [])
      })
      .catch(() => {
        if (!cancelled) setQuotes([])
      })

    return () => {
      cancelled = true
    }
  }, [clientId])

  const handleDelete = async (quoteId, ownerClientId) => {
    if (!clientId && !ownerClientId) return

    const confirmed = window.confirm(
      'Delete this quote activity entry? This permanently removes the quote record.'
    )
    if (!confirmed) return

    setDeletingId(quoteId)
    setNotice({ type: '', message: '' })

    try {
      await deleteClientQuote(quoteId, ownerClientId || clientId)
      setQuotes((current) => current.filter((quote) => quote.id !== quoteId))
      setNotice({ type: 'success', message: 'Quote activity deleted successfully.' })
    } catch (e) {
      setNotice({
        type: 'error',
        message: e?.message || 'Failed to delete quote activity.',
      })
    } finally {
      setDeletingId('')
    }
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-white">My quotes</h1>

      {notice.message ? (
        <div
          className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-100/85'
              : 'border-red-500/30 bg-red-950/20 text-red-100/85'
          }`}
        >
          {notice.message}
        </div>
      ) : null}

      {quotes.length === 0 ? (
        <p className="text-gray-500">No quotes yet.</p>
      ) : (
        <ul className="space-y-3">
          {quotes.map((quote) => (
            <li
              key={quote.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#111] px-4 py-4"
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={ROUTES.QUOTE_DETAIL(quote.id)}
                  className="text-white transition hover:text-[#C1121F]"
                >
                  Quote #{quote.id.slice(0, 8)} - {quote.status}
                </Link>
                <p className="mt-1 text-sm text-white/45">
                  {quote.artists?.name || 'Artist TBD'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {quote.status === 'quoted' && !quote.appointment_id ? (
                  <Link
                    to={ROUTES.PAYMENT(quote.id)}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#C1121F]/30 bg-[#C1121F]/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-[#C1121F]/20"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Pay deposit
                  </Link>
                ) : null}

                <button
                  type="button"
                  disabled={deletingId === quote.id}
                  onClick={() => handleDelete(quote.id, quote.client_id)}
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
  )
}
