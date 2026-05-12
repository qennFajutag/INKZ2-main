import React from 'react'
import {
  BarChart3,
  CalendarRange,
  CreditCard,
  Wallet,
  RefreshCw,
  Users,
} from 'lucide-react'
import { getRevenueByPeriod } from '@services/supabase/transactions.service'
import { getManagerAppointmentsByDateRange } from '@services/supabase/appointments.service'

function formatCurrency(value) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

function statusTone(status) {
  if (status === 'completed') return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
  if (status === 'scheduled' || status === 'rescheduled') {
    return 'border-[#C1121F]/35 bg-[#C1121F]/10 text-white'
  }
  if (status === 'cancelled' || status === 'no_show') {
    return 'border-white/10 bg-white/[0.03] text-white/55'
  }
  return 'border-white/10 bg-white/[0.03] text-white/60'
}

function buildDefaultRange() {
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - 29)

  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  }
}

function buildRevenueByMethod(rows) {
  const buckets = rows.reduce((acc, row) => {
    const key = row.payment_method || 'unknown'
    acc[key] = (acc[key] || 0) + Number(row.amount || 0)
    return acc
  }, {})

  return Object.entries(buckets)
    .map(([method, total]) => ({
      method,
      total,
    }))
    .sort((a, b) => b.total - a.total)
}

function buildBookingStatus(rows) {
  const buckets = rows.reduce((acc, row) => {
    const key = row.status || 'unknown'
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  return Object.entries(buckets)
    .map(([status, count]) => ({
      status,
      count,
    }))
    .sort((a, b) => b.count - a.count)
}

function buildArtistPerformance(rows) {
  const buckets = rows.reduce((acc, row) => {
    const artistName = row?.artists?.name || 'Unassigned artist'
    if (!acc[artistName]) {
      acc[artistName] = {
        artistName,
        totalBookings: 0,
        completedSessions: 0,
        scheduledSessions: 0,
      }
    }

    acc[artistName].totalBookings += 1

    if (row.status === 'completed') acc[artistName].completedSessions += 1
    if (row.status === 'scheduled' || row.status === 'rescheduled') {
      acc[artistName].scheduledSessions += 1
    }

    return acc
  }, {})

  return Object.values(buckets).sort((a, b) => b.totalBookings - a.totalBookings)
}

function buildRecentSessions(rows) {
  return [...rows]
    .sort((a, b) => {
      const left = `${a.date || '0000-00-00'}T${a.time || '00:00:00'}`
      const right = `${b.date || '0000-00-00'}T${b.time || '00:00:00'}`
      return right.localeCompare(left)
    })
    .slice(0, 8)
}

export default function ReportsPage() {
  const [filters, setFilters] = React.useState(buildDefaultRange)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [report, setReport] = React.useState({
    revenueRows: [],
    appointmentRows: [],
    totals: {
      revenue: 0,
      bookings: 0,
      completed: 0,
      active: 0,
    },
    revenueByMethod: [],
    bookingStatus: [],
    artistPerformance: [],
    recentSessions: [],
  })

  const loadReport = React.useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [revenueRows, appointmentRows] = await Promise.all([
        getRevenueByPeriod(filters.startDate, `${filters.endDate}T23:59:59.999Z`),
        getManagerAppointmentsByDateRange({
          startDate: filters.startDate,
          endDate: filters.endDate,
        }),
      ])

      const totalRevenue = (revenueRows || []).reduce(
        (sum, row) => sum + Number(row.amount || 0),
        0
      )
      const totalBookings = (appointmentRows || []).length
      const completed = (appointmentRows || []).filter((row) => row.status === 'completed').length
      const active = (appointmentRows || []).filter(
        (row) => row.status === 'scheduled' || row.status === 'rescheduled'
      ).length

      setReport({
        revenueRows: revenueRows || [],
        appointmentRows: appointmentRows || [],
        totals: {
          revenue: totalRevenue,
          bookings: totalBookings,
          completed,
          active,
        },
        revenueByMethod: buildRevenueByMethod(revenueRows || []),
        bookingStatus: buildBookingStatus(appointmentRows || []),
        artistPerformance: buildArtistPerformance(appointmentRows || []),
        recentSessions: buildRecentSessions(appointmentRows || []),
      })
    } catch (err) {
      setError(err?.message || 'Failed to load reports.')
    } finally {
      setLoading(false)
    }
  }, [filters.endDate, filters.startDate])

  React.useEffect(() => {
    loadReport()
  }, [loadReport])

  const maxRevenueByMethod = Math.max(
    1,
    ...report.revenueByMethod.map((item) => Number(item.total || 0))
  )
  const maxBookingsByStatus = Math.max(1, ...report.bookingStatus.map((item) => item.count || 0))

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 border-b border-white/10 pb-6 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#C1121F]">
            Reports
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-white">Revenue and Booking Reports</h1>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-white/58">
            Review revenue, booking volume, session status, and artist activity for a selected date range.
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-[24px] border border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div>
            <label htmlFor="startDate" className="mb-2 block text-xs uppercase tracking-[0.16em] text-white/45">
              Start date
            </label>
            <input
              id="startDate"
              type="date"
              value={filters.startDate}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, startDate: event.target.value }))
              }
              className="rounded-[16px] border border-white/10 bg-[#111111] px-4 py-3 text-sm text-white outline-none transition focus:border-[#C1121F]/45"
            />
          </div>

          <div>
            <label htmlFor="endDate" className="mb-2 block text-xs uppercase tracking-[0.16em] text-white/45">
              End date
            </label>
            <input
              id="endDate"
              type="date"
              value={filters.endDate}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, endDate: event.target.value }))
              }
              className="rounded-[16px] border border-white/10 bg-[#111111] px-4 py-3 text-sm text-white outline-none transition focus:border-[#C1121F]/45"
            />
          </div>

          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            className="ink-button-animated inline-flex items-center justify-center gap-2 rounded-[16px] border border-[#C1121F]/55 bg-[#161616] px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(193,18,31,0.14)] transition hover:bg-[#C1121F] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-950/20 px-5 py-4 text-sm text-red-100/85">
          {error}
        </div>
      ) : null}

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Total revenue',
            value: formatCurrency(report.totals.revenue),
            detail: 'Paid transactions in range',
            icon: Wallet,
          },
          {
            label: 'Total bookings',
            value: report.totals.bookings,
            detail: 'Appointments scheduled in range',
            icon: CalendarRange,
          },
          {
            label: 'Completed sessions',
            value: report.totals.completed,
            detail: 'Finished tattoo sessions',
            icon: BarChart3,
          },
          {
            label: 'Active sessions',
            value: report.totals.active,
            detail: 'Scheduled or rescheduled',
            icon: Users,
          },
        ].map((card) => (
          <article key={card.label} className="ink-panel rounded-[24px] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/45">{card.label}</p>
                <p className="mt-4 text-3xl font-semibold text-white">{card.value}</p>
                <p className="mt-2 text-sm text-white/55">{card.detail}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C1121F]/35 bg-[#C1121F]/10 text-[#C1121F]">
                <card.icon className="h-5 w-5" />
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.54fr_0.46fr]">
        <div className="ink-panel rounded-[28px] p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
                Revenue Breakdown
              </p>
              <h2 className="mt-2 text-xl font-semibold text-white">Revenue by payment method</h2>
            </div>
            <CreditCard className="h-5 w-5 text-[#C1121F]" />
          </div>

          {loading ? (
            <div className="h-60 animate-pulse rounded-[20px] border border-white/8 bg-white/[0.03]" />
          ) : report.revenueByMethod.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-sm text-white/45">
              No paid transaction data found in this date range.
            </div>
          ) : (
            <div className="space-y-4">
              {report.revenueByMethod.map((item) => (
                <div key={item.method} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="uppercase tracking-[0.16em] text-white/65">{item.method}</span>
                    <span className="font-medium text-white">{formatCurrency(item.total)}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,rgba(193,18,31,0.75),rgba(193,18,31,0.35))]"
                      style={{
                        width: `${Math.max(12, (Number(item.total || 0) / maxRevenueByMethod) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ink-panel rounded-[28px] p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
              Booking Status
            </p>
            <h2 className="mt-2 text-xl font-semibold text-white">Session distribution</h2>
          </div>

          {loading ? (
            <div className="h-60 animate-pulse rounded-[20px] border border-white/8 bg-white/[0.03]" />
          ) : report.bookingStatus.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-sm text-white/45">
              No booking records found in this date range.
            </div>
          ) : (
            <div className="space-y-4">
              {report.bookingStatus.map((item) => (
                <div key={item.status} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.16em] ${statusTone(item.status)}`}>
                      {item.status}
                    </span>
                    <span className="font-medium text-white">{item.count}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,rgba(193,18,31,0.75),rgba(193,18,31,0.35))]"
                      style={{
                        width: `${Math.max(12, (item.count / maxBookingsByStatus) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.52fr_0.48fr]">
        <div className="ink-panel rounded-[28px] p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
              Artist Performance
            </p>
            <h2 className="mt-2 text-xl font-semibold text-white">Bookings by artist</h2>
          </div>

          {loading ? (
            <div className="h-72 animate-pulse rounded-[20px] border border-white/8 bg-white/[0.03]" />
          ) : report.artistPerformance.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-sm text-white/45">
              No artist performance data found in this range.
            </div>
          ) : (
            <div className="overflow-hidden rounded-[22px] border border-white/8">
              <table className="min-w-full divide-y divide-white/8 text-sm">
                <thead className="bg-white/[0.02] text-left text-white/48">
                  <tr>
                    <th className="px-4 py-3 font-medium">Artist</th>
                    <th className="px-4 py-3 font-medium">Bookings</th>
                    <th className="px-4 py-3 font-medium">Completed</th>
                    <th className="px-4 py-3 font-medium">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-white/82">
                  {report.artistPerformance.map((item) => (
                    <tr key={item.artistName}>
                      <td className="px-4 py-3">{item.artistName}</td>
                      <td className="px-4 py-3">{item.totalBookings}</td>
                      <td className="px-4 py-3">{item.completedSessions}</td>
                      <td className="px-4 py-3">{item.scheduledSessions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="ink-panel rounded-[28px] p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C1121F]">
              Recent Booking Activity
            </p>
            <h2 className="mt-2 text-xl font-semibold text-white">Latest sessions in range</h2>
          </div>

          {loading ? (
            <div className="h-72 animate-pulse rounded-[20px] border border-white/8 bg-white/[0.03]" />
          ) : report.recentSessions.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-sm text-white/45">
              No recent session activity found in this date range.
            </div>
          ) : (
            <div className="space-y-3">
              {report.recentSessions.map((row) => (
                <article
                  key={row.id}
                  className="rounded-[20px] border border-white/8 bg-white/[0.02] px-4 py-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-white">
                        {row?.clients?.name || 'Client'} with {row?.artists?.name || 'Artist'}
                      </p>
                      <p className="mt-1 text-sm text-white/55">
                        {row.date || 'No date'} {row.time ? `• ${row.time}` : ''}
                      </p>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.16em] ${statusTone(row.status)}`}>
                      {row.status}
                    </span>
                  </div>
                  <div className="mt-3 text-sm text-white/48">
                    {row?.clients?.email || 'No client email'} {row?.clients?.phone ? `• ${row.clients.phone}` : ''}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
