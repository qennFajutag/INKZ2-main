import React from 'react'
import { Link } from 'react-router-dom'
import supabase from '@services/supabase'
import { ROUTES } from '@utils/constants'
import { withStorageImageWidth } from '@utils/artistImages'

export default function AppointmentsPage() {
  const [rows, setRows] = React.useState([])
  const [error, setError] = React.useState('')
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    supabase
      .from('appointments')
      .select(
        'id, date, time, status, notes, finished_image_url, clients(name, email), artists(name), quotes(reference_image_url, design_description, placement, size)'
      )
      .order('date', { ascending: true })
      .limit(100)
      .then(({ data, error: queryError }) => {
        if (cancelled) return
        if (queryError) {
          setRows([])
          setError(queryError.message || 'Failed to load booking history.')
          return
        }
        setRows(data || [])
      })
      .catch((e) => {
        if (cancelled) return
        setRows([])
        setError(e?.message || 'Failed to load booking history.')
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
        <h1 className="text-2xl font-bold text-white">Booking History</h1>
        <div className="grid gap-4 xl:grid-cols-2">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return <p className="text-sm text-red-300">{error}</p>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Booking History</h1>
        <p className="mt-2 text-sm text-white/60">
          View all client bookings and appointments, including warped preview images for review.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-white/60">No bookings or appointments found.</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {rows.map((row) => {
            const quote = Array.isArray(row.quotes) ? row.quotes[0] : row.quotes
            const previewImage = row.status === 'completed'
              ? row.finished_image_url || quote?.reference_image_url || ''
              : quote?.reference_image_url || ''

            return (
              <Link
                key={row.id}
                to={`${ROUTES.ADMIN_APPOINTMENTS}/${row.id}`}
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#111] transition hover:border-[#C9A84C]/40"
              >
                <div className="grid gap-4 p-4 md:grid-cols-[132px_minmax(0,1fr)]">
                  <div className="aspect-[4/5] overflow-hidden rounded-xl bg-black">
                    {previewImage ? (
                      <img
                        src={withStorageImageWidth(previewImage)}
                        alt={
                          row.status === 'completed'
                            ? `Finished tattoo for ${row.clients?.name || 'client'}`
                            : `Warped preview for ${row.clients?.name || 'client'}`
                        }
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center px-3 text-center text-xs uppercase tracking-[0.14em] text-white/35">
                        {row.status === 'completed' ? 'No finished tattoo photo' : 'No warped preview'}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm text-white">{row.clients?.name || 'Unknown client'}</p>
                        <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[#C9A84C]">
                          {row.status}
                        </p>
                      </div>
                      <p className="text-xs text-white/45">
                        {row.date} {row.time?.slice(0, 5) || row.time}
                      </p>
                    </div>

                    <div className="mt-4 grid gap-2 text-sm text-white/65 sm:grid-cols-2">
                      <p>Artist: <span className="text-white">{row.artists?.name || 'Artist TBD'}</span></p>
                      <p>Client email: <span className="text-white">{row.clients?.email || 'Not available'}</span></p>
                      <p>Placement: <span className="text-white">{quote?.placement || 'Not set'}</span></p>
                      <p>Size: <span className="text-white">{quote?.size || 'Not set'}</span></p>
                    </div>

                    <p className="mt-4 line-clamp-2 text-sm text-white/55">
                      {quote?.design_description || row.notes || 'No additional booking notes.'}
                    </p>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
