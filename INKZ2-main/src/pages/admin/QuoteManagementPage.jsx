import React from 'react'
import { Link } from 'react-router-dom'
import supabase from '@services/supabase'
import { ROUTES } from '@utils/constants'
import { withStorageImageWidth } from '@utils/artistImages'

export default function QuoteManagementPage() {
  const [rows, setRows] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    supabase
      .from('quotes')
      .select(
        'id, client_id, artist_id, appointment_id, status, quoted_price, deposit_amount, preferred_date, placement, size, design_description, reference_image_url, created_at, updated_at, clients(name, email, phone), artists(name, specialty)'
      )
      .eq('status', 'quoted')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error: queryError }) => {
        if (cancelled) return
        if (queryError) {
          setRows([])
          setError(queryError.message || 'Failed to load pending quotes.')
          return
        }
        setRows(data || [])
      })
      .catch((err) => {
        if (cancelled) return
        setRows([])
        setError(err?.message || 'Failed to load pending quotes.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-56 animate-pulse rounded-full bg-white/10" />
        <div className="grid gap-4">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-48 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 px-6 py-8">
        <h1 className="text-2xl font-semibold text-cyan-100">Could not load pending quotes</h1>
        <p className="mt-3 text-sm text-cyan-50/80">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-[#8FC9E6]/10 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#67E8F9]">Manager Console</p>
        <h1 className="mt-2 text-3xl font-semibold text-white">Pending Quotes</h1>
        <p className="mt-2 text-sm text-[#C9DCEA]/60">
          Review quotes that were sent to clients and are still waiting for deposit payment.
        </p>
      </header>

      {rows.length === 0 ? (
        <div className="ink-panel rounded-[28px] p-6">
          <p className="text-sm text-white/60">No pending quotes right now.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {rows.map((quote) => (
            <li key={quote.id} className="overflow-hidden rounded-[28px] border border-[#8FC9E6]/10 bg-[#0B111B] shadow-[0_0_0_1px_rgba(103,232,249,0.03)]">
              <div className="grid gap-4 p-5 md:grid-cols-[150px_minmax(0,1fr)]">
                <div className="aspect-[4/5] overflow-hidden rounded-2xl bg-black">
                  {quote.reference_image_url ? (
                    <img
                      src={withStorageImageWidth(quote.reference_image_url)}
                      alt={`Preview for ${quote.clients?.name || 'client'}`}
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
                        {quote.clients?.name || 'Client'} {'->'} {quote.artists?.name || 'Artist TBD'}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[#67E8F9]">
                        Quote sent - waiting for client deposit
                      </p>
                    </div>
                    <Link
                      to={ROUTES.ADMIN_INQUIRY_DETAIL(quote.id)}
                      className="text-xs uppercase tracking-[0.12em] text-[#67E8F9] transition hover:text-[#A8F6FF]"
                    >
                      Review details
                    </Link>
                  </div>

                  <div className="mt-4 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-amber-300">
                    Awaiting Deposit
                  </div>

                  <div className="mt-4 grid gap-2 text-xs text-white/60 sm:grid-cols-3">
                    <p>
                      Quote: <span className="text-white/80">₱{Number(quote.quoted_price || 0).toLocaleString('en-PH')}</span>
                    </p>
                    <p>
                      Deposit due: <span className="text-white/80">₱{Number(quote.deposit_amount || 0).toLocaleString('en-PH')}</span>
                    </p>
                    <p>
                      Remaining balance:{' '}
                      <span className="text-white/80">
                        ₱{Math.max(0, Number(quote.quoted_price || 0) - Number(quote.deposit_amount || 0)).toLocaleString('en-PH')}
                      </span>
                    </p>
                    <p>
                      Placement: <span className="text-white/80">{quote.placement || 'Not set'}</span>
                    </p>
                    <p>
                      Size: <span className="text-white/80">{quote.size || 'Not set'}</span>
                    </p>
                    <p>
                      Date: <span className="text-white/80">{quote.preferred_date || 'Flexible'}</span>
                    </p>
                  </div>

                  <p className="mt-4 line-clamp-3 text-sm text-white/70">
                    {quote.design_description || 'No design description provided.'}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
