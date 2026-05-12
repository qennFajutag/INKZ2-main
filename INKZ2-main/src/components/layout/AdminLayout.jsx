import React from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@hooks/auth/useAuth'
import { ROUTES } from '@utils/constants'

const linkClass = ({ isActive }) =>
  `block rounded-2xl border px-4 py-3 text-sm transition ${
    isActive
      ? 'border-[#00E5FF]/42 bg-[#00E5FF]/10 text-white shadow-[0_0_18px_rgba(0,229,255,0.14)]'
      : 'border-[#8FC9E6]/10 bg-white/[0.02] text-white/60 hover:border-[#8FC9E6]/18 hover:bg-white/[0.03] hover:text-white'
  }`

export default function AdminLayout({ children }) {
  const { logout } = useAuth()

  return (
    <div className="min-h-screen bg-[#070B12] text-[#F5F5F5]">
      <div className="flex min-h-screen w-full gap-6 px-4 py-4 sm:px-6 lg:px-8">
        <aside className="ink-panel ink-panel-accent hidden w-72 shrink-0 rounded-[28px] p-5 lg:flex lg:flex-col">
          <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-[#67E8F9]">
              Manager Console
            </p>
            <h1 className="mt-4 text-2xl font-semibold text-white">Inkzomia Studio</h1>
            <p className="mt-2 text-sm leading-6 text-[#D4E8F4]/62">
              Appointments, quotes, artists, and transaction oversight in one focused workspace.
            </p>
          </div>

          <nav className="mt-6 flex flex-1 flex-col gap-2">
            <NavLink to={ROUTES.ADMIN} end className={linkClass}>
              Dashboard
            </NavLink>
            <NavLink to={ROUTES.ADMIN_ARTISTS} className={linkClass}>
              Artist Management
            </NavLink>
            <NavLink to={ROUTES.ADMIN_INQUIRIES} className={linkClass}>
              Booking Requests
            </NavLink>
            <NavLink to={ROUTES.ADMIN_QUOTES} className={linkClass}>
              Pending Quotes
            </NavLink>
            <NavLink to={ROUTES.ADMIN_APPOINTMENTS} className={linkClass}>
              Appointments
            </NavLink>
            <NavLink to={ROUTES.ADMIN_TRANSACTIONS} className={linkClass}>
              Transactions
            </NavLink>
            <NavLink to={ROUTES.ADMIN_REPORTS} className={linkClass}>
              Reports
            </NavLink>
          </nav>

          <button
            type="button"
            onClick={() => logout()}
            className="mt-6 rounded-2xl border border-[#8FC9E6]/12 bg-[#0C1520] px-4 py-3 text-left text-sm text-[#D4E8F4]/62 transition hover:border-[#00E5FF]/28 hover:text-white"
          >
            Log out
          </button>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="ink-panel ink-grid rounded-[30px] p-5 sm:p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </div>
  )
}
